/**
 * Multijogador: até 6 pilotos na mesma etapa. Cada um dirige o próprio carro (a física roda em cada
 * navegador, sem atraso no volante) e manda a posição; o anfitrião repassa a de todos, roda os bots e
 * guarda a ordem de chegada. Os carros dos outros passam uns pelos outros (não batem).
 *
 * Mensagens (t = tipo), anfitrião → jogador: start { cfg, grid (quem larga onde), you }, poses (10 por
 * segundo: [id, x, y, z, qx, qy, qz, qw, velocidade, volante]), fin { id, time }. Jogador → anfitrião:
 * pose, fin.
 */
import { net, onNet, createRoom, joinRoomCode, sendAll, toHost, leave as leaveRoom, setSettings, updateMe, MAX_PLAYERS } from './session.js';
import { STAGES, CAR_INFO, RIVALS, stageById } from '../config/stages.js';
import { escapeHtml } from '../game.js';

const $ = id => document.getElementById(id);
let ctx = null,
  listening = false,
  session = null;
const r2 = v => Math.round(v * 100) / 100;

export function openMulti(gameCtx) {
  ctx = gameCtx;
  const { profile, t, show } = ctx;
  $('multiName').value = profile.name;
  $('multiStatus').textContent = '';
  const fill = (id, list, value, onChange) => {
    $(id).replaceChildren(
      ...list.map(([v, n]) => {
        const o = document.createElement('option');
        o.value = v;
        o.textContent = n;
        return o;
      })
    );
    $(id).value = String(value);
    $(id).onchange = () => onChange($(id).value);
  };
  const cfg = (profile.multi ||= { stage: 'vale', bots: 2 });
  fill('multiStage', STAGES.map(s => [s.id, s.n]), cfg.stage, v => {
    cfg.stage = v;
    if (net.role === 'host') setSettings({ ...cfg });
  });
  fill('multiBots', [0, 1, 2, 3, 4].map(n => [n, String(n)]), cfg.bots, v => {
    cfg.bots = +v;
    if (net.role === 'host') setSettings({ ...cfg });
  });
  fill('multiCar', CAR_INFO.map(c => [c.id, c.n]), profile.car, v => {
    profile.car = v;
    updateMe({ car: v });
  });
  const me = () => ({ name: ($('multiName').value.trim() || t('Piloto')).slice(0, 16), car: profile.car });
  $('multiCreate').onclick = async () => {
    profile.name = $('multiName').value.trim().slice(0, 16);
    $('multiStatus').textContent = t('Criando a sala…');
    try {
      await createRoom(me(), { ...cfg });
      renderLobby();
    } catch (e) {
      $('multiStatus').textContent = t('Não deu para criar a sala: {why}', { why: e.message || e });
    }
  };
  $('multiJoinGo').onclick = async () => {
    const code = $('multiCode').value.trim().toUpperCase();
    if (!code) return;
    profile.name = $('multiName').value.trim().slice(0, 16);
    $('multiStatus').textContent = t('Entrando na sala {code}…', { code });
    try {
      await joinRoomCode(code, me());
      renderLobby();
    } catch (e) {
      $('multiStatus').textContent = t('Não deu para entrar: {why}', { why: e.message || e });
    }
  };
  $('multiStart').onclick = () => net.role === 'host' && hostStart();
  $('multiLeave').onclick = () => {
    leaveRoom();
    renderLobby();
  };
  if (!listening) {
    onNet(onNetEvent);
    listening = true;
  }
  renderLobby();
  show('multi');
}
function renderLobby() {
  const { t } = ctx;
  const inRoom = !!net.role;
  $('lobby').hidden = !inRoom;
  $('multiJoin').hidden = inRoom;
  if (!inRoom) return;
  $('roomCode').textContent = net.code;
  $('players').replaceChildren(
    ...[...net.players.values()].map(p => {
      const li = document.createElement('li');
      li.innerHTML = `${escapeHtml(p.name)} · ${escapeHtml((CAR_INFO.find(c => c.id === p.car) || CAR_INFO[0]).n)}${p.host ? ` <small>${escapeHtml(t('anfitrião'))}</small>` : ''}`;
      return li;
    })
  );
  $('playersCount').textContent = t('{n} de {max}', { n: net.players.size, max: MAX_PLAYERS });
  const host = net.role === 'host';
  for (const id of ['multiStage', 'multiBots']) $(id).disabled = !host;
  if (!host && net.settings) {
    $('multiStage').value = net.settings.stage;
    $('multiBots').value = String(net.settings.bots);
  }
  $('multiStart').hidden = !host;
  $('waitHost').hidden = host;
}
function onNetEvent(ev) {
  if (!ctx) return;
  const { t } = ctx;
  if (ev.type === 'lobby') return renderLobby();
  if (ev.type === 'hostLeft') {
    if (ctx.app.run?.net) ctx.leaveToMenu();
    leaveRoom();
    return;
  }
  if (ev.type === 'left') return session?.drop?.(ev.pid);
  if (ev.type === 'msg') {
    const m = ev.m;
    if (m.t === 'start' && net.role === 'client') return void startAs(m, false);
    session?.onMsg(ev.from, m);
  }
  void t;
}

const COLORS = [0xd8382a, 0x2f62c8, 0x3a8a4a, 0xf0b030, 0x8a3ac8, 0xe86a2a, 0x2ac8c8, 0xe8e8e8];
function hostStart() {
  const cfg = { ...(ctx.profile.multi || { stage: 'vale', bots: 2 }) };
  net.inMatch = true;
  setSettings(cfg);
  const players = [...net.players.values()];
  const grid = players.map((p, i) => ({ pid: p.pid, name: p.name, car: p.car || 'hatch', color: COLORS[i % COLORS.length] }));
  for (let b = 0; b < cfg.bots; b++) grid.push({ bot: true, name: RIVALS[b % RIVALS.length], car: ['seda', 'buggy', 'picape', 'hatch'][b % 4], color: COLORS[(players.length + b) % COLORS.length] });
  const msg = { t: 'start', cfg: { kind: 'multi', stage: cfg.stage, laps: stageById(cfg.stage).laps }, grid };
  sendAll(msg);
  startAs(msg, true);
}

async function startAs(m, host) {
  const run = await ctx.buildRun(m.cfg, {});
  const r = run.race;
  m.grid.forEach((g, i) => {
    const mine = g.pid === net.pid;
    const c = r.addCar(g.car, { name: g.name, color: g.color, local: mine, remote: !mine && !g.bot ? true : !mine && g.bot && !host, ai: g.bot && host, skill: 0.88 });
    c.pid = g.pid;
    c.slot = i;
    if (mine) run.me = c;
  });
  session = createSession(run, host);
  run.net = session;
  ctx.beginPlay(run);
}

function createSession(run, host) {
  const r = run.race;
  let poseT = 0;
  const api = {
    host,
    onMsg(from, m) {
      if (m.t === 'poses') {
        for (const p of m.p) {
          const c = r.cars[p[0]];
          if (!c || c === run.me || (host && !c.remote)) continue;
          apply(c, p);
        }
      } else if (m.t === 'pose' && host) {
        const c = r.cars.find(x => x.pid === from);
        if (c) apply(c, m.p);
      } else if (m.t === 'fin') {
        const c = r.cars[m.id];
        if (c && !c.done) {
          c.done = true;
          c.finishTime = m.time;
          if (host) sendAll({ t: 'fin', id: m.id, time: m.time });
        }
      }
    },
    step(dt) {
      // os carros dos outros deslizam até a última posição recebida
      for (const c of r.cars)
        if (c.remote && c.target) {
          const k = Math.min(1, dt * 10);
          for (let i = 0; i < 3; i++) c.pos[i] += (c.target[i] - c.pos[i]) * k;
          c.q = c.target.slice(3, 7);
        }
      // o meu carro terminou: avisa
      const me = run.me;
      if (me?.done && !me.sentFin) {
        me.sentFin = true;
        const msg = { t: 'fin', id: r.cars.indexOf(me), time: me.finishTime };
        if (host) sendAll(msg);
        else toHost(msg);
      }
      poseT -= dt;
      if (poseT > 0) return;
      poseT = 0.1;
      if (host) {
        sendAll({ t: 'poses', p: r.cars.filter(c => !c.remote || c.target).map(c => pack(c)) });
        // bots do anfitrião que terminaram
        for (const c of r.cars)
          if (c.ai && c.done && !c.sentFin) {
            c.sentFin = true;
            sendAll({ t: 'fin', id: r.cars.indexOf(c), time: c.finishTime });
          }
      } else if (me) toHost({ t: 'pose', p: pack(me) });
    },
    drop(pid) {
      const c = r.cars.find(x => x.pid === pid);
      if (c && !c.done) {
        c.done = true;
        c.finishTime = null;
      }
    },
    leave() {
      leaveRoom();
      session = null;
    }
  };
  const pack = c => [r.cars.indexOf(c), r2(c.pos[0]), r2(c.pos[1]), r2(c.pos[2]), ...c.q.map(v => Math.round(v * 1000) / 1000), r2(c.speed), r2(c.steer)];
  function apply(c, p) {
    c.target = [p[1], p[2], p[3], p[4], p[5], p[6], p[7]];
    if (!c.seen) {
      c.seen = true;
      c.pos = [p[1], p[2], p[3]];
    }
    c.speed = p[8];
    c.steer = p[9];
    c.near = r.track.nearest(c.pos[0], c.pos[2], c.hint);
    c.hint = c.near.i;
  }
  return api;
}
