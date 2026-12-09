/**
 * Conjurar: confere mana, recarga e se a pessoa pode (tonta, sem conjurar), e faz o efeito de cada tipo
 * de magia — projéteis, lâminas que cortam o mundo, raios, jatos segurando o botão, ondas, meteoros,
 * muralhas, teletransporte, levitação, invocações e efeitos em área ou em si.
 *
 * Os projéteis e efeitos andam em stepProjectiles/stepEffects (passo fixo). Tudo que mexe no mundo passa
 * por sim.ws (a simulação de voxels) e tudo que é visual por sim.fx.
 */
import { spellById, SCHOOLS } from '../config/spells.js';
import { VOXEL, M, SOLID, FLAM } from '../../../shared/voxel/materials.js';
import { powerOf, wandTip, hostile, centerY, distToBody, segmentHits, eyeY } from './actors.js';
import { findFree, groundBelow, boxHits } from '../../../shared/voxel/physics.js';

const UP = [0, 1, 0];
const norm = v => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const schoolColor = id => SCHOOLS.find(s => s.id === id)?.color ?? 0xffffff;

/** Ponto no chão na mira (até `range`): se a mira passar do alcance, desce até o chão lá. */
function groundTarget(sim, a, o, d, range) {
  const hit = sim.rayHit(o, d, range, a);
  if (hit.voxel || hit.actor) return hit.point;
  const p = hit.point;
  return [p[0], groundBelow(sim.world, p[0], p[2], p[1] + 40), p[2]];
}

/** Direção da mira (da varinha até o ponto mirado). */
export function aimDir(a) {
  const o = a.castOrigin || wandTip(a);
  return { o, d: norm([a.input.aim[0] - o[0], a.input.aim[1] - o[1], a.input.aim[2] - o[2]]) };
}

/** Pode conjurar agora? (motivo, se não) */
export function castBlock(a, spell) {
  if (!a.alive) return 'morto';
  if (a.st.stun > 0) return 'tonto';
  if (a.st.silence > 0) return 'silêncio';
  if ((a.cds[spell.id] || 0) > 0) return 'recarga';
  if (a.mana < (spell.kind === 'channel' ? spell.mana * 0.15 : spell.mana)) return 'mana';
  return null;
}

/** Ganho de experiência da escola (o jogo guarda; aqui só avisa). */
function xp(sim, a, spell, amount) {
  if (amount > 0) sim.onXp?.(a, spell.school, amount);
}

/**
 * Começa a conjurar a magia `id` (o ponto mirado está em a.input.aim). Canalizadas e levitação ficam
 * ativas enquanto o botão estiver segurado (updateChannel).
 */
export function cast(sim, a, id) {
  const spell = spellById(id);
  if (!spell) return false;
  const why = castBlock(a, spell);
  if (why) {
    if (why === 'mana' && a.local) sim.fx.toast?.('mana');
    return false;
  }
  const pw = powerOf(a, spell);
  const { o, d } = aimDir(a);
  a.st.invis = 0; // conjurar revela
  a.anim.cast = 0.35;
  a.stats.casts++;
  if (spell.kind === 'channel' || spell.kind === 'grab') {
    if (!a.remote) sim.onCast?.(a, id, o, a.input.aim);
    a.channel = { spell: id, t: 0, tick: 0 };
    if (spell.kind === 'grab') startGrab(sim, a, spell, pw, o, d);
    return true;
  }
  if (!a.remote) sim.onCast?.(a, id, o, a.input.aim);
  a.mana -= spell.mana;
  a.cds[id] = spell.cd * (a.body?.cd ?? 1);
  xp(sim, a, spell, 2);
  sim.fx.cast?.(a, spell);
  // de outro jogador: invocação, teletransporte e efeito em si chegam pela rede (ele é o dono)
  if (a.remote && (spell.kind === 'summon' || spell.kind === 'blink' || spell.kind === 'self')) return true;
  switch (spell.kind) {
    case 'bolt':
      spawnBolt(sim, a, spell, pw, o, d);
      break;
    case 'blade':
      spawnBlade(sim, a, spell, pw, o, d);
      break;
    case 'beam':
      beam(sim, a, spell, pw, o, d);
      break;
    case 'meteor':
      meteor(sim, a, spell, pw, o, d);
      break;
    case 'wave':
      wave(sim, a, spell, pw, o, d);
      break;
    case 'wall':
      wall(sim, a, spell, pw, o, d);
      break;
    case 'blink':
      blink(sim, a, spell, o, d);
      break;
    case 'summon':
      summon(sim, a, spell, pw);
      break;
    case 'self':
      selfSpell(sim, a, spell);
      break;
    case 'area':
      areaSpell(sim, a, spell, pw, o, d);
      break;
    case 'rune':
      rune(sim, a, spell, pw, o, d);
      break;
    case 'boulder': {
      // pedregulho: arco de catapulta
      const sp = spell.speed;
      sim.projectiles.push({ id: sim.nextFxId(), type: 'boulder', spell, owner: a.id, team: a.team, pos: [...o], vel: [d[0] * sp, d[1] * sp + 4, d[2] * sp], grav: 9, life: 6, rad: 0.45, dmg: spell.dmg * pw, power: spell.power * pw, radius: spell.radius * Math.min(1.4, pw) });
      sim.fx.burst?.('dust', [a.x, a.y + 0.2, a.z], 10, 0x8a7a5a);
      sim.fx.sound?.('arremesso', o);
      break;
    }
    case 'portal':
      portal(sim, a, spell, pw, o, d);
      break;
    case 'storm':
    case 'zone': {
      const dir = norm([d[0], 0, d[2]]);
      // a serpente nasce aos pés de quem conjura; o resto, no ponto mirado
      const sx = a.x + dir[0] * 2.5,
        sz = a.z + dir[2] * 2.5;
      const p = spell.serpent ? [sx, groundBelow(sim.world, sx, sz, a.y + 2), sz] : groundTarget(sim, a, o, d, spell.range);
      sim.effects.push({ type: spell.kind, spell, owner: a.id, team: a.team, center: p, t: spell.duration, pw, tick: 0, dir });
      sim.fx.ring?.([p[0], p[1] + 0.2, p[2]], spell.serpent ? 2 : spell.radius, spell.color);
      sim.fx.sound?.(spell.serpent ? 'bola' : spell.vortex || spell.unholy || spell.blind ? 'ilusao' : spell.kind === 'storm' ? 'gelo' : 'cura', p);
      break;
    }
  }
  return true;
}

/** Multijogador: outro jogador conjurou (ele já conferiu mana e recarga). */
export function castRemote(sim, a, id, origin, aim) {
  const spell = spellById(id);
  if (!spell || !a.alive) return;
  a.input.aim = aim;
  a.castOrigin = origin;
  const saved = [a.mana, a.cds, a.st.stun, a.st.silence];
  a.mana = 1e6;
  a.cds = {};
  a.st.stun = a.st.silence = 0;
  if (a.channel) release(sim, a);
  cast(sim, a, id);
  [a.mana, a.cds, a.st.stun, a.st.silence] = saved;
  a.mana = 1e6;
  a.castOrigin = null; // nos jatos, a varinha acompanha a posição que chega pela rede
}

/** Soltou o botão (ou acabou a mana) numa canalizada. */
export function release(sim, a) {
  const ch = a.channel;
  if (!ch) return;
  if (!a.remote) sim.onRelease?.(a);
  const spell = spellById(ch.spell);
  a.channel = null;
  a.cds[spell.id] = spell.cd * (a.body?.cd ?? 1);
  if (spell.kind === 'grab') throwGrab(sim, a, spell);
}

/* ------------------------------------------------------------------ projéteis */

function spawnBolt(sim, a, spell, pw, o, d) {
  sim.projectiles.push({
    id: sim.nextFxId(),
    type: 'bolt',
    spell,
    owner: a.id,
    team: a.team,
    pos: [...o],
    vel: [d[0] * spell.speed, d[1] * spell.speed, d[2] * spell.speed],
    grav: spell.id === 'bola' ? 3 : 0,
    life: 3,
    rad: 0.18,
    pw,
    color: spell.color
  });
}

function spawnBlade(sim, a, spell, pw, o, d) {
  const side = norm(cross(d, UP));
  const up = norm(cross(side, d));
  const w = spell.width / 2;
  const halves = spell.cross
    ? [norm([side[0] + up[0], side[1] + up[1], side[2] + up[2]]), norm([side[0] - up[0], side[1] - up[1], side[2] - up[2]])]
    : spell.vertical
      ? [up]
      : [side];
  for (const h of halves) {
    const start = [...o];
    if (spell.vertical) start[1] += w - 1.25; // a guilhotina corta do chão para cima
    sim.projectiles.push({
      id: sim.nextFxId(),
      type: 'blade',
      spell,
      owner: a.id,
      team: a.team,
      pos: start,
      vel: [d[0] * spell.speed, d[1] * spell.speed, d[2] * spell.speed],
      half: [h[0] * w, h[1] * w, h[2] * w],
      life: spell.range / spell.speed,
      budget: spell.budget * pw,
      power: spell.power * pw,
      pw,
      hit: new Set(),
      color: spell.color
    });
  }
}

/** Raio: acerta na hora o que estiver na mira e pula para inimigos perto. */
function beam(sim, a, spell, pw, o, d) {
  const hit = sim.rayHit(o, d, spell.range, a);
  const pts = [o, hit.point];
  let target = hit.actor;
  const done = new Set([a.id]);
  let dmg = spell.dmg * pw;
  if (hit.voxel && FLAM[hit.voxel.mat] && sim.rng() < spell.fire) sim.ws.fire.ignite(hit.voxel.x, hit.voxel.y, hit.voxel.z, true);
  for (let jump = 0; target && jump <= spell.chain; jump++) {
    done.add(target.id);
    if (spell.doom && hostile(a, target) && !target.def?.boss && !target.def?.siege && target.kind !== 'wizard') {
      // a maldição do fim: quem não é chefe (nem bruxo) cai na hora
      sim.fx.burst?.('magic', [target.x, centerY(target), target.z], 40, spell.color);
      sim.kill(target, { from: a, spell: spell.id });
    } else {
      const dealt = sim.damage(target, dmg, { from: a, type: spell.doom || spell.drain ? 'magic' : 'shock', spell: spell.id, dir: [d[0], d[2]] });
      if (spell.drain && dealt > 0) {
        a.hp = Math.min(a.maxHp, a.hp + dealt * spell.drain);
        sim.fx.burst?.('heal', [a.x, a.y + 1, a.z], 8, spell.color);
      }
    }
    if (spell.stun) target.st.stun = Math.max(target.st.stun, spell.stun);
    if (spell.pull) {
      // a corrente negra: arrasta até os pés de quem conjurou (chefe e gigante só tropeçam)
      const from = [target.x, centerY(target), target.z];
      if (target.alive && hostile(a, target) && !target.def?.boss && !target.def?.big && !target.def?.siege) {
        const fx = -Math.sin(a.yaw),
          fz = -Math.cos(a.yaw);
        sim.place(target, a.x + fx * 1.6, a.y + 0.2, a.z + fz * 1.6);
        target.vx = target.vy = target.vz = 0;
      } else target.st.stun = Math.min(target.st.stun, 0.6);
      pts.push(from, [target.x, centerY(target), target.z]);
      sim.fx.burst?.('dust', [target.x, target.y + 0.2, target.z], 14, spell.color);
      break;
    }
    // próximo: o inimigo mais perto deste
    let next = null,
      best = 9;
    for (const b of sim.actors) {
      if (!b.alive || done.has(b.id) || !hostile(a, b)) continue;
      const dd = Math.hypot(b.x - target.x, b.y - target.y, b.z - target.z);
      if (dd < best) (best = dd), (next = b);
    }
    if (next) pts.push([next.x, centerY(next), next.z]);
    target = next;
    dmg *= spell.falloff ?? 0.7;
  }
  sim.fx.arc?.(pts, spell.color);
  sim.fx.sound?.(spell.doom || spell.drain || spell.pull ? 'ilusao' : 'raio', hit.point);
}

/** O meteoro: cai do céu no ponto mirado depois de um tempo. */
function meteor(sim, a, spell, pw, o, d) {
  const p = groundTarget(sim, a, o, d, spell.range);
  const n = spell.count || 1;
  for (let i = 0; i < n; i++) {
    let q = p;
    if (i > 0) {
      // chuva: espalhadas em volta do alvo, cada uma no chão de onde cai
      const ang = sim.rng() * Math.PI * 2,
        r = (0.35 + sim.rng() * 0.65) * spell.spread;
      const x = p[0] + Math.cos(ang) * r,
        z = p[2] + Math.sin(ang) * r;
      q = [x, groundBelow(sim.world, x, z, p[1] + 12), z];
    }
    const t = spell.delay + i * 0.28;
    const from = spell.lightning ? [q[0], q[1] + 60, q[2]] : [q[0] - 30, q[1] + 70, q[2] - 18];
    sim.effects.push({ type: 'meteor', spell, owner: a.id, team: a.team, target: q, t, t0: t, pw, from, scale: n > 1 ? 0.55 : 1, bolt: !!spell.lightning });
    sim.fx.mark?.(q, spell.radius * pw, spell.color, t);
  }
}

/** Portal: o primeiro clique abre a entrada; o segundo, a saída. Um par por bruxo. */
function portal(sim, a, spell, pw, o, d) {
  const p = groundTarget(sim, a, o, d, spell.range);
  const open = sim.effects.find(e => e.type === 'portal' && e.owner === a.id && !e.b);
  if (open) {
    open.b = [p[0], p[1], p[2]];
    open.t = spell.life * Math.min(1.5, pw);
    a.cds[spell.id] = 8;
  } else {
    for (const e of sim.effects) if (e.type === 'portal' && e.owner === a.id) e.t = 0;
    sim.effects.push({ type: 'portal', spell, owner: a.id, team: a.team, a: [p[0], p[1], p[2]], b: null, t: 30, pw, cool: new Map() });
    a.mana += spell.mana * 0.5; // a entrada custa metade; a saída, a outra metade
  }
  sim.fx.burst?.('magic', p, 40, spell.color);
  sim.fx.sound?.('passo', p);
}
function stepPortal(sim, e, dt) {
  e.t -= dt;
  for (const [id, c] of e.cool) if (c - dt <= 0) e.cool.delete(id);
  else e.cool.set(id, c - dt);
  const owner = sim.actorById(e.owner);
  for (const p of [e.a, e.b]) if (p && sim.rng() < dt * 14) sim.fx.burst?.('magic', [p[0] + (sim.rng() - 0.5) * 1.6, p[1] + sim.rng() * 2.2, p[2] + (sim.rng() - 0.5) * 1.6], 1, e.spell.color);
  if (!e.b) return e.t <= 0;
  for (const b of sim.actors) {
    if (!b.alive || b.remote || e.cool.has(b.id) || (owner && hostile(owner, b)) || b.def?.big || b.def?.siege) continue;
    for (const [from, to] of [
      [e.a, e.b],
      [e.b, e.a]
    ]) {
      if (Math.hypot(b.x - from[0], b.z - from[2]) > 1.1 || Math.abs(b.y - from[1]) > 1.6) continue;
      sim.fx.burst?.('magic', [b.x, b.y + 1, b.z], 30, e.spell.color);
      sim.place(b, to[0], to[1] + 0.3, to[2]);
      sim.fx.burst?.('magic', [b.x, b.y + 1, b.z], 30, e.spell.color);
      sim.fx.sound?.('passo', to);
      e.cool.set(b.id, 1.6);
      break;
    }
  }
  return e.t <= 0;
}

/** Runa explosiva: fica no chão até um inimigo chegar perto (ou o tempo acabar). Três por bruxo. */
function rune(sim, a, spell, pw, o, d) {
  const p = groundTarget(sim, a, o, d, spell.range);
  const mine = sim.effects.filter(e => e.type === 'rune' && e.owner === a.id);
  if (mine.length >= 3) mine[0].t = 0; // a mais velha explode
  sim.effects.push({ type: 'rune', spell, owner: a.id, team: a.team, center: [p[0], p[1] + 0.05, p[2]], t: spell.life, pw, arm: 0.8 });
  sim.fx.burst?.('magic', p, 20, spell.color);
}

/** Ondas (torrente, maremoto): correm pelo chão na direção da mira. */
function wave(sim, a, spell, pw, o, d) {
  const dir = norm([d[0], 0, d[2]]);
  const start = [a.x + dir[0] * 1.5, a.y, a.z + dir[2] * 1.5];
  sim.effects.push({ type: 'wave', spell, owner: a.id, team: a.team, pos: start, dir, traveled: 0, pw, hit: new Set(), height: spell.height ?? 2.2, tick: 0 });
}

/** Muralha de pedra conjurada no ponto mirado, de frente para quem conjurou. */
function wall(sim, a, spell, pw, o, d) {
  if (spell.cage) return cage(sim, a, spell, pw, o, d);
  const p = groundTarget(sim, a, o, d, spell.range);
  const side = norm(cross([d[0], 0, d[2]], UP));
  const w = spell.width * Math.min(1.4, pw),
    h = spell.height * Math.min(1.4, pw);
  const list = [];
  const g0 = groundBelow(sim.world, p[0], p[2], p[1] + 1.5);
  for (let s = -w / 2; s <= w / 2; s += VOXEL * 0.5) {
    const cx = p[0] + side[0] * s,
      cz = p[2] + side[2] * s;
    const g = groundBelow(sim.world, cx, cz, g0 + 2);
    for (let t = 0; t < 2; t++) {
      const x = Math.floor((cx + d[0] * t * VOXEL) / VOXEL),
        z = Math.floor((cz + d[2] * t * VOXEL) / VOXEL);
      for (let y = Math.floor(g / VOXEL) - 1; y < Math.floor((g + h) / VOXEL); y++) list.push([x, y, z]);
    }
  }
  const n = sim.ws.raise(list, M.conjured);
  sim.effects.push({ type: 'conjured', voxels: list, t: 45, mat: M.conjured });
  sim.fx.burst?.('dust', p, 30, spell.color);
  sim.fx.sound?.('pedra', p);
  // quem ficou dentro é empurrado para cima pela física
  return n;
}

/**
 * Gaiola de ossos: costelas de osso conjurado em volta do alvo (ou do ponto mirado), com aro e travessas
 * em cima. Os vãos são mais estreitos que um corpo; ela se desfaz sozinha em `life` segundos.
 */
function cage(sim, a, spell, pw, o, d) {
  const hit = sim.rayHit(o, d, spell.range, a);
  const t = hit.actor && hit.actor.alive && hostile(a, hit.actor) && !hit.actor.def?.big ? hit.actor : null;
  const c = t ? [t.x, t.y, t.z] : groundTarget(sim, a, o, d, spell.range);
  const R = spell.radius,
    H = spell.height;
  const w = Math.max(1, Math.round(0.2 / VOXEL)); // costela de 20 cm
  const list = [];
  const column = (x, z, y0, y1) => {
    const vx = Math.floor(x / VOXEL),
      vz = Math.floor(z / VOXEL);
    for (let dx = 0; dx < w; dx++) for (let dz = 0; dz < w; dz++) for (let y = Math.floor(y0 / VOXEL); y < Math.floor(y1 / VOXEL); y++) list.push([vx + dx, y, vz + dz]);
  };
  const g0 = groundBelow(sim.world, c[0], c[2], c[1] + 1.5);
  const ribs = Math.max(12, Math.round((Math.PI * 2 * R) / 0.62));
  for (let i = 0; i < ribs; i++) {
    const ang = (i / ribs) * Math.PI * 2;
    const x = c[0] + Math.cos(ang) * R,
      z = c[2] + Math.sin(ang) * R;
    column(x, z, groundBelow(sim.world, x, z, g0 + 2) - VOXEL, g0 + H);
  }
  // o aro e as travessas do teto
  const top = g0 + H - 0.2;
  for (let s = 0; s < Math.PI * 2; s += 0.08) column(c[0] + Math.cos(s) * R, c[2] + Math.sin(s) * R, top, top + 0.2);
  for (let k = -R; k <= R; k += VOXEL) {
    column(c[0] + k, c[2], top, top + 0.2);
    column(c[0], c[2] + k, top, top + 0.2);
  }
  sim.ws.raise(list, M.bone);
  sim.effects.push({ type: 'conjured', voxels: list, t: spell.life * Math.min(1.3, pw), mat: M.bone });
  if (t) {
    t.vx = t.vz = 0;
    sim.place(t, c[0], t.y, c[2]);
  }
  sim.fx.burst?.('dust', [c[0], g0 + 0.3, c[2]], 30, spell.color, R);
  sim.fx.sound?.('pedra', c);
}

function blink(sim, a, spell, o, d) {
  if (spell.smoke) return smokeFlight(sim, a, spell, o, d);
  const hit = sim.rayHit(o, d, spell.range, a);
  if (spell.swap) {
    const b = hit.actor;
    if (!b || !b.alive || b.def?.big) return sim.fx.burst?.('magic', hit.point, 10, spell.color);
    const [ax, ay, az] = [a.x, a.y, a.z];
    sim.fx.burst?.('magic', [a.x, a.y + 1, a.z], 40, spell.color);
    sim.fx.burst?.('magic', [b.x, b.y + 1, b.z], 40, spell.color);
    sim.place(a, b.x, b.y + 0.1, b.z);
    sim.place(b, ax, ay + 0.1, az);
    a.vy = b.vy = 0;
    sim.fx.sound?.('passo', [a.x, a.y, a.z]);
    return;
  }
  let p = hit.point;
  if (hit.voxel || hit.actor) p = [p[0] - d[0] * 0.8, p[1] - d[1] * 0.8, p[2] - d[2] * 0.8];
  const y = findFree(sim.world, p[0], Math.max(p[1] - 1, 0), p[2], a.r, a.h);
  sim.fx.burst?.('magic', [a.x, a.y + 1, a.z], 40, spell.color);
  a.x = p[0];
  a.z = p[2];
  a.y = y;
  a.vy = 0;
  sim.fx.burst?.('magic', [a.x, a.y + 1, a.z], 40, spell.color);
  sim.fx.sound?.('passo', [a.x, a.y, a.z]);
}

/** Voo de fumaça negra: atravessa quem estiver no caminho (dano e cegueira) e para antes da parede. */
function smokeFlight(sim, a, spell, o, d) {
  const pw = powerOf(a, spell);
  const range = spell.range * Math.min(1.3, pw);
  const vox = sim.world.raycast(o[0], o[1], o[2], d[0], d[1], d[2], range);
  const len = vox ? Math.max(0, vox.dist - 0.8) : range;
  const from = [a.x, a.y, a.z];
  const p = [o[0] + d[0] * len, o[1] + d[1] * len, o[2] + d[2] * len];
  const y = findFree(sim.world, p[0], Math.max(p[1] - 1, 0), p[2], a.r, a.h);
  const to = [p[0], y, p[2]];
  // quem fica no caminho
  const sx = to[0] - from[0],
    sz = to[2] - from[2];
  const l2 = sx * sx + sz * sz || 1e-6;
  for (const b of sim.actors) {
    if (!b.alive || b === a || !hostile(a, b)) continue;
    const k = Math.max(0, Math.min(1, ((b.x - from[0]) * sx + (b.z - from[2]) * sz) / l2));
    const px = from[0] + sx * k,
      pz = from[2] + sz * k,
      py = from[1] + (to[1] - from[1]) * k;
    if (Math.hypot(b.x - px, b.z - pz) > 1.6 || Math.abs(b.y - py) > 2.5) continue;
    sim.damage(b, spell.dmg * pw, { from: a, type: 'magic', spell: spell.id });
    if (b.alive) {
      b.st.blind = Math.max(b.st.blind, spell.blind * (b.def?.boss ? 0.5 : 1));
      if (b.brain && !b.def?.boss) b.brain.target = null;
    }
  }
  const n = Math.ceil(Math.hypot(sx, sz) / 0.6);
  for (let i = 0; i <= n; i++) {
    const k = i / Math.max(1, n);
    sim.fx.burst?.('smoke', [from[0] + sx * k, from[1] + 1 + (to[1] - from[1]) * k, from[2] + sz * k], 3, spell.color, 1.4);
  }
  a.x = to[0];
  a.y = to[1];
  a.z = to[2];
  a.vx = a.vy = a.vz = 0;
  sim.fx.burst?.('magic', [a.x, a.y + 1, a.z], 30, spell.color);
  sim.fx.sound?.('passo', [a.x, a.y, a.z]);
}

function summon(sim, a, spell, pw) {
  const fwd = [-Math.sin(a.yaw), 0, -Math.cos(a.yaw)];
  if (spell.summon === 'espadas') {
    sim.effects.push({ type: 'swords', owner: a.id, team: a.team, t: spell.life, pw, blades: [0, 1, 2].map(i => ({ a: (i / 3) * Math.PI * 2, x: a.x, y: a.y + 1.5, z: a.z, target: null, cd: 0 })) });
    return;
  }
  const count = spell.count || (spell.summon === 'sosia' ? 2 : 1);
  for (let i = 0; i < count; i++) {
    const off = count > 1 ? (i - (count - 1) / 2) * (count > 2 ? 1.8 : 4) : 0;
    const x = a.x + fwd[0] * 2.2 + fwd[2] * off,
      z = a.z + fwd[2] * 2.2 - fwd[0] * off;
    const c = sim.spawnCreature(spell.summon, x, a.y + 0.5, z, { team: a.team, owner: a.id, life: spell.life * (spell.summon === 'sosia' ? 1 : Math.min(1.5, pw)), hpScale: pw, levels: a.levels });
    if (c && spell.summon === 'sosia') {
      c.mimic = a.id;
      c.robe = a.robe;
      c.name = a.name;
    }
    if (c && spell.summon === 'sombra') {
      // a sombra tem a forma de quem a soltou, toda em negro
      c.robe = 7;
      c.outfit = a.outfit;
    }
    sim.fx.burst?.('magic', [x, a.y + 1, z], 50, spell.color);
  }
}

function selfSpell(sim, a, spell) {
  const st = a.st;
  if (spell.id === 'sangue') {
    // paga em sangue: vida por mana (com pouca vida, não sai nada)
    if (a.hp <= spell.cost + 5) {
      a.cds[spell.id] = 0.5;
      if (a.local) sim.fx.toast?.('vida');
      return;
    }
    a.hp -= spell.cost;
    a.mana = Math.min(a.maxMana, a.mana + spell.gain * Math.min(1.4, powerOf(a, spell)));
    sim.fx.burst?.('blood', [a.x, a.y + 1.1, a.z], 24, 0xb02020);
    sim.fx.burst?.('magic', [a.x, a.y + 1, a.z], 30, spell.color);
    sim.fx.sound?.('aura', [a.x, a.y, a.z]);
    return;
  }
  if (spell.id === 'sacrificio') {
    // a invocação mais perto vira cinza; a vida dela passa para quem conjurou
    let best = null,
      bd = spell.range;
    for (const b of sim.actors) {
      if (!b.alive || b.owner !== a.id || b.kind === 'wizard' || b.def?.decoy) continue;
      const dd = Math.hypot(b.x - a.x, b.z - a.z);
      if (dd < bd) (bd = dd), (best = b);
    }
    if (!best) {
      a.mana += spell.mana;
      a.cds[spell.id] = 0.5;
      if (a.local) sim.fx.toast?.('sacrificio');
      return;
    }
    const pw = powerOf(a, spell);
    a.hp = Math.min(a.maxHp, a.hp + Math.min(best.hp, a.maxHp * 0.6) * Math.min(1.3, pw) + 20);
    a.mana = Math.min(a.maxMana, a.mana + 40);
    a.st.burn = a.st.bleed = 0;
    sim.fx.arc?.([[best.x, centerY(best), best.z], [a.x, a.y + 1.2, a.z]], spell.color);
    sim.fx.burst?.('dust', [best.x, best.y + 1, best.z], 40, 0x5a5458, 1.5);
    best.life = 0; // some no próximo passo, desfeito em cinza
    sim.fx.burst?.('heal', [a.x, a.y + 1, a.z], 30, spell.color);
    sim.fx.sound?.('aura', [a.x, a.y, a.z]);
    return;
  }
  if (spell.id === 'filacterio') {
    // um pedaço da alma numa pedra aos pés: quem cair levanta ali
    for (const e of sim.effects) if (e.type === 'phyl' && e.owner === a.id) e.t = 0;
    st.phyl = spell.duration;
    a.phyl = [a.x, a.y, a.z];
    sim.effects.push({ type: 'phyl', spell, owner: a.id, team: a.team, center: [a.x, a.y, a.z], t: spell.duration });
  }
  if (spell.id === 'barreira') st.barrier = spell.duration;
  else if (spell.id === 'egide') {
    st.ward = spell.duration;
    st.burn = 0;
  } else if (spell.id === 'invisivel') st.invis = spell.duration;
  else if (spell.id === 'renascer') st.revive = spell.duration;
  else if (spell.id === 'pele_pedra') st.stone = spell.duration;
  else if (spell.id === 'reflexo') st.reflect = spell.duration;
  else if (spell.id === 'pacto') st.undying = spell.duration;
  sim.fx.burst?.('magic', [a.x, a.y + 1, a.z], 40, spell.color);
  sim.fx.sound?.('aura', [a.x, a.y, a.z]);
}

function areaSpell(sim, a, spell, pw, o, d) {
  if (spell.id === 'empurrao') {
    // cone à frente: arremessa gente e pedaços; derruba o que é fraco no ponto mirado
    const range = spell.range * Math.min(1.5, pw);
    for (const b of sim.actors) {
      if (b === a || !b.alive) continue;
      const dx = b.x - a.x,
        dy = centerY(b) - eyeY(a),
        dz = b.z - a.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > range || dist < 0.01) continue;
      const dot = (dx * d[0] + dy * d[1] + dz * d[2]) / dist;
      if (dot < spell.cone) continue;
      const f = spell.push * pw * (1 - (dist / range) * 0.5);
      sim.push(b, d[0] * f, Math.max(4, d[1] * f + 5), d[2] * f);
      if (hostile(a, b)) sim.damage(b, spell.dmg * pw, { from: a, type: 'blunt', spell: spell.id, dir: [d[0], d[2]] });
    }
    for (const body of sim.ws.debris.bodies) {
      const dx = body.pos[0] - a.x,
        dy = body.pos[1] - eyeY(a),
        dz = body.pos[2] - a.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > range * 1.5) continue;
      const k = (spell.push * pw * 1.4) / Math.max(1, Math.sqrt(body.count) * 0.4);
      body.vel[0] += d[0] * k;
      body.vel[1] += Math.max(2, d[1] * k + 3);
      body.vel[2] += d[2] * k;
      body.still = 0;
    }
    const hit = sim.rayHit(o, d, range, a);
    if (hit.voxel) sim.ws.blast(hit.point[0], hit.point[1], hit.point[2], 1.3 * pw, spell.power * pw, { cause: 'force', kick: [d[0] * 8, 5, d[2] * 8, 1, 0, 1] });
    sim.fx.cone?.(o, d, range, spell.color);
    sim.fx.sound?.('empurrao', o);
    return;
  }
  if (spell.id === 'terremoto') {
    const p = groundTarget(sim, a, o, d, spell.range);
    sim.effects.push({ type: 'quake', spell, owner: a.id, team: a.team, center: p, t: 1.6, pw, tick: 0, hit: new Set() });
    sim.fx.shake?.(0.8, p);
    sim.fx.sound?.('terremoto', p);
    return;
  }
  if (spell.id === 'anel_fogo') {
    const R = spell.radius * Math.min(1.3, pw);
    for (const b of sim.actors) {
      if (!b.alive || b === a || !hostile(a, b)) continue;
      const dx = b.x - a.x,
        dz = b.z - a.z,
        dist = Math.hypot(dx, dz);
      if (dist > R || Math.abs(b.y - a.y) > 3) continue;
      sim.push(b, (dx / (dist || 1)) * spell.push * pw, 5, (dz / (dist || 1)) * spell.push * pw);
      sim.damage(b, spell.dmg * pw, { from: a, type: 'fire', spell: spell.id, dir: [dx / (dist || 1), dz / (dist || 1)] });
      if (b.st.wet <= 0 && b.st.ward <= 0) b.st.burn = Math.max(b.st.burn, 4);
    }
    // o chão pega fogo num anel
    for (let k = 0; k < 28; k++) {
      const ang = (k / 28) * Math.PI * 2,
        x = a.x + Math.cos(ang) * R * 0.8,
        z = a.z + Math.sin(ang) * R * 0.8;
      const y = groundBelow(sim.world, x, z, a.y + 2);
      sim.ws.fire.igniteArea(Math.floor(x / VOXEL), Math.floor(y / VOXEL) - 1, Math.floor(z / VOXEL), 1.2 / VOXEL);
      sim.fx.burst?.('fire', [x, y + 0.3, z], 3, spell.color, 1.5);
    }
    sim.fx.ring?.([a.x, a.y + 0.3, a.z], R, spell.color);
    sim.fx.sound?.('bola', [a.x, a.y, a.z]);
    return;
  }
  if ((spell.root || spell.silence) && !spell.pit) {
    const p = groundTarget(sim, a, o, d, spell.range);
    const R = spell.radius * Math.min(1.3, pw);
    for (const b of sim.actors) {
      if (!b.alive || !hostile(a, b) || b.def?.siege || Math.hypot(b.x - p[0], b.z - p[2]) > R || Math.abs(b.y - p[1]) > 3) continue;
      if (spell.root) {
        b.st.root = Math.max(b.st.root, spell.root * Math.min(1.4, pw) * (b.def?.boss ? 0.4 : 1));
        sim.damage(b, spell.dmg * pw, { from: a, type: 'cut', spell: spell.id });
      } else {
        b.st.silence = Math.max(b.st.silence, spell.silence * Math.min(1.4, pw));
        if (b.kind !== 'wizard' && !b.def?.mage && !b.def?.boss) b.st.disarm = Math.max(b.st.disarm, 2);
      }
    }
    for (let k = 0; k < (spell.root ? 30 : 20); k++) {
      const ang = sim.rng() * Math.PI * 2,
        rr = Math.sqrt(sim.rng()) * R;
      sim.fx.burst?.(spell.root ? 'dust' : 'magic', [p[0] + Math.cos(ang) * rr, p[1] + 0.2, p[2] + Math.sin(ang) * rr], 2, spell.color, 0.6);
    }
    sim.fx.ring?.([p[0], p[1] + 0.2, p[2]], R, spell.color);
    sim.fx.sound?.(spell.root ? 'terremoto' : 'ilusao', p);
    return;
  }
  if (spell.cleanse) {
    for (const b of sim.actors) {
      if (!b.alive || hostile(a, b) || Math.hypot(b.x - a.x, b.z - a.z) > spell.radius) continue;
      for (const k of ['burn', 'slow', 'stun', 'fear', 'root', 'blind', 'silence', 'disarm', 'frenzy']) b.st[k] = 0;
      b.hp = Math.min(b.maxHp, b.hp + spell.heal * pw);
    }
    sim.fx.ring?.([a.x, a.y + 0.2, a.z], spell.radius, spell.color);
    sim.fx.burst?.('heal', [a.x, a.y + 1, a.z], 30, spell.color);
    sim.fx.sound?.('cura', [a.x, a.y, a.z]);
    return;
  }
  if (spell.pit) {
    // abismo: uma cratera funda logo abaixo do ponto mirado
    const p = groundTarget(sim, a, o, d, spell.range);
    const r = spell.radius * Math.min(1.4, pw);
    let removed = 0;
    for (const dy of [-0.3, -1.6, -2.9]) removed += sim.ws.blast(p[0], p[1] + dy, p[2], r * (1 - Math.abs(dy) * 0.08), spell.power * pw, { cause: 'force', kick: [0, -2, 0, 0.5, 0, 0.5] }).length;
    if (a.stats) a.stats.destroyed += removed;
    for (const b of sim.actors) {
      if (!b.alive || Math.hypot(b.x - p[0], b.z - p[2]) > r + 0.5) continue;
      b.onGround = false;
      b.vy = Math.min(b.vy, -3);
      if (!hostile(a, b)) continue;
      sim.damage(b, spell.dmg * pw, { from: a, type: 'blunt', spell: spell.id });
      // a cova aberta: a terra se fecha sobre quem caiu
      if (spell.root && b.alive && !b.def?.siege) b.st.root = Math.max(b.st.root, spell.root * Math.min(1.4, pw) * (b.def?.boss ? 0.4 : 1));
    }
    sim.fx.burst?.('dust', p, 40, 0x8a6a4a, 2.5);
    sim.fx.shake?.(0.5, p);
    sim.fx.sound?.('terremoto', p);
    xp(sim, a, spell, Math.min(12, removed * 0.03));
    return;
  }
  if (spell.id === 'cura_aliada') {
    for (const b of sim.actors) if (b.alive && !hostile(a, b) && Math.hypot(b.x - a.x, b.z - a.z) < spell.radius) b.hp = Math.min(b.maxHp, b.hp + spell.heal * pw);
    sim.fx.ring?.([a.x, a.y + 0.2, a.z], spell.radius, spell.color);
    sim.fx.sound?.('cura', [a.x, a.y, a.z]);
    return;
  }
  if (spell.drain) {
    // colheita de almas: um pedaço da vida de cada inimigo em volta, e o que tirou cura quem conjurou
    const R = spell.radius * Math.min(1.3, pw);
    let total = 0;
    for (const b of sim.actors) {
      if (!b.alive || b === a || !hostile(a, b) || b.def?.siege || Math.hypot(b.x - a.x, b.z - a.z) > R || Math.abs(b.y - a.y) > 4) continue;
      total += sim.damage(b, spell.dmg * pw, { from: a, type: 'magic', spell: spell.id });
      sim.fx.arc?.([[b.x, centerY(b), b.z], [a.x, a.y + 1.2, a.z]], spell.color);
    }
    a.hp = Math.min(a.maxHp, a.hp + total * spell.drain);
    sim.fx.ring?.([a.x, a.y + 0.2, a.z], R, spell.color);
    sim.fx.burst?.('heal', [a.x, a.y + 1, a.z], 20 + Math.min(40, total * 0.2), spell.color);
    sim.fx.sound?.('ilusao', [a.x, a.y, a.z]);
    return;
  }
  if (spell.sleep) {
    // sono da morte: dorme (como tonto) até o tempo acabar ou até levar dano
    const p = groundTarget(sim, a, o, d, spell.range);
    const R = spell.radius * Math.min(1.3, pw);
    for (const b of sim.actors) {
      if (!b.alive || !hostile(a, b) || b.def?.siege || Math.hypot(b.x - p[0], b.z - p[2]) > R || Math.abs(b.y - p[1]) > 3) continue;
      const t = spell.sleep * Math.min(1.4, pw) * (b.def?.boss ? 0.33 : 1);
      b.st.sleep = Math.max(b.st.sleep || 0, t);
      b.st.stun = Math.max(b.st.stun, t);
      if (b.channel) release(sim, b);
      if (b.brain) b.brain.target = null;
      sim.fx.text?.(b, 'dormindo');
    }
    for (let k = 0; k < 24; k++) {
      const ang = sim.rng() * Math.PI * 2,
        rr = Math.sqrt(sim.rng()) * R;
      sim.fx.burst?.('magic', [p[0] + Math.cos(ang) * rr, p[1] + 0.6 + sim.rng() * 1.5, p[2] + Math.sin(ang) * rr], 2, spell.color, 0.6);
    }
    sim.fx.ring?.([p[0], p[1] + 0.2, p[2]], R, spell.color);
    sim.fx.sound?.('ilusao', p);
    return;
  }
  if (spell.dread) {
    // sol negro: em volta de quem conjura, todo inimigo foge (chefe não) e fica fraco
    const R = spell.radius * Math.min(1.3, pw);
    for (const b of sim.actors) {
      if (!b.alive || b === a || !hostile(a, b) || Math.hypot(b.x - a.x, b.z - a.z) > R) continue;
      b.st.dread = Math.max(b.st.dread || 0, spell.dread * Math.min(1.4, pw));
      if (b.def?.boss || b.def?.siege) continue;
      b.st.fear = Math.max(b.st.fear, spell.fear * Math.min(1.4, pw));
      b.fearFrom = [a.x, a.z];
    }
    sim.fx.burst?.('magic', [a.x, a.y + 9, a.z], 90, spell.color, 4);
    sim.fx.ring?.([a.x, a.y + 0.3, a.z], R, spell.color);
    sim.fx.shake?.(0.4, [a.x, a.y, a.z]);
    sim.fx.sound?.('ilusao', [a.x, a.y, a.z]);
    return;
  }
  if (spell.id === 'medo' || spell.id === 'furia') {
    const center = spell.id === 'furia' ? groundTarget(sim, a, o, d, spell.range) : [a.x, a.y, a.z];
    for (const b of sim.actors) {
      if (!b.alive || b === a || !hostile(a, b) || b.boss) continue;
      if (Math.hypot(b.x - center[0], b.y - center[1], b.z - center[2]) > spell.radius * Math.min(1.4, pw)) continue;
      if (spell.id === 'medo') {
        b.st.fear = spell.fear * pw;
        b.fearFrom = [a.x, a.z];
      } else if (b.kind !== 'wizard' || b.bot) b.st.frenzy = spell.frenzy * pw;
    }
    sim.fx.ring?.(center, spell.radius, spell.color);
    sim.fx.sound?.('ilusao', center);
  }
}

/* ------------------------------------------------------------------ canalizadas */

export function updateChannel(sim, a, dt) {
  const ch = a.channel;
  if (!ch) return;
  const spell = spellById(ch.spell);
  if (!a.alive || a.st.stun > 0 || a.st.silence > 0) return release(sim, a);
  ch.t += dt;
  const cost = spell.mana * dt;
  if (spell.kind === 'grab') {
    holdGrab(sim, a, spell, dt);
    a.mana -= cost * (a.grab ? 1 : 0.3);
    if (a.mana <= 0) release(sim, a);
    return;
  }
  if (a.mana < cost) return release(sim, a);
  a.mana -= cost;
  const pw = powerOf(a, spell);
  ch.tick -= dt;
  if (spell.id === 'curar') {
    a.hp = Math.min(a.maxHp, a.hp + spell.heal * pw * dt);
    a.st.burn = 0;
    if (ch.tick <= 0) {
      ch.tick = 0.1;
      sim.fx.burst?.('heal', [a.x, a.y + 1, a.z], 3, spell.color);
      xp(sim, a, spell, 0.4);
    }
    return;
  }
  if (spell.rebuild) {
    if (ch.tick <= 0) {
      ch.tick = 0.1;
      const { o, d } = aimDir(a);
      const hit = sim.rayHit(o, d, spell.range, a);
      const p = hit.voxel ? hit.point : groundTarget(sim, a, o, d, spell.range);
      const done = sim.ws.restore(p[0], p[1], p[2], spell.radius * Math.min(1.5, pw), Math.round(spell.rate * pw * 0.1));
      if (done.length) {
        sim.fx.rebuild?.(a, done, spell.color);
        xp(sim, a, spell, Math.min(4, done.length * 0.08));
      } else sim.fx.burst?.('heal', p, 2, spell.color);
    }
    return;
  }
  if (spell.id === 'escudo') {
    if (ch.tick <= 0) {
      ch.tick = 0.5;
      xp(sim, a, spell, 0.2);
    }
    return;
  }
  // jatos (água, fogo): gotas rápidas
  if (ch.tick <= 0) {
    ch.tick = 0.045;
    const { o, d } = aimDir(a);
    const spread = 0.06;
    const dd = norm([d[0] + (sim.rng() - 0.5) * spread, d[1] + (sim.rng() - 0.5) * spread, d[2] + (sim.rng() - 0.5) * spread]);
    const speed = spell.id === 'jato' ? 24 : 18;
    sim.projectiles.push({
      id: sim.nextFxId(),
      type: spell.id === 'jato' ? 'water' : 'flame',
      spell,
      owner: a.id,
      team: a.team,
      pos: [...o],
      vel: [dd[0] * speed, dd[1] * speed, dd[2] * speed],
      grav: spell.id === 'jato' ? 6 : -1.5,
      life: spell.range / speed,
      rad: 0.35,
      pw,
      color: spell.color
    });
    if (sim.rng() < 0.25) xp(sim, a, spell, 0.3);
  }
}

/* ------------------------------------------------------------------ levitação */

function startGrab(sim, a, spell, pw, o, d) {
  const hit = sim.rayHit(o, d, spell.range, a, true);
  a.grab = null;
  if (hit.actor && !hit.actor.boss && !(hit.actor.def?.big && pw < 1.3)) a.grab = { actor: hit.actor.id };
  else if (hit.body) a.grab = { body: hit.body.id };
  else if (hit.voxel) {
    const body = sim.ws.rip(hit.point[0], hit.point[1], hit.point[2], 0.9 + 0.5 * pw, spell.power * pw);
    if (body) a.grab = { body: body.id };
  }
  if (a.grab) {
    a.mana -= spell.mana * 0.5;
    sim.fx.sound?.('levitar', hit.point);
    xp(sim, a, spell, 2);
  }
}
function holdPoint(a, dist) {
  const { o, d } = aimDir(a);
  return [o[0] + d[0] * dist, o[1] + d[1] * dist + 0.5, o[2] + d[2] * dist];
}
function holdGrab(sim, a, spell, dt) {
  if (!a.grab) return;
  if (a.grab.actor != null) {
    const b = sim.actorById(a.grab.actor);
    if (!b || !b.alive) return void (a.grab = null);
    const p = holdPoint(a, 4.5);
    b.vx = (p[0] - b.x) * 6;
    b.vy = (p[1] - 1 - b.y) * 6;
    b.vz = (p[2] - b.z) * 6;
    b.held = 0.2;
    b.st.stun = Math.max(b.st.stun, 0.2);
  } else if (a.grab.body != null) {
    const body = sim.ws.debris.bodies.find(x => x.id === a.grab.body);
    if (!body) return void (a.grab = null);
    const dist = 4 + Math.sqrt(body.count) * 0.12;
    const p = holdPoint(a, dist);
    const k = 7;
    body.vel[0] = (p[0] - body.pos[0]) * k;
    body.vel[1] = (p[1] - body.pos[1]) * k + 22 * dt;
    body.vel[2] = (p[2] - body.pos[2]) * k;
    body.ang[0] *= 0.9;
    body.ang[1] = body.ang[1] * 0.9 + 0.05;
    body.ang[2] *= 0.9;
    body.age = Math.min(body.age, 2);
    body.still = 0;
    body.thrownBy = a.id;
    body.hold = 0.3; // segurado não se parte (só quando é arremessado e bate)
  }
}
function throwGrab(sim, a, spell) {
  if (!a.grab) return;
  const { d } = aimDir(a);
  const pw = powerOf(a, spell);
  const v = spell.throwSpeed * pw;
  if (a.grab.actor != null) {
    const b = sim.actorById(a.grab.actor);
    if (b?.alive) {
      sim.push(b, d[0] * v, d[1] * v + 3, d[2] * v);
      b.thrownBy = { id: a.id, t: 2 };
    }
  } else {
    const body = sim.ws.debris.bodies.find(x => x.id === a.grab.body);
    if (body) {
      const k = Math.max(0.35, 1 - body.count / 2500);
      body.vel = [d[0] * v * k, d[1] * v * k + 2, d[2] * v * k];
      body.ang = [(sim.rng() - 0.5) * 3, (sim.rng() - 0.5) * 2, (sim.rng() - 0.5) * 3];
      body.thrownBy = a.id;
      body.hold = 0; // solto: já pode quebrar o que acertar (e se partir)
      body.age = 0;
    }
  }
  a.grab = null;
  sim.fx.sound?.('arremesso', [a.x, a.y, a.z]);
}

/* ------------------------------------------------------------------ passo dos projéteis */

export function stepProjectiles(sim, dt) {
  const list = sim.projectiles;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.life -= dt;
    p.vel[1] -= (p.grav || 0) * dt;
    const from = [...p.pos];
    const to = [p.pos[0] + p.vel[0] * dt, p.pos[1] + p.vel[1] * dt, p.pos[2] + p.vel[2] * dt];
    let gone = p.life <= 0;
    if (p.type === 'blade') gone = stepBlade(sim, p, from, to) || gone;
    else if (!gone) {
      const res = sweep(sim, p, from, to);
      const back = res?.actor;
      if (res && back?.st.reflect > 0 && (p.type === 'bolt' || p.type === 'arrow' || p.type === 'boulder') && back.id !== p.owner) {
        // reflexo: volta para quem mandou
        p.vel = [-p.vel[0], Math.abs(p.vel[1]) * 0.3 - p.vel[1] * 0.2, -p.vel[2]];
        p.owner = back.id;
        p.team = back.team;
        p.life = Math.max(p.life, 2);
        sim.fx.burst?.('spark', res.point, 14, 0xfff0c0);
        sim.fx.sound?.('bloqueio', res.point);
        p.pos = [...from];
        continue;
      }
      if (res) {
        impact(sim, p, res);
        gone = true;
      }
    }
    p.pos = to;
    if (gone) {
      if (p.type === 'blade' && p.life <= 0) sim.fx.fade?.(p);
      list.splice(i, 1);
      sim.fx.projectileGone?.(p);
    }
  }
}

/** O que o projétil encontra entre `from` e `to`: personagem, escudo, pedaço solto ou voxel. */
function sweep(sim, p, from, to) {
  const owner = sim.actorById(p.owner);
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    dz = to[2] - from[2];
  const len = Math.hypot(dx, dy, dz) || 1e-6;
  const d = [dx / len, dy / len, dz / len];
  let best = null;
  const vox = sim.world.raycast(from[0], from[1], from[2], d[0], d[1], d[2], len + p.rad * 0.5);
  if (vox) best = { t: vox.dist / len, voxel: vox, point: [vox.px, vox.py, vox.pz] };
  for (const b of sim.actors) {
    if (!b.alive || b.id === p.owner) continue;
    if (p.type !== 'water' && !p.spell?.holy && !hostile(owner || { team: p.team, st: {} }, b) && b.team === p.team) continue;
    const t = segmentHits(b, from, to, p.rad);
    if (t >= 0 && (!best || t < best.t)) best = { t, actor: b, point: [from[0] + dx * t, from[1] + dy * t, from[2] + dz * t] };
  }
  if (!best || best.t > 0.5) {
    const body = sim.ws.debris.hitBody(to[0], to[1], to[2]);
    if (body && body.thrownBy !== p.owner) best = { t: 1, body, point: to };
  }
  if (best) best.dir = d;
  return best;
}

/** Projétil bateu. */
function impact(sim, p, hit) {
  const owner = sim.actorById(p.owner) || { id: p.owner, team: p.team, st: {}, stats: { dmg: 0 }, levels: {} };
  const s = p.spell,
    pw = p.pw,
    pt = hit.point,
    d = hit.dir;
  const target = hit.actor;
  if (p.type === 'water') {
    sim.ws.fire.extinguish(pt[0] / VOXEL, pt[1] / VOXEL, pt[2] / VOXEL, 2.4);
    if (target) {
      target.st.burn = 0;
      target.st.wet = 4;
      sim.push(target, d[0] * s.push * 0.18 * pw, 0.6, d[2] * s.push * 0.18 * pw);
      if (hostile(owner, target)) sim.damage(target, s.dmg * pw * 0.12, { from: owner, type: 'water', spell: s.id, dir: [d[0], d[2]] });
    } else if (hit.voxel && sim.rng() < 0.12) {
      const v = hit.voxel;
      sim.ws.water.pour(v.x + v.nx, v.y + v.ny, v.z + v.nz, 1.2);
    }
    sim.fx.burst?.('splash', pt, 2, s.color);
    return;
  }
  if (p.type === 'flame') {
    if (hit.voxel) {
      const v = hit.voxel;
      sim.ws.fire.ignite(v.x, v.y, v.z, true);
      if (v.mat === M.ice || v.mat === M.snow) sim.world.set(v.x, v.y, v.z, 247);
    }
    if (target && hostile(owner, target)) {
      sim.damage(target, s.dmg * pw * 0.1, { from: owner, type: 'fire', spell: s.id, dir: [d[0], d[2]] });
      if (target.st.wet <= 0 && target.st.ward <= 0) target.st.burn = Math.max(target.st.burn, 3);
    }
    sim.fx.burst?.('ember', pt, 1, s.color);
    return;
  }
  if (p.type === 'boulder') {
    const removed = sim.ws.blast(pt[0], pt[1], pt[2], p.radius, p.power, { kick: [d[0] * 4, 5, d[2] * 4, 1, 0, 1] });
    if (owner.stats) owner.stats.destroyed += removed.length;
    const sid = p.spell?.id || 'catapulta';
    if (target) sim.damage(target, p.dmg * 0.5, { from: owner, type: 'blunt', spell: sid, dir: [d[0], d[2]] });
    sim.explosion(pt, p.radius * 1.7, p.dmg, owner, 'blunt', sid, target);
    sim.fx.explode?.(pt, p.radius, 0xb0a090);
    return;
  }
  if (p.type === 'arrow') {
    if (target) sim.damage(target, p.dmg, { from: owner, type: 'cut', spell: 'flecha', dir: [d[0], d[2]] });
    else sim.fx.stick?.(p, hit);
    sim.fx.sound?.('flecha', pt);
    return;
  }
  // bolts
  const dir2 = [d[0], d[2]];
  if (target && s.holy && !hostile(owner, target)) {
    // luz em aliado: cura
    target.hp = Math.min(target.maxHp, target.hp + s.heal * pw);
    target.st.burn = 0;
    sim.fx.burst?.('heal', pt, 16, s.color);
    sim.fx.sound?.('cura', pt);
    return;
  }
  if (target) {
    const dmg = s.dmg * pw;
    const type = s.fire ? 'fire' : s.freeze ? 'frost' : s.id === 'centelha' ? 'shock' : 'magic';
    const blocked = target.def?.shield && !target.st.stun && facingAway(target, d) && sim.rng() < target.def.shield;
    if (blocked) {
      sim.fx.burst?.('spark', pt, 12, 0xffffff);
      sim.fx.sound?.('bloqueio', pt);
    } else {
      // luz: três vezes mais em quem é de cinza, de outro plano ou ilusão
      const unholy = s.holy && (target.def?.summon || target.def?.decoy || target.kind === 'cinzento' || target.kind === 'arauto' || target.kind === 'corvina');
      if (dmg > 0) sim.damage(target, (s.blast ? dmg * 0.6 : dmg) * (unholy ? 3 : 1), { from: owner, type, spell: s.id, dir: dir2 });
      if (s.banish && (target.def?.summon || target.def?.decoy) && target.alive) {
        sim.fx.burst?.('magic', [target.x, target.y + 1, target.z], 40, s.color);
        sim.kill(target, { from: owner, spell: s.id });
      }
      if (s.blind && target.alive) {
        target.st.blind = s.blind * Math.min(1.4, pw) * (target.def?.boss ? 0.5 : 1);
        if (target.brain) target.brain.target = null;
      }
      if (s.fear && !target.def?.boss && target.alive) {
        target.st.fear = s.fear * Math.min(1.4, pw);
        target.fearFrom = [owner.x ?? pt[0], owner.z ?? pt[2]];
      }
      if (s.charm && target.alive && !target.def?.boss && target.kind !== 'wizard' && !target.def?.siege && hostile(owner, target)) {
        target.charm = { team: target.charm?.team ?? target.team, t: s.charm * Math.min(1.4, pw) };
        target.team = owner.team;
        if (target.brain) target.brain.target = null;
        target.order = null;
        sim.fx.text?.(target, 'encantado');
      }
      if (s.stun) target.st.stun = Math.max(target.st.stun, s.stun * Math.min(1.4, pw));
      if (s.slow) target.st.slow = Math.max(target.st.slow, s.slow * pw);
      if (target.alive && !target.def?.siege) darkHex(sim, owner, target, s, pw, pt);
      if (s.fire && target.st.wet <= 0 && target.st.ward <= 0 && sim.rng() < s.fire) target.st.burn = Math.max(target.st.burn, 4);
      if (s.disarm) {
        if (target.kind === 'wizard' || target.def?.mage) target.st.silence = s.disarm * pw;
        else target.st.disarm = s.disarm * 2 * pw;
        sim.fx.text?.(target, 'desarmado');
      }
    }
  }
  if (hit.body && !s.blast) {
    hit.body.vel[0] += d[0] * 2;
    hit.body.vel[2] += d[2] * 2;
  }
  if (s.blast) {
    const r = s.radius * Math.min(1.5, pw);
    const removed = sim.ws.blast(pt[0], pt[1], pt[2], r, s.power * pw, { fire: s.fire, kick: [d[0] * 6, 6, d[2] * 6, 2, 1, 2] });
    owner.stats.destroyed += removed.length;
    xp(sim, owner, s, Math.min(15, removed.length * 0.05));
    sim.explosion(pt, r * 1.4, s.dmg * pw * 0.7, owner, s.fire ? 'fire' : 'magic', s.id, target);
    if (s.ash) ashGround(sim, pt, r * 1.7);
    if (s.slow) for (const b of sim.actors) if (b.alive && hostile(owner, b) && distToBody(b, pt[0], pt[1], pt[2]) < r * 1.6) b.st.slow = Math.max(b.st.slow, s.slow);
    sim.fx.explode?.(pt, r, s.color);
  } else if (s.freeze) {
    sim.ws.freeze(pt[0], pt[1], pt[2], s.radius * pw);
    for (const b of sim.actors) if (b.alive && hostile(owner, b) && distToBody(b, pt[0], pt[1], pt[2]) < s.radius) b.st.slow = Math.max(b.st.slow, s.slow);
    sim.fx.burst?.('frost', pt, 30, s.color);
    sim.fx.sound?.('gelo', pt);
  } else {
    if (s.wither) ashGround(sim, pt, s.radius * Math.min(1.3, pw)); // a maldição murchadora seca o chão em volta
    if (s.fire && hit.voxel) {
      const v = hit.voxel;
      if (FLAM[v.mat]) sim.ws.fire.ignite(v.x, v.y, v.z, sim.rng() < s.fire);
      else if (FLAM[sim.world.get(v.x + v.nx, v.y + v.ny, v.z + v.nz)]) sim.ws.fire.ignite(v.x + v.nx, v.y + v.ny, v.z + v.nz, true);
      // fagulha derruba um voxel bem fraco (folha, palha)
      sim.ws.blast(pt[0], pt[1], pt[2], 0.5, s.power * pw);
    }
    sim.fx.burst?.(s.fire ? 'ember' : 'magic', pt, 14, s.color);
    sim.fx.sound?.('impacto', pt);
  }
}
/**
 * O que as maldições dos projéteis fazem em quem acertam: prender (root), sangrar, calar, enlouquecer,
 * desesperar (dread e mana) e tirar uma cópia de sombra do lado de quem conjurou.
 */
function darkHex(sim, owner, target, s, pw, pt) {
  const k = Math.min(1.4, pw),
    boss = !!target.def?.boss;
  if (s.root) target.st.root = Math.max(target.st.root, s.root * k * (boss ? 0.4 : 1));
  if (s.bleed) target.st.bleed = Math.max(target.st.bleed || 0, s.bleed * k);
  if (s.silence) {
    target.st.silence = Math.max(target.st.silence, s.silence * k * (boss ? 0.5 : 1));
    if (target.kind !== 'wizard' && !target.def?.mage && !boss) target.st.disarm = Math.max(target.st.disarm, 2.5);
  }
  if (s.frenzy && !boss && (target.kind !== 'wizard' || target.bot)) {
    target.st.frenzy = Math.max(target.st.frenzy, s.frenzy * k);
    if (target.brain) target.brain.target = null;
  }
  if (s.dread) target.st.dread = Math.max(target.st.dread || 0, s.dread * k);
  if (s.drainMana && (target.kind === 'wizard' || target.def?.mage)) target.mana *= 1 - s.drainMana;
  if (s.copy && hostile(owner, target) && !boss && target.kind !== 'wizard' && !target.def?.villager && !target.def?.decoy && !target.def?.big) {
    // espelho traidor: uma cópia de sombra do alvo, do lado de quem conjurou
    const side = [Math.cos(target.yaw), Math.sin(target.yaw)];
    const c = sim.spawnCreature(target.kind, target.x + side[0] * 1.4, target.y + 0.3, target.z - side[1] * 1.4, { team: owner.team, owner: owner.id, life: s.copy * k, hpScale: 0.8 });
    if (c) {
      c.shade = true;
      sim.fx.burst?.('magic', [c.x, c.y + 1, c.z], 40, s.color);
    }
  }
}

/** O chão em volta vira cinza (o que a Ruína deixa): grama queimada, plantas e folhas somem. */
function ashGround(sim, p, R) {
  const w = sim.world;
  for (let k = 0; k < 140; k++) {
    const ang = sim.rng() * Math.PI * 2,
      rr = Math.sqrt(sim.rng()) * R;
    const vx = Math.floor((p[0] + Math.cos(ang) * rr) / VOXEL),
      vz = Math.floor((p[2] + Math.sin(ang) * rr) / VOXEL);
    const top = w.top(vx, vz);
    if (top < 0 || Math.abs(top * VOXEL - p[1]) > R) continue;
    const m = w.get(vx, top, vz);
    if (m === M.grass || m === M.dirt || m === M.leaves || m === M.pine || m === M.autumn || m === M.bush) sim.world.set(vx, top, vz, m === M.grass || m === M.dirt ? M.burnt : 0);
  }
  sim.fx.burst?.('dust', [p[0], p[1] + 1, p[2]], 40, 0x4a4048, 3);
}
const facingAway = (target, d) => {
  const fx = -Math.sin(target.yaw),
    fz = -Math.cos(target.yaw);
  return fx * -d[0] + fz * -d[2] > 0.3;
};

/** A lâmina: corta o mundo no caminho e quem estiver nele. Devolve true quando acaba. */
function stepBlade(sim, p, from, to) {
  const owner = sim.actorById(p.owner) || { id: p.owner, team: p.team, st: {}, stats: { destroyed: 0, dmg: 0 }, levels: {} };
  const res = sim.ws.slash(from, to, p.half, p.power, p.budget);
  p.budget = res.budget;
  if (res.removed.length) {
    owner.stats.destroyed += res.removed.length;
    xp(sim, owner, p.spell, Math.min(6, res.removed.length * 0.08));
    sim.ws.settleNow();
    sim.fx.cutSparks?.(res.removed, p.color);
  }
  // quem a lâmina pega
  for (const b of sim.actors) {
    if (!b.alive || b.id === p.owner || p.hit.has(b.id) || !hostile(owner, b)) continue;
    for (let u = -1; u <= 1; u += 0.25) {
      const px = to[0] + p.half[0] * u,
        py = to[1] + p.half[1] * u,
        pz = to[2] + p.half[2] * u;
      if (distToBody(b, px, py, pz) < b.r + 0.25) {
        p.hit.add(b.id);
        const l = Math.hypot(p.vel[0], p.vel[2]) || 1;
        sim.damage(b, p.spell.dmg * p.pw, { from: owner, type: 'cut', spell: p.spell.id, dir: [p.vel[0] / l, p.vel[2] / l] });
        if (p.spell.bleed && b.alive && !b.def?.siege) b.st.bleed = Math.max(b.st.bleed || 0, p.spell.bleed * Math.min(1.4, p.pw));
        sim.fx.burst?.('blood', [px, py, pz], p.spell.bleed ? 22 : 10, 0xb02020);
        break;
      }
    }
  }
  // pedaço solto no caminho: empurra
  const body = sim.ws.debris.hitBody(to[0], to[1], to[2]);
  if (body) {
    body.vel[0] += p.vel[0] * 0.05;
    body.vel[2] += p.vel[2] * 0.05;
  }
  if (res.blocked || p.budget <= 0) {
    sim.fx.burst?.('spark', to, 16, 0xffffff);
    sim.fx.sound?.('tinido', to);
    return true;
  }
  return false;
}

/* ------------------------------------------------------------------ efeitos que duram */

export function stepEffects(sim, dt) {
  const list = sim.effects;
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i];
    let done = false;
    if (e.type === 'meteor') done = stepMeteor(sim, e, dt);
    else if (e.type === 'wave') done = stepWave(sim, e, dt);
    else if (e.type === 'quake') done = stepQuake(sim, e, dt);
    else if (e.type === 'swords') done = stepSwords(sim, e, dt);
    else if (e.type === 'rune') done = stepRune(sim, e, dt);
    else if (e.type === 'portal') done = stepPortal(sim, e, dt);
    else if (e.type === 'storm' || e.type === 'zone') done = stepZone(sim, e, dt);
    else if (e.type === 'phyl') done = stepPhylactery(sim, e, dt);
    else if (e.type === 'conjured') {
      e.t -= dt;
      if (e.t <= 0) {
        // a pedra (ou o osso) conjurada se desfaz
        const mat = e.mat ?? M.conjured;
        for (const [x, y, z] of e.voxels) if (sim.world.get(x, y, z) === mat) sim.ws.destruction.remove(x, y, z, 'fade');
        sim.ws.settleNow();
        done = true;
      }
    }
    if (done) list.splice(i, 1);
  }
}

/** A pedra do filactério: brilha enquanto guarda o pedaço da alma (some quando é usada ou o tempo acaba). */
function stepPhylactery(sim, e, dt) {
  e.t -= dt;
  const owner = sim.actorById(e.owner);
  if (!owner || !(owner.st.phyl > 0)) return true;
  const c = e.center;
  if (sim.rng() < dt * 10) sim.fx.burst?.('magic', [c[0] + (sim.rng() - 0.5) * 0.6, c[1] + 0.3 + sim.rng() * 1.2, c[2] + (sim.rng() - 0.5) * 0.6], 1, e.spell.color, 0.7);
  if (sim.rng() < dt * 3) sim.fx.burst?.('smoke', [c[0], c[1] + 0.4, c[2]], 1, 0x2a1a30, 0.8);
  return e.t <= 0;
}

function stepMeteor(sim, e, dt) {
  e.t -= dt;
  const k = Math.max(0, e.t / e.spell.delay);
  e.pos = [e.target[0] + (e.from[0] - e.target[0]) * k, e.target[1] + (e.from[1] - e.target[1]) * k, e.target[2] + (e.from[2] - e.target[2]) * k];
  if (e.t > 0) return false;
  const owner = sim.actorById(e.owner) || { id: e.owner, team: e.team, st: {}, stats: { destroyed: 0, dmg: 0 }, levels: {} };
  const s = e.spell,
    pw = e.pw,
    p = e.target;
  const r = s.radius * Math.min(1.4, pw);
  if (e.bolt) {
    // trovão: buraco pequeno, fogo no que é seco e atordoa quem está perto
    const removed = sim.ws.blast(p[0], p[1], p[2], r * 0.6, s.power * pw, { fire: s.fire, kick: [0, 6, 0, 2, 1, 2] });
    owner.stats.destroyed += removed.length;
    sim.explosion(p, r * 1.3, s.dmg * pw, owner, 'shock', s.id, null);
    for (const b of sim.actors) if (b.alive && hostile(owner, b) && distToBody(b, p[0], p[1], p[2]) < r * 1.3) b.st.stun = Math.max(b.st.stun, s.stun);
    sim.fx.arc?.([e.from, [p[0] + 0.6, p[1] + 25, p[2] - 0.4], [p[0] - 0.3, p[1] + 9, p[2] + 0.5], p], s.color);
    sim.fx.lightFlash?.(p, s.color);
    sim.fx.burst?.('spark', p, 30, s.color, 2);
    sim.fx.sound?.('raio', p);
    sim.fx.shake?.(0.4, p);
    xp(sim, owner, s, Math.min(10, removed.length * 0.04));
    return true;
  }
  const removed = sim.ws.blast(p[0], p[1], p[2], r, s.power * pw, { fire: s.fire, kick: [0, 12, 0, 3, 1, 3] });
  owner.stats.destroyed += removed.length;
  // rocha derretida no fundo da cratera
  const cx = Math.floor(p[0] / VOXEL),
    cz = Math.floor(p[2] / VOXEL);
  const list = [];
  for (let n = 0; n < 14; n++) {
    const x = cx + Math.round((sim.rng() - 0.5) * r * 2.4),
      z = cz + Math.round((sim.rng() - 0.5) * r * 2.4);
    const g = groundBelow(sim.world, (x + 0.5) * VOXEL, (z + 0.5) * VOXEL, p[1] + r);
    const y = Math.floor(g / VOXEL) - 1;
    if (SOLID[sim.world.get(x, y, z)]) list.push([x, y, z]);
  }
  for (const [x, y, z] of list) sim.world.set(x, y, z, M.magma);
  sim.effects.push({ type: 'conjured', voxels: [], t: 0.01 });
  sim.explosion(p, r * 1.5, s.dmg * pw, owner, 'fire', s.id, null);
  sim.fx.explode?.(p, r * 1.6, s.color, true);
  sim.fx.shake?.(1.2, p);
  xp(sim, owner, s, Math.min(25, removed.length * 0.03));
  return true;
}

/** Runa: espera armar, explode quando um inimigo chega perto ou quando o tempo acaba. */
function stepRune(sim, e, dt) {
  e.t -= dt;
  e.arm -= dt;
  const s = e.spell,
    p = e.center;
  const owner = sim.actorById(e.owner) || { id: e.owner, team: e.team, st: {}, stats: { destroyed: 0, dmg: 0 }, levels: {} };
  let go = e.t <= 0;
  if (!go && e.arm <= 0) for (const b of sim.actors) if (b.alive && hostile(owner, b) && Math.hypot(b.x - p[0], b.z - p[2]) < 2.4 && Math.abs(b.y - p[1]) < 2.5) go = true;
  if (sim.rng() < dt * 3) sim.fx.burst?.('magic', [p[0] + (sim.rng() - 0.5) * 1.6, p[1] + 0.2, p[2] + (sim.rng() - 0.5) * 1.6], 1, s.color);
  if (!go) return false;
  const r = s.radius * Math.min(1.4, e.pw);
  const removed = sim.ws.blast(p[0], p[1] + 0.3, p[2], r, s.power * e.pw, { fire: s.fire, kick: [0, 9, 0, 2, 1, 2] });
  owner.stats.destroyed += removed.length;
  sim.explosion([p[0], p[1] + 0.5, p[2]], r * 1.4, s.dmg * e.pw, owner, 'fire', s.id, null);
  sim.fx.explode?.(p, r, s.color);
  return true;
}

/** Nevasca e santuário: duram num lugar; a cada 0,25 s agem em quem está dentro. */
function stepZone(sim, e, dt) {
  e.t -= dt;
  e.tick -= dt;
  const s = e.spell,
    c = e.center,
    R = s.radius * Math.min(1.3, e.pw);
  const owner = sim.actorById(e.owner) || { id: e.owner, team: e.team, st: {}, stats: { destroyed: 0, dmg: 0 }, levels: {} };
  if (s.tornado) return stepTornado(sim, e, dt, owner);
  if (s.serpent) return stepSerpent(sim, e, dt, owner);
  if (s.vortex) return stepVortex(sim, e, dt, owner);
  // visual: neve caindo ou luz subindo
  for (let k = 0; k < (e.type === 'storm' ? 3 : 1); k++) {
    const ang = sim.rng() * Math.PI * 2,
      rr = Math.sqrt(sim.rng()) * R;
    const x = c[0] + Math.cos(ang) * rr,
      z = c[2] + Math.sin(ang) * rr;
    if (s.blind) sim.fx.burst?.('dust', [x, c[1] + 0.5 + sim.rng() * 4, z], 2, s.color, 2);
    else if (s.unholy) sim.fx.burst?.(sim.rng() < 0.5 ? 'smoke' : 'magic', [x, c[1] + 0.3, z], 1, s.color, 0.8);
    else if (e.type === 'storm') sim.fx.burst?.('frost', [x, c[1] + 5 + sim.rng() * 3, z], 1, s.color, 0.6);
    else if (sim.rng() < 0.5) sim.fx.burst?.('heal', [x, c[1] + 0.3, z], 1, s.color);
  }
  if (e.tick > 0) return e.t <= 0;
  e.tick = 0.25;
  for (const b of sim.actors) {
    if (!b.alive || Math.hypot(b.x - c[0], b.z - c[2]) > R || Math.abs(b.y - c[1]) > 6) continue;
    const foe = hostile(owner, b);
    if (s.blind) {
      // nuvem de trevas: não enxerga, perde o alvo e sufoca
      if (!foe) continue;
      b.st.blind = Math.max(b.st.blind, s.blind * (b.def?.boss ? 0.5 : 1));
      if (b.brain && !b.def?.boss) b.brain.target = null;
      sim.damage(b, s.dmg * e.pw * 0.25, { from: owner, type: 'magic', spell: s.id });
    } else if (e.type === 'storm') {
      if (!foe) continue;
      b.st.slow = Math.max(b.st.slow, s.slow);
      b.st.burn = 0;
      sim.damage(b, s.dmg * e.pw * 0.25, { from: owner, type: 'frost', spell: s.id });
    } else if (foe) {
      b.st.slow = Math.max(b.st.slow, 0.5);
      // círculo profano: quem é de fora apodrece
      if (s.unholy) sim.damage(b, s.dmg * e.pw * 0.25, { from: owner, type: 'magic', spell: s.id });
    } else {
      b.hp = Math.min(b.maxHp, b.hp + s.heal * e.pw * 0.25);
      b.st.burn = 0;
    }
  }
  if (e.type === 'storm' && !s.blind) {
    // gelo na água, fogo apagado e neve por cima do chão
    const w = sim.world;
    sim.ws.fire.extinguish(c[0] / VOXEL, c[1] / VOXEL, c[2] / VOXEL, R / VOXEL);
    for (let k = 0; k < 6; k++) {
      const ang = sim.rng() * Math.PI * 2,
        rr = Math.sqrt(sim.rng()) * R;
      const x = c[0] + Math.cos(ang) * rr,
        z = c[2] + Math.sin(ang) * rr;
      const vx = Math.floor(x / VOXEL),
        vz = Math.floor(z / VOXEL);
      const top = w.top(vx, vz);
      const m = w.get(vx, top, vz);
      if (m === M.water) sim.ws.freeze(x, (top + 0.5) * VOXEL, z, 1.2);
      else if (SOLID[m] && m !== M.snow && w.get(vx, top + 1, vz) === 0 && top * VOXEL < c[1] + 8) w.set(vx, top + 1, vz, M.snow);
    }
  }
  return e.t <= 0;
}

/** Serpente de fogo maldito: rasteja atrás do inimigo mais perto, queima quem toca e o que é de madeira. */
function stepSerpent(sim, e, dt, owner) {
  const s = e.spell,
    c = e.center,
    R = s.radius * Math.min(1.3, e.pw);
  e.seekT = (e.seekT || 0) - dt;
  if (e.seekT <= 0) {
    e.seekT = 0.5;
    let best = null,
      bd = 26;
    for (const b of sim.actors) {
      if (!b.alive || !hostile(owner, b) || b.st.invis > 0) continue;
      const dd = Math.hypot(b.x - c[0], b.z - c[2]);
      if (dd < bd) (bd = dd), (best = b);
    }
    e.goal = best?.id ?? null;
  }
  const g = e.goal != null ? sim.actorById(e.goal) : null;
  if (g?.alive) {
    const want = norm([g.x - c[0], 0, g.z - c[2]]);
    const k = Math.min(1, dt * 2.5);
    e.dir = norm([e.dir[0] + (want[0] - e.dir[0]) * k, 0, e.dir[2] + (want[2] - e.dir[2]) * k]);
  }
  // anda serpenteando
  e.wig = (e.wig || 0) + dt * 5;
  const side = [-e.dir[2], 0, e.dir[0]],
    sway = Math.cos(e.wig) * 0.7;
  c[0] += (e.dir[0] + side[0] * sway) * s.speed * dt;
  c[2] += (e.dir[2] + side[2] * sway) * s.speed * dt;
  c[1] = groundBelow(sim.world, c[0], c[2], c[1] + 3);
  (e.trail ||= []).unshift([c[0], c[1], c[2]]);
  if (e.trail.length > 26) e.trail.pop();
  // o corpo de chamas: a cabeça grande, o rabo afinando
  sim.fx.burst?.('fire', [c[0], c[1] + 0.9, c[2]], 3, s.color, 1.8);
  for (let i = 2; i < e.trail.length; i += 3) {
    const p = e.trail[i];
    sim.fx.burst?.('fire', [p[0], p[1] + 0.6 + Math.sin(e.wig - i * 0.4) * 0.2, p[2]], 1, s.color, 1.5 - i * 0.04);
  }
  e.hits ||= new Map();
  for (const [id, t] of e.hits) e.hits.set(id, t - dt);
  if (e.tick <= 0) {
    e.tick = 0.2;
    sim.ws.fire.igniteArea(Math.floor(c[0] / VOXEL), Math.floor(c[1] / VOXEL) - 1, Math.floor(c[2] / VOXEL), 1.3 / VOXEL);
    const removed = sim.ws.blast(c[0], c[1] + 0.8, c[2], R * 0.55, s.power * e.pw, { fire: s.fire });
    if (owner.stats) owner.stats.destroyed += removed.length;
  }
  for (const b of sim.actors) {
    if (!b.alive || !hostile(owner, b) || (e.hits.get(b.id) || 0) > 0) continue;
    if (Math.hypot(b.x - c[0], b.z - c[2]) > R || Math.abs(b.y - c[1]) > 3) continue;
    e.hits.set(b.id, 0.7);
    sim.damage(b, s.dmg * e.pw * 0.4, { from: owner, type: 'fire', spell: s.id, dir: [e.dir[0], e.dir[2]] });
    if (b.st.wet <= 0 && b.st.ward <= 0) b.st.burn = Math.max(b.st.burn, 4);
    sim.push(b, e.dir[0] * 5, 4, e.dir[2] * 5);
  }
  if (sim.rng() < dt * 2) sim.fx.sound?.('fogo', c);
  return e.t <= 0;
}

/** Fenda do vazio: puxa gente e entulho para o centro e, no fim, se fecha com um estrondo. */
function stepVortex(sim, e, dt, owner) {
  const s = e.spell,
    c = e.center,
    R = s.radius * Math.min(1.3, e.pw);
  for (let k = 0; k < 4; k++) {
    const ang = sim.rng() * Math.PI * 2,
      rr = R * (0.25 + sim.rng() * 0.75);
    sim.fx.burst?.('magic', [c[0] + Math.cos(ang) * rr, c[1] + 0.4 + sim.rng() * 3, c[2] + Math.sin(ang) * rr], 1, s.color, 1);
  }
  sim.fx.burst?.('smoke', [c[0], c[1] + 1.5, c[2]], 1, 0x14081e, 1.6);
  for (const b of sim.actors) {
    if (!b.alive || b.id === e.owner || !hostile(owner, b) || b.def?.siege) continue;
    const dx = c[0] - b.x,
      dz = c[2] - b.z,
      dist = Math.hypot(dx, dz);
    if (dist > R || Math.abs(b.y - c[1]) > 7) continue;
    // arrastado pelo ar até o rasgo (o gigante, devagar)
    const pull = (b.def?.big || b.def?.boss ? 3 : 9) * Math.min(1, dist / 1.5);
    const k = Math.min(1, dt * 4);
    b.vx += ((dx / (dist || 1)) * pull - b.vx) * k;
    b.vz += ((dz / (dist || 1)) * pull - b.vz) * k;
    b.vy = (c[1] + 1.2 - b.y) * 2;
    b.onGround = false;
    b.st.knock = Math.max(b.st.knock, 0.2);
    b.thrownBy = { id: e.owner, t: 2 };
  }
  for (const body of sim.ws.debris.bodies) {
    const dx = c[0] - body.pos[0],
      dz = c[2] - body.pos[2],
      dist = Math.hypot(dx, dz);
    if (dist > R * 1.2) continue;
    body.vel[0] += (dx / (dist || 1)) * 14 * dt;
    body.vel[2] += (dz / (dist || 1)) * 14 * dt;
    body.vel[1] = Math.max(body.vel[1], (c[1] + 2 - body.pos[1]) * 1.5);
    body.still = 0;
  }
  if (e.tick <= 0) {
    e.tick = 0.25;
    for (const b of sim.actors) if (b.alive && hostile(owner, b) && Math.hypot(b.x - c[0], b.z - c[2]) < R) sim.damage(b, s.dmg * e.pw * 0.25, { from: owner, type: 'magic', spell: s.id });
  }
  if (e.t > 0) return false;
  // fecha: estrondo no meio
  const r = 2.6 * Math.min(1.3, e.pw);
  const removed = sim.ws.blast(c[0], c[1] + 1, c[2], r, s.power * e.pw, { cause: 'force', kick: [0, 8, 0, 2, 1, 2] });
  if (owner.stats) owner.stats.destroyed += removed.length;
  sim.explosion([c[0], c[1] + 1, c[2]], r * 2, s.dmg * 3 * e.pw, owner, 'magic', s.id, null);
  sim.fx.explode?.([c[0], c[1] + 1, c[2]], r, s.color);
  sim.fx.shake?.(0.6, c);
  return true;
}

/** Tornado: anda para a frente, levanta gente e entulho e arranca o que é leve. */
function stepTornado(sim, e, dt, owner) {
  const s = e.spell,
    R = s.radius * Math.min(1.3, e.pw);
  const c = e.center;
  c[0] += e.dir[0] * s.speed * dt;
  c[2] += e.dir[2] * s.speed * dt;
  c[1] = groundBelow(sim.world, c[0], c[2], c[1] + 4);
  // o funil de poeira
  for (let k = 0; k < 4; k++) {
    const h = sim.rng() * 9,
      ang = sim.rng() * Math.PI * 2,
      rr = 0.4 + h * 0.28;
    sim.fx.burst?.('dust', [c[0] + Math.cos(ang) * rr, c[1] + h, c[2] + Math.sin(ang) * rr], 1, 0xb8b0a0, 0.8);
  }
  for (const b of sim.actors) {
    if (!b.alive || b.id === e.owner || b.def?.big) continue;
    const dx = b.x - c[0],
      dz = b.z - c[2],
      dist = Math.hypot(dx, dz);
    if (dist > R || b.y - c[1] > 10) continue;
    // sobe girando
    b.vx += (-dz / (dist || 1)) * 14 * dt - dx * 2 * dt;
    b.vz += (dx / (dist || 1)) * 14 * dt - dz * 2 * dt;
    b.vy = Math.max(b.vy, 6);
    b.onGround = false;
    b.thrownBy = { id: e.owner, t: 3 };
  }
  for (const body of sim.ws.debris.bodies) {
    const dx = body.pos[0] - c[0],
      dz = body.pos[2] - c[2];
    if (Math.hypot(dx, dz) > R * 1.3) continue;
    body.vel[1] = Math.max(body.vel[1], 7);
    body.vel[0] += -dz * 3 * dt;
    body.vel[2] += dx * 3 * dt;
    body.still = 0;
  }
  e.tick -= dt;
  if (e.tick <= 0) {
    e.tick = 0.3;
    const removed = sim.ws.blast(c[0], c[1] + 1, c[2], R * 0.7, 1.4 * e.pw, { cause: 'force', kick: [0, 10, 0, 3, 2, 3] });
    if (owner.stats) owner.stats.destroyed += removed.length;
    for (const b of sim.actors) if (b.alive && hostile(owner, b) && Math.hypot(b.x - c[0], b.z - c[2]) < R) sim.damage(b, s.dmg * e.pw * 0.3, { from: owner, type: 'blunt', spell: s.id });
    sim.fx.sound?.('vento', c);
  }
  return e.t <= 0;
}

function stepWave(sim, e, dt) {
  const s = e.spell,
    pw = e.pw;
  const owner = sim.actorById(e.owner) || { id: e.owner, team: e.team, st: {}, stats: { destroyed: 0, dmg: 0 }, levels: {} };
  const step = s.speed * dt;
  e.pos[0] += e.dir[0] * step;
  e.pos[2] += e.dir[2] * step;
  e.traveled += step;
  // acompanha o chão
  const g = groundBelow(sim.world, e.pos[0], e.pos[2], e.pos[1] + 3);
  e.pos[1] += (g - e.pos[1]) * Math.min(1, dt * 8);
  const w = s.width * Math.min(1.3, pw),
    h = e.height;
  e.tick -= dt;
  if (e.tick <= 0) {
    e.tick = 0.08;
    const side = [-e.dir[2], 0, e.dir[0]];
    for (let k = -1; k <= 1; k += 2 / Math.max(1, Math.round(w / 2.5))) {
      const x = e.pos[0] + e.dir[0] * 1.2 + side[0] * k * (w / 2),
        z = e.pos[2] + e.dir[2] * 1.2 + side[2] * k * (w / 2);
      const removed = sim.ws.flood(x, e.pos[1] + h * 0.45, z, Math.max(1.2, h * 0.55), s.power * pw, sim.rng() < 0.3 ? 2.5 : 0);
      owner.stats.destroyed += removed.length;
    }
    // pedaços soltos vão junto
    for (const body of sim.ws.debris.bodies) {
      if (Math.hypot(body.pos[0] - e.pos[0], body.pos[2] - e.pos[2]) > w * 0.7) continue;
      body.vel[0] += e.dir[0] * s.push * 0.2;
      body.vel[2] += e.dir[2] * s.push * 0.2;
      body.vel[1] += 1;
      body.still = 0;
    }
  }
  for (const b of sim.actors) {
    if (!b.alive || b.id === e.owner) continue;
    const dx = b.x - e.pos[0],
      dz = b.z - e.pos[2];
    const along = dx * e.dir[0] + dz * e.dir[2];
    const across = Math.abs(-dx * e.dir[2] + dz * e.dir[0]);
    if (along < -1 || along > 2.5 || across > w / 2 + 0.5 || b.y > e.pos[1] + h) continue;
    b.st.burn = 0;
    b.st.wet = 5;
    if (!e.hit.has(b.id) && hostile(owner, b)) {
      e.hit.add(b.id);
      sim.damage(b, s.dmg * pw, { from: owner, type: 'water', spell: s.id, dir: [e.dir[0], e.dir[2]] });
      b.st.stun = Math.max(b.st.stun, 0.8);
    }
    sim.push(b, e.dir[0] * s.push * pw * 0.5, 3, e.dir[2] * s.push * pw * 0.5, true);
  }
  e.fxT = (e.fxT || 0) - dt;
  if (e.fxT <= 0) {
    e.fxT = 0.05;
    sim.fx.waveSpray?.(e, w, h);
  }
  return e.traveled >= s.range * Math.min(1.3, pw);
}

function stepQuake(sim, e, dt) {
  e.t -= dt;
  e.tick -= dt;
  const s = e.spell,
    pw = e.pw,
    c = e.center;
  const owner = sim.actorById(e.owner) || { id: e.owner, team: e.team, st: {}, stats: { destroyed: 0, dmg: 0 }, levels: {} };
  const R = s.radius * Math.min(1.3, pw);
  if (e.tick <= 0) {
    e.tick = 0.2;
    // racha: arranca pedacinhos perto da superfície e nas bases das construções
    for (let n = 0; n < 10; n++) {
      const a = sim.rng() * Math.PI * 2,
        rr = Math.sqrt(sim.rng()) * R;
      const x = c[0] + Math.cos(a) * rr,
        z = c[2] + Math.sin(a) * rr;
      const g = groundBelow(sim.world, x, z, c[1] + 6);
      const removed = sim.ws.blast(x, g - 0.2 + sim.rng() * 1.5, z, 0.9 + sim.rng() * 0.7, s.power * pw, { cause: 'quake' });
      owner.stats.destroyed += removed.length;
    }
    for (const b of sim.actors) {
      if (!b.alive || b.id === e.owner || !b.onGround) continue;
      if (Math.hypot(b.x - c[0], b.z - c[2]) > R) continue;
      sim.push(b, (sim.rng() - 0.5) * 3, 4 + sim.rng() * 2, (sim.rng() - 0.5) * 3);
      if (hostile(owner, b)) {
        b.st.stun = Math.max(b.st.stun, 0.5);
        if (!e.hit.has(b.id)) {
          e.hit.add(b.id);
          sim.damage(b, s.dmg * pw, { from: owner, type: 'blunt', spell: s.id });
        }
      }
    }
    sim.fx.burst?.('dust', [c[0], c[1] + 0.5, c[2]], 30, 0xb09070, R);
  }
  return e.t <= 0;
}

function stepSwords(sim, e, dt) {
  e.t -= dt;
  const owner = sim.actorById(e.owner);
  if (!owner || !owner.alive || e.t <= 0) return true;
  e.spin = (e.spin || 0) + dt * 2.5;
  e.blades.forEach((b, i) => {
    b.cd -= dt;
    let tx, ty, tz;
    const target = b.target != null ? sim.actorById(b.target) : null;
    if (target && target.alive && b.cd < 0.6) {
      tx = target.x;
      ty = centerY(target);
      tz = target.z;
      if (Math.hypot(tx - b.x, ty - b.y, tz - b.z) < 0.8 && b.cd <= 0) {
        sim.damage(target, 14 * e.pw, { from: owner, type: 'cut', spell: 'espadas', dir: [tx - owner.x, tz - owner.z], melee: true });
        sim.fx.burst?.('spark', [tx, ty, tz], 8, 0xc8b0ff);
        b.cd = 1.1;
        b.target = null;
      }
    } else {
      const a = e.spin + b.a;
      tx = owner.x + Math.cos(a) * 1.4;
      ty = owner.y + 1.6 + Math.sin(e.spin * 2 + i) * 0.2;
      tz = owner.z + Math.sin(a) * 1.4;
      if (b.cd <= 0) {
        let best = null,
          bd = 11;
        for (const t of sim.actors) {
          if (!t.alive || !hostile(owner, t) || t.st.invis > 0) continue;
          const dd = Math.hypot(t.x - owner.x, t.z - owner.z);
          if (dd < bd) (bd = dd), (best = t);
        }
        if (best) b.target = best.id;
      }
    }
    const k = Math.min(1, dt * (b.target != null ? 9 : 6));
    b.x += (tx - b.x) * k;
    b.y += (ty - b.y) * k;
    b.z += (tz - b.z) * k;
  });
  return false;
}

/** Bate em quem estiver perto de uma explosão (o dano cai com a distância). */
export function explosionDamage(sim, p, radius, dmg, owner, type, spell, direct) {
  for (const b of sim.actors) {
    if (!b.alive) continue;
    const dist = distToBody(b, p[0], p[1], p[2]);
    if (dist > radius) continue;
    const k = 1 - dist / radius;
    const dx = b.x - p[0],
      dz = b.z - p[2];
    const l = Math.hypot(dx, dz) || 1;
    sim.push(b, (dx / l) * 9 * k, 5 * k + 2, (dz / l) * 9 * k);
    if (b === direct) continue;
    if (b.id === owner.id) sim.damage(b, dmg * k * 0.35, { from: owner, type, spell, dir: [dx / l, dz / l] });
    else if (hostile(owner, b)) sim.damage(b, dmg * k, { from: owner, type, spell, dir: [dx / l, dz / l] });
    if (type === 'fire' && b.st.wet <= 0 && b.st.ward <= 0 && k > 0.4) b.st.burn = Math.max(b.st.burn, 3);
  }
}

export { schoolColor, boxHits };
