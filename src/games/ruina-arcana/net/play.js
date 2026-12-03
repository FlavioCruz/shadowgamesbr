/**
 * A partida em rede: o anfitrião sorteia os ids e os times, cria os bots e manda "start" (com o mundo
 * já mudado, para quem entra no meio); cada um monta o mapa pela semente e põe o próprio bruxo. Depois,
 * as mensagens vão para o sync (net/sync.js); placar, abates e o fim ficam com o anfitrião.
 */
import { net, onNet, sendAll, sendTo, toHost } from './session.js';
import { createSync } from './sync.js';
import { createMatch, MODES } from '../core/match.js';
import { setNextId } from '../core/actors.js';
import { arenaById } from '../config/maps.js';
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
  const mode = MODES[s.mode];
  const people = [...net.players.values()];
  if (mode.teams) people.forEach((p, i) => (p.team = i % 2));
  const roster = people.map((p, i) => ({ pid: p.pid, id: (i + 1) * BASE, name: p.name, team: mode.teams ? p.team : -1, robe: p.robe ?? 0 }));
  net.inMatch = true;
  net.roster = roster;
  const seconds = s.minutes * 60;
  sendAll({ t: 'start', s, roster });
  await build({ s, roster, host: true, seconds });
}

async function build({ s, roster, host, snapshot = null, match = null }) {
  building = true;
  const spec = arenaById(s.map);
  const mine = roster.find(r => r.pid === net.pid);
  const run = await ctx.buildRun('multi', spec, { rules: { difficulty: s.difficulty, dmgTaken: 1, dmgDone: DIFFICULTY[s.difficulty]?.dmgDone ?? 1, playerTeam: -99 }, net: { host } });
  setNextId(mine.id);
  run.match = createMatch(run.sim, { mode: s.mode, seconds: s.minutes * 60 });
  for (const r of roster) run.match.players.push({ id: r.id, name: r.name, team: r.team, kills: 0, deaths: 0, dmg: 0 });
  if (match) Object.assign(run.match, match);
  const me = ctx.addPlayer(run, { team: mine.team, id: mine.id });
  setNextId(mine.id + 1);
  if (host) {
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
    onOther: (m, from) => other(run, m, from)
  });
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
  run.match.spawn(me);
  for (const a of run.sim.actors) if (a.bot) run.match.spawn(a);
  await ctx.waitChunks(run, [me.x, me.y, me.z]);
  building = false;
  if (ctx.app.run !== run) return;
  run.cam.yaw = me.input.yaw;
  ctx.beginPlay(run);
  ctx.hud.toast(MODES[s.mode].n);
  for (const [m, from] of pending.splice(0)) route(m, from);
}

/** Mensagens que não são do sync: abates, placar, fim. */
function other(run, m, from) {
  const sim = run.sim;
  if (m.t === 'died' && net.role === 'host') {
    const v = sim.actorById(m.v),
      k = m.k != null ? sim.actorById(m.k) : null;
    if (v) {
      run.match.onKill(v, k);
      feed(run, m);
      sendAll({ ...m, t: 'feed' });
    }
  } else if (m.t === 'feed') feed(run, m);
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

/** Um abate visto aqui (o personagem é deste navegador). */
export function localKill(run, v, k, e) {
  const m = { t: 'died', v: v.id, k: k?.id ?? null, s: e.spell || null, c: e.cause || null };
  if (net.role === 'host') {
    run.match.onKill(v, k);
    feed(run, m);
    sendAll({ ...m, t: 'feed' });
  } else toHost(m);
}

function route(m, from) {
  const run = ctx?.app.run;
  if (building) return void pending.push([m, from]);
  if (!run || run.kind !== 'multi') return;
  if (m.t === 'end' && net.role === 'client') {
    Object.assign(run.match, { over: true, winner: m.winner, players: m.players, teamScore: m.team });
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
      if (net.role === 'host' && ['p', 'meta', 'cast', 'rel'].includes(m.t)) sendAll(m, ev.from);
      route(m, ev.from);
    } else if (ev.type === 'joined' && net.role === 'host' && run?.kind === 'multi' && !run.match.over) {
      // entrou no meio: ganha id, time e o mundo como está
      const p = net.players.get(ev.pid);
      const mode = MODES[net.settings.mode];
      const counts = [0, 0];
      for (const r of net.roster) if (r.team === 0 || r.team === 1) counts[r.team]++;
      const id = (net.roster.length + 1) * BASE;
      const entry = { pid: ev.pid, id, name: p.name, team: mode.teams ? (counts[0] <= counts[1] ? 0 : 1) : -1, robe: p.robe ?? 0 };
      net.roster.push(entry);
      run.match.players.push({ id, name: entry.name, team: entry.team, kills: 0, deaths: 0, dmg: 0 });
      sendTo(ev.pid, { t: 'start', s: net.settings, roster: net.roster, w: run.sync.snapshot(), match: { teamScore: run.match.teamScore, clock: run.match.clock } });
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

/** Anfitrião: avisa o fim (o placar final vai junto). */
export function announceEnd(run) {
  if (net.role !== 'host') return;
  sendAll({ t: 'end', winner: run.match.winner, players: run.match.players, team: run.match.teamScore });
  net.inMatch = false;
}
