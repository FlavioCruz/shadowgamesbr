/**
 * Cooperativo: até 4 construtores defendendo o mesmo Coração. O anfitrião roda a partida inteira; quem
 * entra roda só o próprio boneco e manda as ações (cavar, construir, atirar…) como pedidos.
 *
 * Mensagens (t = tipo), anfitrião → jogador:
 *   start  { cfg, snap (mundo), state, you (id do boneco) } — para quem chega (no começo ou no meio)
 *   tick   (10 por segundo) vox (voxels que mudaram: chave, material…), en (Ocos), pl (gente), tu
 *          (balistas), hs (Coração), ph (fase), st (recursos), lv (melhorias), ev (eventos), fon/foff
 *          (fogo), bd (pedaços caindo)
 * jogador → anfitrião: pose (posição), act (uma ação)
 */
import { net, onNet, offNet, createRoom, joinRoomCode, sendAll, sendTo, toHost, leave as leaveRoom, setSettings, MAX_PLAYERS } from './session.js';
import { MAPS, mapById } from '../config/maps.js';
import { DIFFICULTY } from '../config/enemies.js';
import { ENEMIES, enemyById } from '../config/enemies.js';
import { snapshot } from '../../../shared/voxel/snapshot.js';
import { escapeHtml } from '../ui/hud.js';

const $ = id => document.getElementById(id);
const PHASES = ['day', 'night', 'dawn', 'livre'];
const KINDS = ENEMIES.map(e => e.id);
const SHARE = new Set(['kill', 'boom', 'heart', 'built', 'collapse', 'night', 'wave', 'dawn', 'day', 'lost', 'won', 'dust', 'emerge', 'spawn', 'turretDown', 'callNight', 'bought', 'down', 'hurt', 'repair', 'pour', 'bash', 'shot', 'gone', 'respawn', 'cant', 'tooHard', 'dig', 'thud', 'hitE']);
const r2 = v => Math.round(v * 100) / 100;

let ctx = null;
let listening = false;

/* ------------------------------------------------------------------ sala */
export function openCoop(gameCtx) {
  ctx = gameCtx;
  const { profile, t, show } = ctx;
  $('multiName').value = profile.name;
  $('multiStatus').textContent = '';
  $('lobby').hidden = !net.role;
  $('multiJoin').hidden = !!net.role;
  const cfg = profile.coop;
  $('coopMap').replaceChildren(
    ...MAPS.map(m => {
      const o = document.createElement('option');
      o.value = m.id;
      o.textContent = m.n;
      return o;
    })
  );
  $('coopDiff').replaceChildren(
    ...DIFFICULTY.map(d => {
      const o = document.createElement('option');
      o.value = d.id;
      o.textContent = d.n;
      return o;
    })
  );
  $('coopMap').value = cfg.map;
  $('coopDiff').value = cfg.difficulty;
  $('coopMode').value = cfg.mode;
  const changed = () => {
    cfg.map = $('coopMap').value;
    cfg.difficulty = $('coopDiff').value;
    cfg.mode = $('coopMode').value;
    ctx.profile && (profile.coop = cfg);
    if (net.role === 'host') setSettings({ ...cfg });
  };
  for (const id of ['coopMap', 'coopDiff', 'coopMode']) $(id).onchange = changed;
  const me = () => ({ name: ($('multiName').value.trim() || t('Construtor')).slice(0, 16), color: profile.color });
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
      if (net.inMatch) $('multiStatus').textContent = t('Partida em andamento: entrando…');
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
      li.innerHTML = `${escapeHtml(p.name)}${p.host ? ` <small>${escapeHtml(t('anfitrião'))}</small>` : ''}`;
      return li;
    })
  );
  $('playersCount').textContent = t('{n} de {max}', { n: net.players.size, max: MAX_PLAYERS });
  const host = net.role === 'host';
  for (const id of ['coopMap', 'coopDiff', 'coopMode']) $(id).disabled = !host;
  if (!host && net.settings) {
    $('coopMap').value = net.settings.map;
    $('coopDiff').value = net.settings.difficulty;
    $('coopMode').value = net.settings.mode;
  }
  $('multiStart').hidden = !host;
  $('waitHost').hidden = host;
}

function onNetEvent(ev) {
  if (!ctx) return;
  const { t, hud } = ctx;
  if (ev.type === 'lobby') return renderLobby();
  if (ev.type === 'joined') {
    hud?.toast(t('{name} entrou', { name: escapeHtml(ev.name) }), 'info');
    if (session?.host && net.inMatch) session.welcome(ev.pid);
    return;
  }
  if (ev.type === 'left') {
    hud?.toast(t('{name} saiu', { name: escapeHtml(ev.name || '') }), 'info');
    session?.dropPlayer(ev.pid);
    return;
  }
  if (ev.type === 'hostLeft') {
    if (ctx.app.run?.coop) ctx.showResults(t('O anfitrião saiu'), t('A partida acabou.'), [], [[t('Menu'), () => ctx.leaveToMenu()]]);
    leaveRoom();
    return;
  }
  if (ev.type === 'msg') {
    const m = ev.m;
    if (m.t === 'start' && net.role === 'client') return void clientStart(m);
    session?.onMsg(ev.from, m);
  }
}

/* ------------------------------------------------------------------ partida */
let session = null;

async function hostStart() {
  const cfg = { ...ctx.profile.coop };
  net.inMatch = true;
  setSettings(cfg);
  const run = await ctx.buildRun(cfg.mode, cfg, null, { authority: true });
  const me = ctx.addMe(run);
  me.pid = net.pid;
  session = createHostSession(run);
  run.coop = session;
  // um boneco para cada um que já está na sala
  for (const p of net.players.values()) if (p.pid !== net.pid) session.welcome(p.pid);
  if (!(await ctx.waitChunks(run))) return;
  ctx.beginPlay(run);
  ctx.hud.banner(ctx.t('Cooperativo'), ctx.t('Defendam o Coração juntos'));
}
/** Para os testes e para quem já está numa sala: começa a partida do anfitrião. */
export const startCoopRun = () => hostStart();

async function clientStart(m) {
  const run = await ctx.buildRun(m.cfg.mode, m.cfg, null, { authority: false, snapshot: m.snap, send: act => toHost({ t: 'act', a: act }), firstId: 1e6 });
  session = createClientSession(run, m);
  run.coop = session;
  if (!(await ctx.waitChunks(run))) return;
  ctx.beginPlay(run);
  ctx.hud.banner(ctx.t('Cooperativo'), ctx.t('Defendam o Coração juntos'));
}

/* ---------------- anfitrião ---------------- */
function createHostSession(run) {
  const sim = run.sim,
    world = sim.world;
  world.netLog = [];
  const byPid = new Map();
  let tickT = 0;
  const shared = [];
  let fireSent = new Set();
  const bodyIds = new Set();
  let lastLv = '';
  const api = {
    host: true,
    welcome(pid) {
      const p = net.players.get(pid);
      if (!p) return;
      let a = byPid.get(pid);
      if (!a) {
        a = sim.addPlayer({ name: p.name, color: p.color ?? 0, pid, remote: true, dx: (Math.random() - 0.5) * 4, dz: 3 });
        byPid.set(pid, a);
      }
      sendTo(pid, {
        t: 'start',
        cfg: { ...ctx.profile.coop },
        snap: snapshot(world),
        you: a.id,
        state: fullState()
      });
    },
    dropPlayer(pid) {
      const a = byPid.get(pid);
      if (a) sim.removeActor(a);
      byPid.delete(pid);
    },
    onMsg(from, m) {
      const a = byPid.get(from);
      if (!a) return;
      if (m.t === 'pose') {
        Object.assign(a, { x: m.p[0], y: m.p[1], z: m.p[2], vx: m.p[3], vz: m.p[4], yaw: m.p[5], pitch: m.p[6], slot: m.p[7], swing: m.p[8] });
        a.input.yaw = a.yaw;
        a.input.pitch = a.pitch;
      } else if (m.t === 'act' && m.a && typeof m.a.t === 'string') {
        m.a.id = a.id; // só age pelo próprio boneco
        sim.apply(m.a);
      }
    },
    step(dt) {
      // os eventos que os outros também precisam ver/ouvir
      for (const e of sim.events) if (SHARE.has(e.t)) shared.push(e);
      tickT -= dt;
      if (tickT > 0) return;
      tickT = 0.1;
      sendAll(tick());
    },
    leave() {
      leaveRoom();
      session = null;
    }
  };
  function fullState() {
    return {
      stock: sim.stock,
      levels: sim.levels,
      plan: [...sim.plan].flat(),
      turrets: sim.turrets.map(tt => [tt.id, tt.vx, tt.vy, tt.vz, Math.round(tt.hp)]),
      heart: [sim.heart.hp, sim.heart.max],
      ph: [PHASES.indexOf(sim.phase), r2(sim.clock), sim.night, sim.waveIndex, sim.queue.length],
      players: sim.actors.filter(a => a.type === 'player').map(a => [a.id, a.name, a.color, r2(a.x), r2(a.y), r2(a.z)])
    };
  }
  function tick() {
    const msg = { t: 'tick' };
    if (world.netLog.length) {
      msg.vox = world.netLog;
      world.netLog = [];
    }
    msg.en = sim.actors
      .filter(a => a.type === 'enemy')
      .map(a => [a.id, KINDS.indexOf(a.kind), r2(a.x), r2(a.y), r2(a.z), r2(a.yaw), Math.round(a.hp), (a.alive ? 1 : 0) | (a.burrow ? 2 : 0) | (a.climbing ? 4 : 0) | (a.swing > 0.5 ? 8 : 0), r2(a.vx), r2(a.vz), a.maxHp]);
    msg.pl = sim.actors.filter(a => a.type === 'player').map(a => [a.id, r2(a.x), r2(a.y), r2(a.z), r2(a.yaw), r2(a.pitch), a.slot, Math.round(a.hp), a.alive ? 1 : 0, r2(a.swing || 0), a.name, a.color, a.maxHp]);
    msg.tu = sim.turrets.map(tt => [tt.id, tt.vx, tt.vy, tt.vz, r2(tt.yaw), r2(tt.pitch), Math.round(tt.hp), Math.round(tt.max)]);
    msg.hs = [Math.round(sim.heart.hp), sim.heart.max, sim.heart.hitT > 0 ? 1 : 0];
    msg.ph = [PHASES.indexOf(sim.phase), r2(sim.clock), sim.night, sim.waveIndex, sim.queue.length];
    msg.st = sim.stock;
    const lv = JSON.stringify(sim.levels);
    if (lv !== lastLv) {
      msg.lv = sim.levels;
      lastLv = lv;
    }
    if (shared.length) msg.ev = shared.splice(0);
    // fogo
    const now = new Set(sim.ws.fire.burning.keys());
    const on = [],
      off = [];
    for (const k of now) if (!fireSent.has(k)) on.push(k);
    for (const k of fireSent) if (!now.has(k)) off.push(k);
    fireSent = now;
    if (on.length) msg.fon = on;
    if (off.length) msg.foff = off;
    // pedaços caindo
    const bd = [];
    for (const b of sim.ws.debris.bodies) {
      if (!bodyIds.has(b.id)) {
        bodyIds.add(b.id);
        bd.push([b.id, 1, b.dims, Array.from(b.grid), b.com]);
      }
      bd.push([b.id, 0, b.pos.map(r2), b.q.map(v => Math.round(v * 1000) / 1000)]);
    }
    for (const id of bodyIds) if (!sim.ws.debris.bodies.some(b => b.id === id)) (bd.push([id, 2]), bodyIds.delete(id));
    if (bd.length) msg.bd = bd;
    return msg;
  }
  return api;
}

/* ---------------- quem entra ---------------- */
function createClientSession(run, start) {
  const sim = run.sim,
    world = sim.world;
  const me = ctx.addMe(run, { id: start.you });
  me.pid = net.pid;
  const s = start.state;
  applyState(s);
  for (let i = 0; i < s.plan.length; i += 2) sim.plan.set(s.plan[i], s.plan[i + 1]);
  let poseT = 0;
  const remoteBodies = new Map();
  const remoteProj = new Map();
  const api = {
    host: false,
    onMsg(from, m) {
      if (m.t === 'tick') onTick(m);
    },
    step(dt) {
      // projéteis só de enfeite (o anfitrião decide onde batem)
      for (const p of sim.projectiles) {
        p.vel[1] -= p.g * dt;
        p.pos[0] += p.vel[0] * dt;
        p.pos[1] += p.vel[1] * dt;
        p.pos[2] += p.vel[2] * dt;
        p.life -= dt;
        if (p.life <= 0 || world.solid(Math.floor(p.pos[0] * 2), Math.floor(p.pos[1] * 2), Math.floor(p.pos[2] * 2))) p.done = true;
      }
      if (sim.projectiles.some(p => p.done)) {
        for (const p of sim.projectiles) if (p.done) ctx.app.run?.fx.projectileGone(p);
        sim.projectiles = sim.projectiles.filter(p => !p.done);
      }
      // Ocos: andam entre um tique e outro
      for (const a of sim.actors)
        if (a.type === 'enemy' && a.alive) {
          a.x += (a.vx || 0) * dt;
          a.z += (a.vz || 0) * dt;
          if (a.tx != null) {
            a.x += (a.tx - a.x) * Math.min(1, dt * 8);
            a.y += (a.ty - a.y) * Math.min(1, dt * 8);
            a.z += (a.tz - a.z) * Math.min(1, dt * 8);
          }
          a.swing = Math.max(0, (a.swing || 0) - dt * 2.5);
        } else if (a.type === 'enemy') a.deadT -= dt;
      poseT -= dt;
      if (poseT <= 0) {
        poseT = 1 / 15;
        toHost({ t: 'pose', p: [r2(me.x), r2(me.y), r2(me.z), r2(me.vx), r2(me.vz), r2(me.yaw), r2(me.pitch), me.slot, r2(me.swing || 0)] });
      }
    },
    leave() {
      leaveRoom();
      session = null;
    }
  };
  function applyState(st) {
    Object.assign(sim.stock, st.stock);
    Object.assign(sim.levels, st.levels);
    sim.refreshStats();
    sim.turrets = [];
    for (const [id, vx, vy, vz, hp] of st.turrets) sim.addTurret(vx, vy, vz, { id, hp });
    sim.heart.hp = st.heart[0];
    sim.heart.max = st.heart[1];
    phase(st.ph);
  }
  function phase(ph) {
    sim.phase = PHASES[ph[0]] || 'day';
    sim.clock = ph[1];
    sim.night = ph[2];
    sim.waveIndex = ph[3];
    sim.queue.length = ph[4];
  }
  function onTick(m) {
    if (m.vox) {
      for (let i = 0; i < m.vox.length; i += 2) {
        const [x, y, z] = world.unkey(m.vox[i]);
        world.set(x, y, z, m.vox[i + 1]);
      }
    }
    // Ocos
    const seen = new Set();
    for (const [id, kind, x, y, z, yaw, hp, flags, vx, vz, maxHp] of m.en || []) {
      seen.add(id);
      let a = sim.byId.get(id);
      if (!a) {
        const def = enemyById(KINDS[kind]);
        a = { id, type: 'enemy', kind: def.id, def, x, y, z, tx: x, ty: y, tz: z, vx: 0, vz: 0, yaw, r: def.r, h: def.h, hp, maxHp, alive: true, swing: 0, deadT: 1.5 };
        sim.actors.push(a);
        sim.byId.set(id, a);
      }
      Object.assign(a, { tx: x, ty: y, tz: z, yaw, hp, maxHp, vx, vz, alive: !!(flags & 1), burrow: !!(flags & 2), climbing: !!(flags & 4) });
      if (flags & 8) a.swing = 1;
    }
    for (const a of [...sim.actors]) if (a.type === 'enemy' && !seen.has(a.id)) sim.removeActor(a);
    // gente
    for (const [id, x, y, z, yaw, pitch, slot, hp, alive, swing, name, color, maxHp] of m.pl || []) {
      let a = sim.byId.get(id);
      if (a === me) {
        me.hp = hp;
        me.maxHp = maxHp;
        if (!alive && me.alive) me.alive = false;
        if (alive && !me.alive) {
          me.alive = true;
          me.x = x;
          me.y = y;
          me.z = z;
        }
        continue;
      }
      if (!a) {
        a = sim.addPlayer({ id, name, color, remote: true });
        sim.nextId = Math.max(sim.nextId, 1e6);
      }
      Object.assign(a, { x, y, z, yaw, pitch, slot, hp, maxHp, alive: !!alive, swing, name, color });
    }
    // balistas
    if (m.tu) {
      const keep = new Set(m.tu.map(x => x[0]));
      sim.turrets = sim.turrets.filter(tt => keep.has(tt.id));
      for (const [id, vx, vy, vz, yaw, pitch, hp, max] of m.tu) {
        let tt = sim.turrets.find(x => x.id === id);
        if (!tt) tt = sim.addTurret(vx, vy, vz, { id, hp });
        Object.assign(tt, { yaw, pitch, hp, max });
      }
    }
    if (m.hs) {
      sim.heart.hp = m.hs[0];
      sim.heart.max = m.hs[1];
      if (m.hs[2]) sim.heart.hitT = 0.3;
      else sim.heart.hitT = Math.max(0, sim.heart.hitT - 0.1);
    }
    if (m.ph) phase(m.ph);
    if (m.st) Object.assign(sim.stock, m.st);
    if (m.lv) {
      Object.assign(sim.levels, m.lv);
      sim.refreshStats();
    }
    // fogo (para as chamas aparecerem)
    for (const k of m.fon || []) sim.ws.fire.burning.set(k, 5);
    for (const k of m.foff || []) sim.ws.fire.burning.delete(k);
    // pedaços caindo
    for (const b of m.bd || []) {
      const [id, kind] = b;
      if (kind === 1) {
        const body = { id: 'r' + id, dims: b[2], grid: Uint8Array.from(b[3]), com: b[4], pos: [0, -100, 0], q: [0, 0, 0, 1] };
        remoteBodies.set(id, body);
        ctx.app.run.fx.bodySpawn(body);
        sim.ws.debris.bodies.push(body);
      } else if (kind === 0) {
        const body = remoteBodies.get(id);
        if (body) {
          body.pos = b[2];
          body.q = b[3];
        }
      } else {
        const body = remoteBodies.get(id);
        if (body) {
          ctx.app.run.fx.bodyRemove(body);
          sim.ws.debris.bodies.splice(sim.ws.debris.bodies.indexOf(body), 1);
          remoteBodies.delete(id);
        }
      }
    }
    // eventos (sons, efeitos, avisos) e projéteis
    for (const e of m.ev || []) {
      if (e.t === 'shot' && e.p) {
        const p = { ...e.p, color: e.type === 'orb' ? 0xff7a2a : 0xffffff, bolt: e.type === 'arrow', spell: e.type === 'orb' ? { fire: true } : null, size: e.type === 'orb' ? 0.3 : undefined };
        remoteProj.set(p.id, p);
        sim.projectiles.push(p);
      } else if (e.t === 'gone') {
        const p = remoteProj.get(e.id);
        if (p) p.done = true;
        remoteProj.delete(e.id);
      } else if (e.t === 'respawn' && e.id === me.id) {
        const a = (m.pl || []).find(x => x[0] === me.id);
        if (a) {
          me.x = a[1];
          me.y = a[2];
          me.z = a[3];
          me.vx = me.vy = me.vz = 0;
        }
      }
      sim.events.push(e);
    }
  }
  return api;
}
