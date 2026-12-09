/**
 * A simulação do mundo, junta: destruição, checagem de apoio, pedaços que caem, fogo e água. Lê as
 * mudanças da grade a cada passo e avisa cada parte. As magias falam com ela em metros (blast, slash…);
 * os efeitos visuais chegam pelos ganchos (`hooks`).
 *
 * `opts.crumble` (o Ruína Arcana liga): o que perde o apoio desmorona em pedaços em vez de cair inteiro,
 * e o pedaço grande que bate forte no chão se parte de novo, soltando pó. { size: lado do pedaço (m),
 * impact: velocidade (m/s) que parte no chão, dust: parte que vira pó no impacto, max: corpos no ar }.
 * Árvore cortada continua caindo inteira.
 */
import { VOXEL, SOLID, M, isWater, HARD, AIR, PLANT, FLOW0, WATER } from './materials.js';
import { createDestruction } from './destruction.js';
import { createFire } from './fire.js';
import { createWater } from './water.js';
import { createDebris } from './debris.js';
import { fracture, centerOf, isTree } from './crumble.js';

export function createWorldSim(world, rng, hooks = {}, opts = {}) {
  const V = 1 / VOXEL; // o tamanho do voxel já está escolhido quando o mundo nasce
  // voxels finos por voxel de 0,5 m: os orçamentos das magias (em voxels de 0,5 m) crescem junto
  const S = Math.max(1, Math.round(0.5 / VOXEL));
  const destruction = createDestruction(world, { onRemoved: (x, y, z, m, cause) => hooks.shard?.(x, y, z, m, cause) });
  const fire = createFire(world, destruction, rng, { onIgnite: hooks.ignite, onBurnt: hooks.burnt });
  const water = createWater(world);
  const debris = createDebris(world, {
    onSpawn: b => hooks.bodySpawn?.(b),
    onRemove: b => hooks.bodyRemove?.(b),
    onSettle: (b, placed) => hooks.bodySettle?.(b, placed),
    onImpact: (b, speed, point) => {
      hooks.bodyImpact?.(b, speed, point);
      if (crumble && speed > crumble.impact && !b.whole && !(b.hold > 0) && (b.gen || 0) < 2 && b.count > crumble.minShatter) cracked.add(b);
    }
  });
  // desmoronar: o tamanho dos pedaços em voxels, e quem já bateu forte e vai se partir no fim do passo
  const crumble = opts.crumble
    ? {
        cell: Math.max(2, Math.round((opts.crumble.size ?? 1.5) / VOXEL)),
        impact: opts.crumble.impact ?? 7,
        dust: opts.crumble.dust ?? 0.15,
        max: opts.crumble.max ?? 140,
        // menos que ~1,5 m³ cai inteiro; abaixo de ~0,6 m³ não se parte mais no chão
        minFracture: 1.5 / VOXEL ** 3,
        minShatter: 0.6 / VOXEL ** 3
      }
    : null;
  const cracked = new Set();
  let supportTimer = 0;
  let pendingKick = null;

  function processChanges() {
    const ch = world.changes;
    for (let i = 0; i < ch.length; i += 2) {
      destruction.noteChange(ch[i], ch[i + 1]);
      water.noteChange(ch[i], ch[i + 1]);
    }
    ch.length = 0;
  }

  function supportCheck(force = false) {
    processChanges();
    if (!destruction.pendingSeeds()) return;
    if (!force && supportTimer > 0) return;
    supportTimer = 0.06;
    for (const loose of destruction.checkSupport()) {
      const n = loose.voxels.length / 4;
      if (n <= 2) {
        for (let i = 0; i < loose.voxels.length; i += 4) hooks.shard?.(loose.voxels[i], loose.voxels[i + 1], loose.voxels[i + 2], loose.voxels[i + 3], 'fall');
        continue;
      }
      // desmorona: em pedaços que se afastam um pouco (árvore e pedaço pequeno caem inteiros)
      if (crumble && n > crumble.minFracture && debris.bodies.length < crumble.max && !isTree(loose.voxels)) {
        crumbleSpawn(loose, pendingKick, crumble.cell, 0, 0);
        continue;
      }
      const body = debris.spawn(loose, pendingKick);
      // corpo que estava pegando fogo continua (as chamas acompanham pelo efeito visual)
      if (crumble) body.whole = isTree(loose.voxels);
    }
    pendingKick = null;
    processChanges();
  }

  /**
   * Solta `loose` em pedaços: cada um com a velocidade do empurrão (ou a do corpo de onde veio), um
   * afastamento do centro e um giro sorteado. `dust`: a parte que vira pó (lasca) em vez de pedaço.
   */
  function crumbleSpawn(loose, kick, cell, gen, dust) {
    const { pieces, crumbs } = fracture(loose, cell, Math.max(4, Math.min(30, crumble.max - debris.bodies.length)));
    for (let i = 0; i < crumbs.length; i += 4) hooks.shard?.(crumbs[i], crumbs[i + 1], crumbs[i + 2], crumbs[i + 3], 'fall');
    const c = centerOf(loose.voxels);
    for (const piece of pieces) {
      if (dust > 0) {
        // pó: parte dos voxels some em lascas (as bordas do pedaço que bateu)
        const kept = [];
        for (let i = 0; i < piece.voxels.length; i += 4) {
          if (rng() < dust) hooks.shard?.(piece.voxels[i], piece.voxels[i + 1], piece.voxels[i + 2], piece.voxels[i + 3], 'fall');
          else kept.push(piece.voxels[i], piece.voxels[i + 1], piece.voxels[i + 2], piece.voxels[i + 3]);
        }
        if (kept.length / 4 < 3) continue;
        piece.voxels = kept;
      }
      const p = centerOf(piece.voxels);
      let ox = p[0] - c[0],
        oz = p[2] - c[2];
      const l = Math.hypot(ox, oz) || 1;
      ox /= l;
      oz /= l;
      const spread = gen ? 2.2 : 1.1;
      const k = [
        (kick?.[0] || 0) + ox * spread * (0.5 + rng()) + (rng() - 0.5) * 0.8,
        (kick?.[1] || 0) + (gen ? 1 + rng() * 1.5 : rng() * 0.6),
        (kick?.[2] || 0) + oz * spread * (0.5 + rng()) + (rng() - 0.5) * 0.8,
        (kick?.[3] || 0) + (rng() - 0.5) * 2.4,
        (kick?.[4] || 0) + (rng() - 0.5) * 1.2,
        (kick?.[5] || 0) + (rng() - 0.5) * 2.4
      ];
      const b = debris.spawn(piece, k);
      b.gen = gen;
    }
  }

  /** Os pedaços que bateram forte no chão neste passo se partem (e soltam pó). */
  function shatter() {
    for (const b of cracked) {
      if (b.done || debris.bodies.length >= crumble.max) continue;
      const loose = debris.toLoose(b);
      if (loose.voxels.length / 4 < 3) continue;
      b.done = true; // sai sem assentar: os pedaços novos tomam o lugar
      const v = b.vel;
      crumbleSpawn(loose, [v[0] * 0.5, Math.max(0, v[1]) * 0.3, v[2] * 0.5, 0, 0, 0], Math.max(2, Math.round(crumble.cell * 0.6)), (b.gen || 0) + 1, crumble.dust);
    }
    cracked.clear();
  }

  /** Multijogador, quem não é anfitrião: o mundo só muda pelo que o anfitrião manda. */
  const api = { passive: false };
  function step(dt) {
    if (api.passive) {
      world.changes.length = 0;
      return;
    }
    supportTimer -= dt;
    processChanges();
    supportCheck();
    fire.step(dt);
    water.step(dt);
    debris.step(dt);
    if (crumble) {
      if (cracked.size) shatter();
      for (const b of debris.bodies) if (b.hold > 0) b.hold -= dt;
    }
    processChanges();
  }

  /* ---------------- ações em metros (as magias usam) ---------------- */

  /** Explosão: raio e força; fire = chance de acender o que é inflamável em volta. */
  function blast(x, y, z, radius, power, opts = {}) {
    if (api.passive) return [];
    const out = destruction.explode(x * V, y * V, z * V, radius * V, power, opts);
    if (opts.fire) fire.igniteArea(x * V, y * V, z * V, radius * V + 1.5, opts.fire);
    if (opts.kick) pendingKick = opts.kick;
    supportCheck(true);
    return out;
  }
  /** Corte de a até b (metros), lâmina com meia-largura `half` (vetor em metros). */
  function slash(a, b, half, power, budget) {
    if (api.passive) return { removed: [], blocked: null, budget };
    // o corte é uma superfície: S² voxels finos para cada voxel de 0,5 m
    const res = destruction.cut([a[0] * V, a[1] * V, a[2] * V], [b[0] * V, b[1] * V, b[2] * V], [half[0] * V, half[1] * V, half[2] * V], power, budget == null ? budget : budget * S * S);
    if (budget != null && res.budget != null) res.budget /= S * S;
    return res;
  }
  function settleNow() {
    if (api.passive) return;
    supportCheck(true);
  }
  /** Água forte: apaga o fogo e leva o que for mole. */
  function flood(x, y, z, radius, power, pourSeconds = 0) {
    if (api.passive) return [];
    fire.extinguish(x * V, y * V, z * V, radius * V + 1);
    const out = power > 0 ? destruction.erode(x * V, y * V, z * V, radius * V, power, 'water') : [];
    if (pourSeconds > 0) {
      const cx = Math.floor(x * V),
        cy = Math.floor(y * V),
        cz = Math.floor(z * V);
      const r = Math.max(1, Math.round(radius * V * 0.6));
      for (let dz = -r; dz <= r; dz++)
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dz * dz > r * r) continue;
          // acha o chão logo abaixo e põe água em cima
          for (let k = 2; k >= -4; k--) {
            const yy = cy + k;
            if (SOLID[world.get(cx + dx, yy - 1, cz + dz)] && !SOLID[world.get(cx + dx, yy, cz + dz)]) {
              if (rng() < 0.5) water.pour(cx + dx, yy, cz + dz, pourSeconds * (0.6 + rng() * 0.6));
              break;
            }
          }
        }
    }
    supportCheck(true);
    return out;
  }
  /** Congela a água (vira gelo) e apaga o fogo numa esfera. */
  function freeze(x, y, z, radius) {
    if (api.passive) return 0;
    const cx = x * V,
      cy = y * V,
      cz = z * V,
      r = radius * V;
    fire.extinguish(cx, cy, cz, r + 1);
    let n = 0;
    for (let yy = Math.floor(cy - r); yy <= cy + r; yy++)
      for (let zz = Math.floor(cz - r); zz <= cz + r; zz++)
        for (let xx = Math.floor(cx - r); xx <= cx + r; xx++) {
          if ((xx + 0.5 - cx) ** 2 + (yy + 0.5 - cy) ** 2 + (zz + 0.5 - cz) ** 2 > r * r) continue;
          const m = world.get(xx, yy, zz);
          if (isWater(m)) {
            world.set(xx, yy, zz, M.ice);
            n++;
          } else if (PLANT[m] && rng() < 0.5) world.set(xx, yy, zz, AIR);
        }
    processChanges();
    return n;
  }
  /** Conjura voxels (lista em voxels) de um material. */
  function raise(list, m) {
    if (api.passive) return 0;
    const n = destruction.build(list, m);
    processChanges();
    return n;
  }
  /** Arranca uma bola de voxels (até a dureza `power`) e devolve o corpo (levitação). */
  function rip(x, y, z, radius, power) {
    if (api.passive) return null;
    const cx = x * V,
      cy = y * V,
      cz = z * V,
      r = radius * V;
    const voxels = [];
    const min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity];
    for (let yy = Math.floor(cy - r); yy <= cy + r; yy++)
      for (let zz = Math.floor(cz - r); zz <= cz + r; zz++)
        for (let xx = Math.floor(cx - r); xx <= cx + r; xx++) {
          if ((xx + 0.5 - cx) ** 2 + (yy + 0.5 - cy) ** 2 + (zz + 0.5 - cz) ** 2 > r * r) continue;
          const m = world.get(xx, yy, zz);
          if (!SOLID[m] || HARD[m] > power) continue;
          voxels.push(xx, yy, zz, m);
          min[0] = Math.min(min[0], xx);
          min[1] = Math.min(min[1], yy);
          min[2] = Math.min(min[2], zz);
          max[0] = Math.max(max[0], xx);
          max[1] = Math.max(max[1], yy);
          max[2] = Math.max(max[2], zz);
        }
    if (voxels.length < 12) return null;
    for (let i = 0; i < voxels.length; i += 4) {
      world.set(voxels[i], voxels[i + 1], voxels[i + 2], AIR);
      if (PLANT[world.get(voxels[i], voxels[i + 1] + 1, voxels[i + 2])]) world.set(voxels[i], voxels[i + 1] + 1, voxels[i + 2], AIR);
    }
    const body = debris.spawn({ voxels, min, max });
    supportCheck(true);
    return body;
  }
  /**
   * Reconstruir: devolve ao estado original os voxels que mudaram numa esfera (metros), de baixo para
   * cima e do centro para fora, no máximo `budget` por vez. Apaga o fogo ali. Devolve os voxels refeitos.
   */
  function restore(x, y, z, radius, budget) {
    if (api.passive || !world.originals) return [];
    if (budget != null) budget *= S * S * Math.min(S, 2); // volume (abaixo de 0,25 m, só a área: não trava o quadro)
    const cx = x * V,
      cy = y * V,
      cz = z * V,
      r = radius * V;
    fire.extinguish(cx, cy, cz, r + 1);
    const cand = [];
    for (let yy = Math.floor(cy - r); yy <= cy + r; yy++)
      for (let zz = Math.floor(cz - r); zz <= cz + r; zz++)
        for (let xx = Math.floor(cx - r); xx <= cx + r; xx++) {
          const d2 = (xx + 0.5 - cx) ** 2 + (yy + 0.5 - cy) ** 2 + (zz + 0.5 - cz) ** 2;
          if (d2 > r * r || !world.inside(xx, yy, zz)) continue;
          if (!world.changed((xx >> 5) + world.ncx * ((zz >> 5) + world.ncz * (yy >> 5)))) continue;
          const o = world.original(xx, yy, zz),
            cur = world.get(xx, yy, zz);
          if (o === cur || (isWater(o) && isWater(cur))) continue;
          cand.push([yy * 4 + d2 * 0.02, xx, yy, zz, o]);
        }
    cand.sort((a, b) => a[0] - b[0]);
    const done = [];
    for (const [, xx, yy, zz, o] of cand) {
      if (done.length >= budget) break;
      if (world.set(xx, yy, zz, o) >= 0) done.push([xx, yy, zz, o]);
    }
    processChanges();
    return done;
  }
  /** Voxel em metros. */
  const at = (x, y, z) => world.get(Math.floor(x * V), Math.floor(y * V), Math.floor(z * V));
  const solidAt = (x, y, z) => SOLID[at(x, y, z)] === 1;

  void FLOW0;
  void WATER;
  // fogo e água também só no anfitrião
  for (const [obj, names] of [
    [fire, ['ignite', 'igniteArea', 'extinguish']],
    [water, ['pour']],
    [destruction, ['remove']]
  ])
    for (const n of names) {
      const fn = obj[n];
      obj[n] = (...args) => (api.passive ? 0 : fn(...args));
    }
  return Object.assign(api, { world, destruction, fire, water, debris, step, blast, slash, flood, freeze, raise, rip, restore, settleNow, at, solidAt, processChanges });
}
