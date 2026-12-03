/**
 * A partida em rede: o anfitrião sorteia os ids e os times, cria os bots e manda "start" (com o mundo
 * já mudado, para quem entra no meio); cada um monta o mapa pela semente e põe o próprio bruxo. Depois,
 * as mensagens vão para o sync (net/sync.js); placar, abates e o fim ficam com o anfitrião.
 *
 * Dois tipos de sala: Batalha (arena: todos contra todos, times, duelo) e Cooperativo (uma missão da
 * história, todos do mesmo lado contra a IA). No cooperativo, a missão roda no anfitrião, que manda o
 * estado (mstate) para os outros mostrarem o objetivo; as ordens ao exército vêm de qualquer um (cmd).
 */
import { net, onNet, sendAll, sendTo, toHost } from './session.js';
import { createSync } from './sync.js';
import { createMatch, MODES } from '../core/match.js';
import { setNextId } from '../core/actors.js';
import { arenaById, STORY_MAPS } from '../config/maps.js';
import { missionById, CHAPTERS } from '../config/story.js';
import { createMission } from '../core/mission.js';
import { DIFFICULTY } from '../config/creatures.js';
import { spellById } from '../config/spells.js';
import { t } from '../i18n.js';
import { escapeHtml } from '../ui/hud.js';

let ctx = null;
let pending = []; // mensagens que chegam enquanto o mapa é gerado
let building = false;
let bound = false;
const BASE = 100000;

/** Liga a escuta da rede (ao abrir a tela do multijogador). */
export function prepare(c) {
  ctx = c;
  if (!bound) bind();
}
export async function startNetMatch(c) {
  prepare(c);
  if (c.cfg?.host) return hostStart();
}

/** Anfitrião: monta a lista e começa. */
async function hostStart() {
  const s = net.settings;
  const coop = s.type === 'coop';
  const mode = MODES[s.mode] || MODES.ffa;
  const people = [...net.players.values()];
  if (mode.teams && !coop) people.forEach((p, i) => (p.team = i % 2));
  const roster = people.map((p, i) => ({ pid: p.pid, id: (i + 1) * BASE, name: p.name, team: coop ? 0 : mode.teams ? p.team : -1, robe: p.robe ?? 0 }));
  net.inMatch = true;
  net.roster = roster;
  const seconds = s.minutes * 60;
  sendAll({ t: 'start', s, roster });
  await build({ s, roster, host: true, seconds });
}

async function build({ s, roster, host, snapshot = null, match = null }) {
  building = true;
  const coop = s.type === 'coop';
  const mission = coop ? missionById(s.mission) : null;
  const spec = coop ? STORY_MAPS[mission.map || CHAPTERS[mission.chapter].map] : arenaById(s.map);
  const mine = roster.find(r => r.pid === net.pid);
  const diff = DIFFICULTY[s.difficulty] || DIFFICULTY.normal;
  const run = await ctx.buildRun('multi', spec, { rules: { difficulty: s.difficulty, dmgTaken: coop ? diff.dmgTaken : 1, dmgDone: diff.dmgDone ?? 1 }, net: { host }, coop });
  setNextId(mine.id);
  if (!coop) {
    run.match = createMatch(run.sim, { mode: s.mode, seconds: s.minutes * 60 });
    for (const r of roster) run.match.players.push({ id: r.id, name: r.name, team: r.team, kills: 0, deaths: 0, dmg: 0 });
    if (match) Object.assign(run.match, match);
  }
  const me = ctx.addPlayer(run, { team: mine.team, id: mine.id });
  setNextId(mine.id + 1);
  if (coop) {
    // a missão: de verdade no anfitrião; nos outros, só o espelho (o estado chega por mstate)
    const ms = (run.mission = createMission(run.sim, mission, { hpScale: s.difficulty === 'facil' ? 0.8 : s.difficulty === 'dificil' ? 1.2 : 1 }));
    ctx.missionStart(run, mission, me, roster.indexOf(mine));
    if (host && mission.army) ms.spawnArmy(me);
    ms.radio.push(...mission.brief);
  } else if (host) {
    const mode = MODES[s.mode];
    const before = run.sim.actors.length;
    ctx.makeBots(run, mode.duel ? 0 : s.bots, s.difficulty, mode.teams, mode.duel, roster.length - 1);
    // bots do anfitrião: ids na faixa dele
    for (const a of run.sim.actors.slice(before)) a.team = mode.teams ? a.team : -1;
  }
  run.sync = createSync({
    sim: run.sim,
    run,
    host,
    send: host ? m => sendAll(m) : m => toHost(m),
    sendTo: (pid, m) => pid && sendTo(pid, m),
    onOther: (m, from) => other(run, m, from)
  });
  // ordens ao exército: quem não é anfitrião manda para ele
  run.sync.command = (order, aim) => {
    if (!host) toHost({ t: 'cmd', id: me.id, order, aim });
  };
  // pedaços soltos do anfitrião vão para todos
  const fx = run.sim.fx;
  const spawn = fx.bodySpawn,
    remove = fx.bodyRemove;
  fx.bodySpawn = b => {
    spawn?.(b);
    run.sync.bodyNet.spawn(b);
  };
  fx.bodyRemove = b => {
    remove?.(b);
    run.sync.bodyNet.remove(b);
  };
  if (snapshot) run.sync.applySnapshot(snapshot);
  if (run.match) {
    run.match.spawn(me);
    for (const a of run.sim.actors) if (a.bot) run.match.spawn(a);
  }
  await ctx.waitChunks(run, [me.x, me.y, me.z]);
  building = false;
  if (ctx.app.run !== run) return;
  run.cam.yaw = me.input.yaw;
  if (coop && host) run.mission.begin(0);
  ctx.beginPlay(run);
  ctx.hud.toast(coop ? `${mission.id} · ${mission.n}` : MODES[s.mode].n);
  for (const [m, from] of pending.splice(0)) route(m, from);
}

/** Mensagens que não são do sync: abates, placar, fim. */
function other(run, m, from) {
  const sim = run.sim;
  if (m.t === 'died' && net.role === 'host') {
    const v = sim.actorById(m.v),
      k = m.k != null ? sim.actorById(m.k) : null;
    if (v) {
      run.match?.onKill(v, k);
      feed(run, m);
      sendAll({ ...m, t: 'feed' });
    }
  } else if (m.t === 'feed') feed(run, m);
  else if (m.t === 'cmd' && net.role === 'host') {
    // ordem de outro jogador ao exército (seguir = segue quem mandou)
    for (const a of run.sim.actors) {
      if (!a.army || !a.alive || a.remote) continue;
      if (m.order === 'advance') a.order = { type: 'advance', point: m.aim };
      else if (m.order === 'hold') a.order = { type: 'hold', point: [a.x, a.y, a.z] };
      else if (m.order === 'auto') a.order = { type: 'auto' };
      else a.order = { type: 'follow', leader: m.id };
      if (a.brain) a.brain.path = null;
    }
  } else if (m.t === 'mstate' && net.role === 'client' && run.mission) mirror(run, m);
  else if (m.t === 'score' && net.role === 'client') {
    Object.assign(run.match, { players: m.players, teamScore: m.team, clock: m.clock, over: m.over, winner: m.winner });
  }
  void from;
}
function feed(run, m) {
  const sim = run.sim;
  const v = sim.actorById(m.v),
    k = m.k != null ? sim.actorById(m.k) : null;
  const name = a => (a ? (a.kind === 'wizard' ? a.name : a.def?.n || a.name) : '?');
  const spell = m.s ? spellById(m.s) : null;
  const how = spell ? spell.n : m.c === 'fall' ? t('queda') : '';
  const mine = v === run.me || k === run.me;
  ctx.hud.feed(k && k !== v ? `<b>${escapeHtml(name(k))}</b> → ${escapeHtml(name(v))}${how ? ` <small>(${escapeHtml(how)})</small>` : ''}` : `${escapeHtml(name(v))}${how ? ` <small>(${escapeHtml(how)})</small>` : ''}`, mine);
  if (k === run.me && v !== run.me) ctx.sound('abate');
}

/** Jogador (não anfitrião) no cooperativo: copia o estado da missão que o anfitrião mandou. */
function mirror(run, m) {
  const ms = run.mission;
  if (m.i !== ms.stepI && m.i >= 0) {
    ms.stepI = m.i;
    ms.step = ms.mission.steps[m.i] || null;
    if (ms.step?.text) ctx.hud.toast(ms.step.text);
    if (ms.step?.radio) ms.radio.push(...ms.step.radio);
  }
  ms.timer = m.timer;
  if (m.integ != null) ms.integrity = m.integ;
  if (m.total != null) {
    ms.targetTotal = m.total;
    ms.targetLeft = m.left;
  }
  if (m.burning != null) ms.burning = m.burning;
  ms.boss = m.boss != null ? run.sim.actorById(m.boss) : null;
  if (m.cp) ms.checkpoint = m.cp;
  if (m.army) ms.army = ms.army || [];
}

/** Um abate visto aqui (o personagem é deste navegador). */
export function localKill(run, v, k, e) {
  const m = { t: 'died', v: v.id, k: k?.id ?? null, s: e.spell || null, c: e.cause || null };
  if (net.role === 'host') {
    run.match?.onKill(v, k);
    feed(run, m);
    sendAll({ ...m, t: 'feed' });
  } else toHost(m);
}

function route(m, from) {
  const run = ctx?.app.run;
  if (building) return void pending.push([m, from]);
  if (!run || run.kind !== 'multi') return;
  if (m.t === 'end' && net.role === 'client') {
    if (m.coop && run.mission) run.mission.state = m.won ? 'won' : 'lost';
    else if (run.match) Object.assign(run.match, { over: true, winner: m.winner, players: m.players, teamScore: m.team });
    return;
  }
  run.sync?.onMessage(m, from);
}

function bind() {
  bound = true;
  onNet(ev => {
    const run = ctx.app.run;
    if (ev.type === 'msg') {
      const m = ev.m;
      if (m.t === 'start' && net.role === 'client') {
        pending = [];
        ctx.endRun();
        return void build({ s: m.s, roster: m.roster, host: false, snapshot: m.w || null, match: m.match || null });
      }
      // anfitrião repassa o que um jogador mandou para os outros
      if (net.role === 'host' && ['p', 'meta', 'cast', 'rel', 'shot'].includes(m.t)) sendAll(m, ev.from);
      route(m, ev.from);
    } else if (ev.type === 'joined' && net.role === 'host' && run?.kind === 'multi' && !(run.match?.over || run.ended)) {
      // entrou no meio: ganha id, time e o mundo como está
      const p = net.players.get(ev.pid);
      const coop = net.settings.type === 'coop';
      const mode = MODES[net.settings.mode] || MODES.ffa;
      const counts = [0, 0];
      for (const r of net.roster) if (r.team === 0 || r.team === 1) counts[r.team]++;
      const id = (net.roster.length + 1) * BASE;
      const entry = { pid: ev.pid, id, name: p.name, team: coop ? 0 : mode.teams ? (counts[0] <= counts[1] ? 0 : 1) : -1, robe: p.robe ?? 0 };
      net.roster.push(entry);
      run.match?.players.push({ id, name: entry.name, team: entry.team, kills: 0, deaths: 0, dmg: 0 });
      sendTo(ev.pid, { t: 'start', s: net.settings, roster: net.roster, w: run.sync.snapshot(), match: run.match ? { teamScore: run.match.teamScore, clock: run.match.clock } : null });
      ctx.hud.toast(t('{name} entrou na sala', { name: entry.name }));
    } else if (ev.type === 'left' && run?.kind === 'multi') {
      const r = net.roster?.find(x => x.pid === ev.pid);
      if (r) run.sync.playerLeft([r.id]);
      if (ev.name) ctx.hud.toast(t('{name} saiu da sala', { name: ev.name }));
    } else if (ev.type === 'hostLeft' && run?.kind === 'multi') {
      ctx.endRun();
      ctx.startDemo();
      ctx.showResults?.(t('A sala acabou'), [t('O anfitrião saiu do jogo. Crie uma sala nova ou entre em outra.')], [[t('Menu'), () => ctx.show('menu')]]);
    }
  });
}

/** Anfitrião: avisa o fim (o placar final vai junto; no cooperativo, se a missão deu certo). */
export function announceEnd(run) {
  if (net.role !== 'host') return;
  if (run.mission) sendAll({ t: 'end', coop: true, won: run.mission.state === 'won' });
  else sendAll({ t: 'end', winner: run.match.winner, players: run.match.players, team: run.match.teamScore });
  net.inMatch = false;
}
