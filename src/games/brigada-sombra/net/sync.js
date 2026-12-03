/**
 * A partida em rede: liga o mundo (core/world.js) às mensagens da sala (net/session.js).
 *
 * - Pose: posição, velocidade, mira, vida, classe, arma e efeitos de cada soldado (~20 por segundo). Os
 *   soldados dos outros andam suaves: o jogo desenha cada um ~110 ms atrás, entre duas poses recebidas.
 * - Disparos: cada tiro de quem este navegador controla vai junto da pose e vira projétil nos outros.
 * - Dano e morte: quem leva o tiro decide (hurt → o anfitrião avisa quem acertou; died → placar).
 * - Torretas do Engenheiro: vão junto da pose do dono.
 * - Caixas, placar e relógio: o anfitrião decide e manda.
 */
import { net, sendAll, sendTo, toHost } from './session.js';
import { createSoldier, blankInput } from '../core/actor.js';
import { weaponState } from '../core/combat.js';
import { spawnShot, remoteBoom } from '../core/combat.js';
import { defaultKit } from '../config/progression.js';
import { WEAPONS } from '../config/weapons.js';
import { CLASS_IDS } from '../config/classes.js';

const TICK = 1 / 20;
const DELAY = 0.11; // s de atraso na pose dos outros (para interpolar)
const r1 = v => Math.round(v * 10) / 10;
const r3 = v => Math.round(v * 1000) / 1000;

const FLAGS = ['alive', 'crouch', 'onGround', 'jetting'];
const STATUS = ['shield', 'invis', 'adren', 'dash', 'emp'];
export function poseOf(a) {
  let f = 0;
  FLAGS.forEach((k, i) => a[k] && (f |= 1 << i));
  STATUS.forEach((k, i) => a.status[k] > 0 && (f |= 1 << (i + 4)));
  if (a.spawnT > 0) f |= 1 << 9;
  if (a.anim.fire > 0) f |= 1 << 10;
  return { x: r1(a.x), y: r1(a.y), vx: Math.round(a.vx), vy: Math.round(a.vy), a: r3(a.aim), f, h: Math.ceil(a.hp), m: a.maxHp, c: CLASS_IDS.indexOf(a.cls), w: a.weapons[a.slot]?.id, pt: a.paint || 0 };
}
function setFlags(a, f) {
  FLAGS.forEach((k, i) => (a[k] = !!(f & (1 << i))));
  STATUS.forEach((k, i) => (a.status[k] = f & (1 << (i + 4)) ? 1 : 0));
  a.spawnT = f & (1 << 9) ? 1 : 0;
  a.anim.fire = f & (1 << 10) ? 0.05 : 0;
}

/**
 * opts: { world, match, me (meu soldado), isHost, onRemote(actor) (criou um soldado remoto),
 * onHitConfirm(ev), onFeed(item), onEnd(), onGive(kind) }
 */
export function createSync(opts) {
  const { world, match, isHost } = opts;
  const buffers = new Map(), // id → [{ t, s }]
    rawPoses = new Map(), // (anfitrião) id → última pose recebida (para repassar)
    lastSeen = new Map();
  let outShots = [],
    tickT = 0,
    snapT = 0,
    pickupsDirty = true;

  /* ---------- ganchos do mundo ---------- */
  world.hooks.shot = (a, wid, x, y, angles, sid, extra) => {
    if (!world.owns(a)) return;
    outShots.push([a.shotOwner || a.id, a.team, wid, r1(x), r1(y), angles.map(r3), sid, extra ? Math.round(extra.vx) : null, extra ? Math.round(extra.vy) : null]);
  };
  world.hooks.hurt = (victim, amount, by, wid, flags) => {
    if (!by || by === victim.id) return;
    const msg = { t: 'hit', v: victim.id, n: Math.round(amount), h: flags.head ? 1 : 0, x: r1(victim.x), y: r1(victim.y - victim.h) };
    if (isHost) {
      if (by !== world.localId && net.players.has(by)) sendTo(by, msg);
    } else if (victim.local) toHost({ t: 'hurt', ...msg, by });
  };
  world.hooks.kill = (victim, by, wid, flags) => {
    if (isHost || !victim.local) return;
    const assists = [...victim.attackers].filter(([id, r]) => id !== by && r.dmg >= 25 && world.time - r.t < 8).map(([id]) => id);
    toHost({ t: 'died', by, w: wid, h: flags.head ? 1 : 0, as: assists });
  };
  world.hooks.boom = p => {
    const msg = { t: 'boom', sid: p.sid, x: r1(p.x), y: r1(p.y), w: p.wid, o: p.owner, tm: p.team };
    if (isHost) sendAll(msg);
    else toHost(msg);
  };
  world.hooks.pickups = () => (pickupsDirty = true);
  world.hooks.giveRemote = (a, p) => {
    if (p.kind !== 'a' && a.hp >= a.maxHp) return false;
    sendTo(a.id, { t: 'give', k: p.kind });
    return true;
  };

  /* ---------- soldados remotos ---------- */
  function ensureRemote(id, pose) {
    let a = world.byId.get(id);
    if (a) return a;
    const info = match.roster.get(id) || net.players.get(id) || {};
    const cls = CLASS_IDS[pose?.c] || info.cls || 'assalto';
    a = createSoldier({ id, name: info.name || '?', cls, kit: defaultKit(cls), team: info.team ?? 10, level: info.level || 1, paint: pose?.pt || 0, remote: true, bot: !!info.bot });
    a.alive = false;
    world.add(a);
    opts.onRemote?.(a);
    return a;
  }
  function receivePose(id, pose) {
    if (id === world.localId) return;
    const a = ensureRemote(id, pose);
    const list = buffers.get(id) || [];
    list.push({ t: performance.now() / 1000, s: pose });
    while (list.length > 8) list.shift();
    buffers.set(id, list);
    lastSeen.set(id, performance.now());
    if (isHost) rawPoses.set(id, pose);
    // classe e arma (para o desenho)
    const cls = CLASS_IDS[pose.c];
    if (cls && cls !== a.cls) {
      a.cls = cls;
      const big = cls === 'blindado';
      a.w = big ? 26 : 22;
      a.standH = big ? 50 : 46;
    }
    if (pose.w && a.weapons[a.slot]?.id !== pose.w && WEAPONS[pose.w]) {
      a.weapons = [weaponState(pose.w)];
      a.slot = 0;
    }
    a.paint = pose.pt || 0;
    a.maxHp = pose.m || a.maxHp;
  }
  /** Posiciona os remotos entre duas poses (chamado a cada passo). */
  function interpolate() {
    const now = performance.now() / 1000 - DELAY;
    for (const [id, list] of buffers) {
      const a = world.byId.get(id);
      if (!a || !list.length) continue;
      let i = list.length - 1;
      while (i > 0 && list[i - 1].t > now) i--;
      const b = list[i],
        p = list[i - 1] || b,
        span = b.t - p.t,
        k = span > 0 ? Math.max(0, Math.min(1, (now - p.t) / span)) : 1;
      const s = b.s;
      const wasAlive = a.alive;
      setFlags(a, s.f);
      a.x = p.s.x + (s.x - p.s.x) * k;
      a.y = p.s.y + (s.y - p.s.y) * k;
      a.vx = s.vx;
      a.vy = s.vy;
      let da = s.a - p.s.a;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      a.aim = p.s.a + da * k;
      a.face = Math.cos(a.aim) >= 0 ? 1 : -1;
      a.hp = s.h;
      a.h = a.crouch ? 32 : a.standH;
      if (a.onGround && Math.abs(a.vx) > 20) a.anim.run += (a.vx * 1) / 120 / 16;
      if (wasAlive && !a.alive) world.fx.death(a);
    }
  }

  /* ---------- torretas do Engenheiro ---------- */
  const deploysOf = ownerIds => world.actors.filter(a => a.kind === 'deploy_turret' && a.alive && !a.remote && ownerIds(a.owner)).map(a => [a.id, a.owner, r1(a.x), r1(a.y), r3(a.aim), Math.ceil(a.hp), a.maxHp, r1(a.life)]);
  function receiveDeploys(list, ownerFilter) {
    const seen = new Set();
    for (const [id, owner, x, y, aim, hp, maxHp, life] of list) {
      seen.add(id);
      let t = world.byId.get(id);
      if (!t) {
        const o = world.byId.get(owner);
        t = world.add({
          id,
          owner,
          kind: 'deploy_turret',
          look: 'deploy_turret',
          remote: true,
          hittable: true,
          mech: true,
          fixed: true,
          alive: true,
          team: o?.team ?? 10,
          w: 28,
          h: 30,
          gunY: 20,
          x,
          y,
          vx: 0,
          vy: 0,
          aim,
          face: 1,
          hp,
          maxHp,
          life,
          status: {},
          attackers: new Map(),
          anim: { fire: 0 },
          input: blankInput(),
          weapons: []
        });
      }
      if (t.remote) Object.assign(t, { x, y, aim, hp, maxHp, life, alive: true });
    }
    for (const a of world.actors.slice()) if (a.kind === 'deploy_turret' && a.remote && ownerFilter(a.owner) && !seen.has(a.id)) world.remove(a);
  }

  /* ---------- disparos que chegam ---------- */
  function receiveShots(list) {
    for (const [owner, team, wid, x, y, angles, sid, vx, vy] of list) {
      if (world.owns(world.byId.get(owner))) continue;
      spawnShot(world, owner, team, wid, x, y, angles, { sid, remote: true, ...(vx !== null && vx !== undefined ? { vx, vy } : {}) });
    }
  }

  /* ---------- mensagens ---------- */
  function onMessage(from, m) {
    if (isHost) {
      if (m.t === 'p') {
        receivePose(from, m.s);
        if (m.f?.length) {
          receiveShots(m.f);
          outShots.push(...m.f); // repassa para os outros
        }
        receiveDeploys(m.d || [], id => id === from);
        deploysByClient.set(from, m.d || []);
      } else if (m.t === 'hurt') {
        if (m.by === world.localId) world.events.push({ type: 'hurt', victim: from, by: world.localId, amount: m.n, head: !!m.h, x: m.x, y: m.y });
        else if (net.players.has(m.by)) sendTo(m.by, { t: 'hit', v: from, n: m.n, h: m.h, x: m.x, y: m.y });
      } else if (m.t === 'died') {
        const a = world.byId.get(from);
        if (a) a.alive = false;
        match.registerKill(from, m.by, m.w, !!m.h, m.as || []);
      } else if (m.t === 'boom') {
        remoteBoom(world, m.sid, m.x, m.y, m.w, m.o, m.tm);
        sendAll(m, from);
      }
      return;
    }
    // jogador
    if (m.t === 'w') {
      for (const [id, pose] of Object.entries(m.a)) receivePose(id, pose);
      for (const id of [...buffers.keys()]) if (!(id in m.a) && performance.now() - (lastSeen.get(id) || 0) > 3000) dropRemote(id);
      if (m.f?.length) receiveShots(m.f);
      receiveDeploys(m.d || [], id => id !== world.localId);
      if (m.pk) [...m.pk].forEach((c, i) => world.pickups[i] && (world.pickups[i].active = c === '1'));
      if (m.m) match.applySnapshot(m.m);
    } else if (m.t === 'hit') world.events.push({ type: 'hurt', victim: m.v, by: world.localId, amount: m.n, head: !!m.h, x: m.x, y: m.y });
    else if (m.t === 'feed') {
      match.applySnapshot(m.m);
      opts.onFeed?.(m.item);
    } else if (m.t === 'give') opts.onGive?.(m.k);
    else if (m.t === 'boom') remoteBoom(world, m.sid, m.x, m.y, m.w, m.o, m.tm);
    else if (m.t === 'end') {
      match.applySnapshot(m.m);
      match.over = true;
      match.winner = m.winner;
      opts.onEnd?.();
    }
  }
  const deploysByClient = new Map();
  function dropRemote(id) {
    buffers.delete(id);
    rawPoses.delete(id);
    lastSeen.delete(id);
    const a = world.byId.get(id);
    if (a) world.remove(a);
    for (const t of world.actors.slice()) if (t.kind === 'deploy_turret' && t.owner === id) world.remove(t);
  }

  /* ---------- ritmo ---------- */
  function tick(dt) {
    interpolate();
    tickT += dt;
    snapT += dt;
    if (tickT < TICK) return;
    tickT = 0;
    const me = world.player();
    if (isHost) {
      const poses = {};
      for (const a of world.actors) if (a.kind === 'soldier' && !a.remote) poses[a.id] = poseOf(a);
      for (const [id, pose] of rawPoses) if (world.byId.has(id)) poses[id] = pose;
      const msg = { t: 'w', a: poses, f: outShots, d: [...deploysOf(() => true), ...[...deploysByClient.values()].flat()] };
      if (pickupsDirty) {
        msg.pk = world.pickups.map(p => (p.active ? '1' : '0')).join('');
        pickupsDirty = false;
      }
      if (snapT >= 0.5) {
        msg.m = match.snapshot();
        msg.pk = world.pickups.map(p => (p.active ? '1' : '0')).join('');
        snapT = 0;
      }
      sendAll(msg);
    } else if (me) toHost({ t: 'p', s: poseOf(me), f: outShots, d: deploysOf(id => id === world.localId) });
    outShots = [];
  }

  return {
    tick,
    onMessage,
    dropRemote,
    /** (anfitrião) um jogador saiu da sala. */
    playerLeft(pid) {
      dropRemote(pid);
      deploysByClient.delete(pid);
      match.leave(pid);
    }
  };
}
