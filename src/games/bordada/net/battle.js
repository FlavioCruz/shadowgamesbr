/**
 * Multijogador: dois times (azul e vermelho), um navio por capitão e bots completando os times. O
 * anfitrião roda a batalha inteira; quem entra só desenha e manda os comandos do próprio navio (o navio é
 * lento: o atraso da rede quase não se nota).
 *
 * Mensagens (t = tipo), anfitrião → jogador:
 *   start { sea, ships (classe, time, nome, id, posição), snaps (o que já mudou em cada navio e nas
 *          ilhas), you (id do seu navio) }
 *   tick  (10 por segundo) sp (poses), vx (voxels que mudaram em cada navio), iv (nas ilhas), w (vento),
 *          ev (eventos: tiros, acertos, mastros…), fg (canhões dos fortes)
 *   end   { team } — o time que venceu
 * jogador → anfitrião: ctl (pano, leme, bordada, munição, reparo, abordagem, ordens)
 */
import { net, onNet, createRoom, joinRoomCode, sendAll, sendTo, toHost, leave as leaveRoom, setSettings, updateMe, MAX_PLAYERS } from './session.js';
import { SEAS, seaById } from '../config/missions.js';
import { SHIPS, shipById } from '../config/ships.js';
import { snapshot, restore } from '../../../shared/voxel/snapshot.js';
import { setNextShipId } from '../core/ship.js';
import { escapeHtml } from '../ui/hud.js';

const $ = id => document.getElementById(id);
const SHARE = new Set(['shot', 'gone', 'hit', 'impact', 'splash', 'magazine', 'mast', 'sinking', 'sunk', 'struck', 'boarding', 'captured', 'repelled', 'ram', 'aground', 'fortFire', 'fortGun', 'shard']);
const r2 = v => Math.round(v * 100) / 100;
let ctx = null,
  listening = false,
  session = null;

export function openMulti(gameCtx) {
  ctx = gameCtx;
  const { profile, t, show } = ctx;
  $('multiName').value = profile.name;
  $('multiStatus').textContent = '';
  const cfg = profile.multi;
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
  fill('multiSea', SEAS.map(s => [s.id, s.n]), cfg.sea, v => {
    cfg.sea = v;
    if (net.role === 'host') setSettings({ ...cfg });
  });
  fill('multiBots', [0, 1, 2, 3, 4].map(n => [n, String(n)]), cfg.bots, v => {
    cfg.bots = +v;
    if (net.role === 'host') setSettings({ ...cfg });
  });
  fill('multiShip', SHIPS.map(s => [s.id, s.n]), cfg.ship, v => {
    cfg.ship = v;
    ctx.profile && updateMe({ ship: v });
  });
  const me = () => ({ name: ($('multiName').value.trim() || t('Capitão')).slice(0, 16), ship: cfg.ship });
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
      li.className = 't' + (p.team || 0);
      li.innerHTML = `${escapeHtml(p.name)} · ${escapeHtml(shipById(p.ship).n)}${p.host ? ` <small>${escapeHtml(t('anfitrião'))}</small>` : ''}`;
      return li;
    })
  );
  $('playersCount').textContent = t('{n} de {max}', { n: net.players.size, max: MAX_PLAYERS });
  const host = net.role === 'host';
  for (const id of ['multiSea', 'multiBots']) $(id).disabled = !host;
  if (!host && net.settings) {
    $('multiSea').value = net.settings.sea;
    $('multiBots').value = String(net.settings.bots);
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
    session?.dropPlayer?.(ev.pid);
    return;
  }
  if (ev.type === 'hostLeft') {
    if (ctx.app.run?.net) ctx.showResults(t('O anfitrião saiu'), t('A partida acabou.'), [], [[t('Menu'), () => ctx.leaveToMenu()]]);
    leaveRoom();
    return;
  }
  if (ev.type === 'msg') {
    const m = ev.m;
    if (m.t === 'start' && net.role === 'client') return void clientStart(m);
    session?.onMsg(ev.from, m);
  }
}

const seaSpec = cfg => ({ ...seaById(cfg.sea), difficulty: 'normal', wind: [cfg.windDir ?? 1.3, 0.85] });
const CLASSES = ['chalupa', 'bergantim', 'fragata'];
const BOT_NAMES = ['Gaivota', 'Garra', 'Estrela', 'Corvo', 'Aurora', 'Tubarão', 'Coragem', 'Fúria'];

async function hostStart() {
  const cfg = { ...ctx.profile.multi, windDir: Math.random() * Math.PI * 2 };
  net.inMatch = true;
  setSettings(cfg);
  setNextShipId(1);
  const run = await ctx.buildRun('multi', seaSpec(cfg));
  const b = run.battle;
  const c = b.center;
  const players = [...net.players.values()];
  const byPid = new Map();
  const counts = [0, 0];
  const place = (team, i) => ({ x: c + (team ? 140 : -140) + (i % 2) * (team ? 30 : -30), z: c + (i - 1.5) * 42, yaw: team ? Math.PI / 2 : -Math.PI / 2 });
  players.forEach((p, i) => {
    const team = i % 2;
    p.team = team;
    const s = b.addShip(p.ship || 'fragata', { team, ...place(team, counts[team]++), name: p.name, player: i });
    byPid.set(p.pid, s);
    if (p.pid === net.pid) run.me = s;
  });
  // bots completando os times
  for (const team of [0, 1])
    for (let k = 0; k < cfg.bots; k++) b.addShip(CLASSES[k % 3], { team, ...place(team, counts[team]++), ai: {}, name: BOT_NAMES[(team * 4 + k) % BOT_NAMES.length], pirate: team === 1 });
  session = createHostSession(run, byPid, cfg);
  run.net = session;
  for (const p of players) if (p.pid !== net.pid) session.welcome(p.pid, true);
  if (!(await ctx.waitChunks(run))) return;
  ctx.beginPlay(run);
  ctx.hud.banner(ctx.t('Batalha'), ctx.t('Afunde ou renda a frota inimiga'));
}

async function clientStart(m) {
  setNextShipId(1);
  const run = await ctx.buildRun('multi', seaSpec(m.cfg), { authority: false });
  const b = run.battle;
  for (const sh of m.ships) {
    const s = b.addShip(sh.cls, { id: sh.id, team: sh.team, x: sh.x, z: sh.z, yaw: sh.yaw, name: sh.name, pirate: sh.pirate });
    s.grid.originals = new Map();
    if (m.snaps[sh.id]) restore(s.grid, m.snaps[sh.id]);
  }
  if (m.isle) restore(b.world, m.isle);
  run.me = b.ships.find(s => s.id === m.you) || b.ships[0];
  session = createClientSession(run);
  run.net = session;
  if (!(await ctx.waitChunks(run))) return;
  ctx.beginPlay(run);
  ctx.hud.banner(ctx.t('Batalha'), ctx.t('Afunde ou renda a frota inimiga'));
}

/* ---------------- anfitrião ---------------- */
function createHostSession(run, byPid, cfg) {
  const b = run.battle;
  for (const s of b.ships) s.grid.netLog = [];
  b.world.netLog = [];
  let tickT = 0;
  const shared = [];
  const api = {
    host: true,
    welcome(pid, atStart = false) {
      const p = net.players.get(pid);
      if (!p) return;
      let s = byPid.get(pid);
      if (!s) {
        const team = [0, 1].sort((x, y) => b.ships.filter(o => o.team === x && o.alive).length - b.ships.filter(o => o.team === y && o.alive).length)[0];
        const c = b.center;
        s = b.addShip(p.ship || 'fragata', { team, x: c + (team ? 160 : -160), z: c + (Math.random() - 0.5) * 120, yaw: team ? Math.PI / 2 : -Math.PI / 2, name: p.name, player: 9 });
        s.grid.netLog = [];
        byPid.set(pid, s);
      }
      void atStart;
      sendTo(pid, {
        t: 'start',
        cfg,
        you: s.id,
        ships: b.ships.filter(o => o.alive).map(o => ({ id: o.id, cls: o.cls.id, team: o.team, name: o.name, x: o.x, z: o.z, yaw: o.yaw, pirate: o.team === 1 && !o.player })),
        snaps: Object.fromEntries(b.ships.filter(o => o.alive && o.grid.originals?.size).map(o => [o.id, snapshot(o.grid)])),
        isle: b.world.originals?.size ? snapshot(b.world) : null
      });
    },
    dropPlayer(pid) {
      const s = byPid.get(pid);
      if (s) s.ai = {}; // o navio de quem saiu vira bot
      byPid.delete(pid);
    },
    onMsg(from, m) {
      const s = byPid.get(from);
      if (!s || m.t !== 'ctl' || !m.c) return;
      ctx.applyControl(run, s, m.c);
    },
    step(dt) {
      for (const e of b.events) if (SHARE.has(e.t)) shared.push(e);
      tickT -= dt;
      if (tickT > 0) return;
      tickT = 0.1;
      const msg = {
        t: 'tick',
        w: [r2(b.wind[0]), r2(b.wind[1])],
        sp: b.ships.map(s => [s.id, r2(s.x), r2(s.z), r2(s.yaw), r2(s.y), r2(s.roll), r2(s.pitch), r2(s.draft), r2(s.speed), s.sail, Math.round(s.crew), Math.round(s.water), (s.sinking ? 1 : 0) | (s.struck ? 2 : 0) | (s.repairing ? 4 : 0), s.team, r2(s.reload['-1']), r2(s.reload['1']), s.breaches, s.fire.burning.size ? [...s.fire.burning.keys()].slice(0, 40) : 0])
      };
      const vx = [];
      for (const s of b.ships)
        if (s.grid.netLog?.length) {
          vx.push([s.id, s.grid.netLog]);
          s.grid.netLog = [];
        }
      if (vx.length) msg.vx = vx;
      if (b.world.netLog.length) {
        msg.iv = b.world.netLog;
        b.world.netLog = [];
      }
      msg.fg = b.forts.map(f => f.cannons.map(c => (c.alive ? 1 : 0)));
      if (shared.length) msg.ev = shared.splice(0).filter(e => e.t !== 'shard' || Math.random() < 0.4);
      sendAll(msg);
    },
    checkEnd() {
      if (run.over) return;
      for (const team of [0, 1]) {
        if (b.ships.some(s => s.team === team && s.alive && !s.sinking && !s.struck)) continue;
        const winner = 1 - team;
        sendAll({ t: 'end', team: winner });
        finish(run, winner);
        return;
      }
    },
    leave() {
      leaveRoom();
      session = null;
    }
  };
  return api;
}

/* ---------------- quem entra ---------------- */
function createClientSession(run) {
  const b = run.battle;
  let ctlT = 0;
  let pending = {};
  const api = {
    host: false,
    control(ctl) {
      // o leme vai sempre; o resto, quando muda
      pending = { ...pending, ...ctl };
      if (ctl.fire || ctl.board || ctl.order || ctl.repair != null || ctl.sail != null) flush();
    },
    onMsg(from, m) {
      if (m.t === 'tick') onTick(m);
      else if (m.t === 'end') finish(run, m.team);
    },
    step(dt) {
      // os navios andam entre um tique e outro
      for (const s of b.ships) {
        if (s.tx == null) continue;
        s.x += (s.tx - s.x) * Math.min(1, dt * 6);
        s.z += (s.tz - s.z) * Math.min(1, dt * 6);
        s.yaw += angle(s.tyaw - s.yaw) * Math.min(1, dt * 6);
      }
      // balas só de enfeite (o anfitrião decide onde batem)
      for (const p of b.projectiles) {
        p.vel[1] -= 9.8 * dt;
        p.pos[0] += p.vel[0] * dt;
        p.pos[1] += p.vel[1] * dt;
        p.pos[2] += p.vel[2] * dt;
        p.life -= dt;
      }
      b.projectiles = b.projectiles.filter(p => p.life > 0 && p.pos[1] > -2);
      ctlT -= dt;
      if (ctlT <= 0) {
        ctlT = 1 / 12;
        flush();
      }
    },
    leave() {
      leaveRoom();
      session = null;
    }
  };
  function flush() {
    toHost({ t: 'ctl', c: pending });
    pending = {};
  }
  const angle = d => {
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  function onTick(m) {
    if (m.w) b.wind = m.w;
    const seen = new Set();
    for (const [id, x, z, yaw, y, roll, pitch, draft, speed, sail, crew, water, flags, team, rp, rs, breaches, fire] of m.sp || []) {
      const s = b.ships.find(o => o.id === id);
      if (!s) continue;
      seen.add(id);
      if (s.tx == null) Object.assign(s, { x, z, yaw });
      Object.assign(s, { tx: x, tz: z, tyaw: yaw, y, roll, pitch, draft, speed, sail, crew, water, team, breaches, sinking: flags & 1 ? 1 : 0, struck: !!(flags & 2), repairing: !!(flags & 4) });
      s.reload['-1'] = rp;
      s.reload['1'] = rs;
      s.fire.burning.clear();
      if (fire) for (const k of fire) s.fire.burning.set(k, 5);
    }
    for (const s of b.ships)
      if (!seen.has(s.id) && s.alive) {
        s.alive = false;
        b.events.push({ t: 'sunk', id: s.id });
      }
    b.ships = b.ships.filter(s => s.alive);
    for (const [id, log] of m.vx || []) {
      const s = b.ships.find(o => o.id === id);
      if (!s) continue;
      for (let i = 0; i < log.length; i += 2) {
        const [x, y, z] = s.grid.unkey(log[i]);
        s.grid.set(x, y, z, log[i + 1]);
      }
    }
    if (m.iv)
      for (let i = 0; i < m.iv.length; i += 2) {
        const [x, y, z] = b.world.unkey(m.iv[i]);
        b.world.set(x, y, z, m.iv[i + 1]);
      }
    if (m.fg) b.forts.forEach((f, i) => f.cannons.forEach((c, j) => (c.alive = !!m.fg[i]?.[j])));
    for (const e of m.ev || []) b.events.push(e);
  }
  return api;
}

function finish(run, winner) {
  if (run.over) return;
  const { t, showResults, leaveToMenu, sound, profile, app } = ctx;
  const mine = run.me?.team ?? 0;
  run.over = winner === mine ? 'won' : 'lost';
  profile.stats.battles++;
  if (run.over === 'won') profile.stats.wins++;
  sound(run.over === 'won' ? 'vitoria' : 'derrota');
  setTimeout(() => {
    if (app.run !== run) return;
    showResults(run.over === 'won' ? t('Vitória!') : t('Derrota'), winner === 0 ? t('O time azul venceu') : t('O time vermelho venceu'), [t('Navios afundados: {n}', { n: run.stats.sunk })], [[t('Menu'), () => leaveToMenu()]]);
  }, 2500);
}
