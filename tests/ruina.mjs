// Testes de Ruína Arcana (Node, sem navegador): mapas, malha, destruição (explosão, corte, apoio e
// pedaços que caem), fogo, água, física do bruxo, todas as magias, bots numa arena, as missões da
// história (com a reconstrução e os moradores), o voxel fino de 0,25 m e o save.
// Rodar: node tests/ruina.mjs
import { generateWorld } from '../src/shared/voxel/gen.js';
import { makeRng } from '../src/shared/voxel/noise.js';
import { createWorldSim } from '../src/shared/voxel/worldsim.js';
import { meshChunk } from '../src/shared/voxel/render/mesher.js';
import { createSim } from '../src/games/ruina-arcana/core/sim.js';
import { createMission, placeOf, ruinPlace } from '../src/games/ruina-arcana/core/mission.js';
import { createMatch } from '../src/games/ruina-arcana/core/match.js';
import { moveActor } from '../src/shared/voxel/physics.js';
import { createWizard, powerOf, applyDamage } from '../src/games/ruina-arcana/core/actors.js';
import { DARK_BODY } from '../src/games/ruina-arcana/config/creatures.js';
import { ARENAS, STORY_MAPS } from '../src/games/ruina-arcana/config/maps.js';
import { MISSIONS, CHAPTERS, missionOpen, nextMission, campaignMissions, villainRank } from '../src/games/ruina-arcana/config/story.js';
import { SPELLS, SCHOOL_IDS, DEFAULT_LOADOUT, DARK_LOADOUT } from '../src/games/ruina-arcana/config/spells.js';
import { M, VOXEL, SOLID, isWater, LOGS, setVoxelSize } from '../src/shared/voxel/materials.js';
import { levelInfo, xpForLevel, unlocked } from '../src/games/ruina-arcana/config/progression.js';
import { sanitize } from '../src/games/ruina-arcana/state.js';
import { rle, unrle } from '../src/games/ruina-arcana/net/sync.js';
import { outfitStats, sanitizeOutfit, DEFAULT_OUTFIT, PIECES } from '../src/games/ruina-arcana/config/outfit.js';
import { missionById } from '../src/games/ruina-arcana/config/story.js';

let failed = 0;
const ok = (condition, message) => {
  if (!condition) failed++;
  console.log(`${condition ? '  ✓' : '  ✘'} ${message}`);
};
const V = VOXEL;
const small = spec => ({ ...spec, size: [Math.min(spec.size[0], 320), spec.size[1], Math.min(spec.size[2], 320)] });

/* ---------------- mapas ---------------- */
console.log('Mapas');
const built = new Map();
for (const spec of [...ARENAS, ...Object.values(STORY_MAPS)]) {
  const t0 = performance.now();
  const { world, info } = generateWorld({ ...spec, detailed: true });
  const ms = performance.now() - t0;
  built.set(spec.id, { world, info, spec });
  const p = info.places;
  const want = ['villages', 'towns', 'castles', 'camps', 'ruins', 'towers', 'bases'].filter(k => (spec[k] || []).length);
  const missing = want.filter(k => p[k].length < spec[k].length);
  ok(!missing.length && info.spawns.length >= 4, `${spec.id}: ${spec.size[0]}×${spec.size[2]} em ${Math.round(ms)} ms, lugares ${want.map(k => k + ' ' + p[k].length).join(', ')}${missing.length ? ' — faltou ' + missing.join(', ') : ''}`);
}
ok(built.get('pedravale').info.places.bridges.length > 0, 'Pedravale tem a ponte do rio (missão 1-3)');
{
  // a capital: quarteirões em grade, catedral e mercados
  const town = built.get('valmira').info.places.towns[0];
  const houses = town.buildings.filter(b => ['townhouse', 'tavern', 'forge', 'bakery'].includes(b.kind)).length;
  const churches = town.buildings.filter(b => b.kind === 'church');
  const rings = built.get('rocaferro').info.places.towns[0].buildings.filter(b => ['townhouse', 'tavern', 'forge', 'bakery'].includes(b.kind)).length;
  ok(town.capital && houses >= 80 && churches.some(b => b.cathedral) && churches.length >= 2 && town.buildings.filter(b => b.kind === 'well').length >= 3, `Valmira, a capital: ${houses} sobrados (Rocaferro tem ${rings}), catedral, igreja de bairro e ${town.buildings.filter(b => b.kind === 'well').length} praças`);
}
{
  // o mesmo mapa sai igual (multijogador manda só a semente)
  const a = generateWorld(small(ARENAS[0])).world,
    b = generateWorld(small(ARENAS[0])).world;
  let same = true;
  for (let i = 0; i < a.chunks.length && same; i++) {
    const x = a.chunks[i],
      y = b.chunks[i];
    if (!x !== !y || (x && x.some((v, k) => v !== y[k]))) same = false;
  }
  ok(same, 'mesma semente → mesmo mapa, voxel a voxel');
}

/* ---------------- malha ---------------- */
console.log('Malha');
{
  const { world } = built.get('vale');
  const pad = new Uint8Array(34 ** 3);
  let tris = 0,
    water = 0,
    bad = 0,
    n = 0;
  for (let ci = 0; ci < world.chunks.length; ci += 7) {
    if (world.chunkEmpty(ci)) continue;
    const cx = ci % world.ncx,
      r = (ci - cx) / world.ncx,
      cz = r % world.ncz,
      cy = (r - cz) / world.ncz;
    const out = meshChunk(world.padded(cx, cy, cz, pad));
    n++;
    if (out.solid) {
      tris += out.solid.idx.length / 3;
      for (const i of out.solid.idx) if (i >= out.solid.pos.length / 3) bad++;
    }
    if (out.water) water += out.water.idx.length / 3;
  }
  ok(n > 20 && tris > 1000 && !bad, `${n} pedaços: ${tris} triângulos de terreno, ${water} de água, índices válidos`);
}

/* ---------------- destruição ---------------- */
console.log('Destruição');
{
  const { world, info } = generateWorld({ seed: 77, size: [256, 112, 256], water: 30, mountains: 0.3, rivers: 1, forest: 0.7, villages: [{ at: [0.5, 0.5], houses: 6 }] });
  let settled = 0;
  const ws = createWorldSim(world, makeRng(1), { bodySettle: () => settled++ });
  // árvore: corta o tronco → cai inteira (com a copa)
  let tree = null;
  for (let z = 40; z < 220 && !tree; z++)
    for (let x = 40; x < 220 && !tree; x++) {
      const g = info.top[x + info.W * z];
      if (!LOGS[world.get(x, g + 1, z)] || !LOGS[world.get(x, g + 6, z)] || LOGS[world.get(x + 1, g + 1, z)] || LOGS[world.get(x, g + 1, z + 1)]) continue;
      // árvore isolada (sem outro tronco perto segurando a copa)
      let alone = true;
      for (let dz = -12; dz <= 12 && alone; dz++)
        for (let dx = -12; dx <= 12 && alone; dx++) if ((dx || dz) && Math.abs(dx) + Math.abs(dz) > 1 && LOGS[world.get(x + dx, g + 1, z + dz)]) alone = false;
      if (alone) tree = [x, g + 1, z];
    }
  ws.destruction.remove(tree[0], tree[1] + 2, tree[2]);
  ws.settleNow();
  const body = ws.debris.bodies[0];
  const leafy = body && Array.from(body.grid).some(m => m === M.leaves || m === M.pine || m === M.autumn);
  ok(body && body.count > 8 && leafy, `tronco cortado: a árvore se solta (${body?.count} voxels, com folhas)`);
  for (let i = 0; i < 60 * 10 && ws.debris.bodies.length; i++) ws.step(1 / 60);
  ok(!ws.debris.bodies.length && settled >= 1, 'a árvore cai, para e volta para a grade (dá para queimar depois)');
  // explosão numa casa
  const h = info.places.villages[0].buildings.find(b => b.kind === 'house');
  const before = countSolid(world, h);
  const out = ws.blast((h.x + h.w / 2) * V, (h.y + 3) * V, (h.z + h.d / 2) * V, 3.5, 6, { fire: 0.8 });
  ok(out.length > 100 && countSolid(world, h) < before * 0.8, `explosão arranca ${out.length} voxels da casa`);
  ok(ws.fire.burning.size > 0, `a explosão acende ${ws.fire.burning.size} voxels`);
  for (let i = 0; i < 60 * 15; i++) ws.step(1 / 60);
  ok(world.changes.length === 0, 'o fogo queima sozinho e as mudanças são consumidas a cada passo');
  // rocha-mãe não sai
  const g = info.top[60 + info.W * 60];
  ws.blast(30, (g - 18) * V, 30, 3, 99);
  ok(world.get(60, g - 20, 60) === M.bedrock, 'a rocha-mãe não quebra');
  // corte: lâmina tira madeira mas para na pedra
  const cut = ws.slash([10, (g + 3) * V, 10], [20, (g + 3) * V, 10], [0, 0, 0.8], 0.5, 50);
  ok(cut.removed.every(([, , , m]) => m === M.tallgrass || m === M.flowers || m === M.leaves || m === M.crop || m === M.bush || m === M.pine || m === M.autumn), 'lâmina fraca só corta folha e mato');
  // água: buraco na beira do rio enche
  const river = info.rivers[0];
  let hole = null;
  for (let k = 4; k < river.pts.length - 4 && !hole; k++) {
    const [px, pz] = river.pts[k];
    for (let d = river.half + 2; d < river.half + 12 && !hole; d++) {
      const x = Math.round(px + d),
        z = Math.round(pz);
      if (x > 4 && x < 250 && z > 4 && z < 250 && !isWater(world.get(x, info.waterY, z)) && SOLID[world.get(x, info.waterY, z)] && isWater(world.get(x - 3, info.waterY, z))) hole = [x, z];
    }
  }
  if (hole) {
    ws.blast(hole[0] * V, info.waterY * V, hole[1] * V, 2.5, 9);
    for (let i = 0; i < 60 * 12; i++) ws.step(1 / 60);
    let wet = 0;
    for (let z = hole[1] - 5; z <= hole[1] + 5; z++) for (let x = hole[0] - 5; x <= hole[0] + 5; x++) for (let y = info.waterY - 6; y <= info.waterY; y++) if (isWater(world.get(x, y, z))) wet++;
    ok(wet > 10, `cratera na beira do rio enche de água (${wet} voxels)`);
  } else ok(true, '(sem beira de rio adequada neste mapa)');
  // Reconstruir: o que a explosão tirou volta
  {
    const before2 = countSolid(world, h);
    ws.restore((h.x + h.w / 2) * V, (h.y + 3) * V, (h.z + h.d / 2) * V, 6, 100000);
    ok(countSolid(world, h) > before2 && world.originals.size > 0, `Reconstruir devolve os voxels originais (${before2} → ${countSolid(world, h)})`);
  }
  // gelo
  const n = ws.freeze(river.pts[8][0] * V, (info.waterY + 0.5) * V, river.pts[8][1] * V, 3);
  ok(n > 5, `estaca de gelo congela ${n} voxels de água`);
}
function countSolid(world, b) {
  let n = 0;
  for (let y = b.y; y < b.y + 20; y++) for (let z = b.z; z < b.z + b.d; z++) for (let x = b.x; x < b.x + b.w; x++) if (SOLID[world.get(x, y, z)]) n++;
  return n;
}

{
  // desmoronar (o Ruína liga): sem o térreo, o andar de cima cai em pedaços, não inteiro; árvore cai inteira
  const { world, info } = generateWorld({ seed: 78, size: [256, 112, 256], water: 30, mountains: 0.3, rivers: 1, forest: 0.7, villages: [{ at: [0.5, 0.5], houses: 6 }] });
  let settled = 0;
  const ws = createWorldSim(world, makeRng(2), { bodySettle: () => settled++ }, { crumble: {} });
  const h = info.places.villages[0].buildings.find(b => b.kind === 'house');
  const y0 = Math.floor(h.y) + 1;
  for (let y = y0; y < y0 + 3; y++) for (let z = h.z - 3; z <= h.z + h.d + 3; z++) for (let x = h.x - 3; x <= h.x + h.w + 3; x++) if (SOLID[world.get(x, y, z)]) world.set(x, y, z, 0);
  ws.settleNow();
  const pieces = ws.debris.bodies.length;
  for (let i = 0; i < 60 * 9; i++) ws.step(1 / 60);
  const broke = ws.debris.spawned - pieces;
  ok(pieces >= 6 && broke > 0 && !ws.debris.bodies.length && settled >= pieces / 2, `sem o térreo, a casa desmorona em ${pieces} pedaços (${broke} lascas a mais quando batem no chão) e tudo assenta como entulho`);
  // árvore isolada: corta o tronco
  let tree = null;
  for (let z = 40; z < 220 && !tree; z++)
    for (let x = 40; x < 220 && !tree; x++) {
      const g = info.top[x + info.W * z];
      if (!LOGS[world.get(x, g + 1, z)] || !LOGS[world.get(x, g + 6, z)] || LOGS[world.get(x + 1, g + 1, z)] || LOGS[world.get(x, g + 1, z + 1)]) continue;
      let alone = true;
      for (let dz = -12; dz <= 12 && alone; dz++)
        for (let dx = -12; dx <= 12 && alone; dx++) if ((dx || dz) && Math.abs(dx) + Math.abs(dz) > 1 && LOGS[world.get(x + dx, g + 1, z + dz)]) alone = false;
      if (alone) tree = [x, g + 1, z];
    }
  ws.destruction.remove(tree[0], tree[1] + 2, tree[2]);
  ws.settleNow();
  ok(ws.debris.bodies.length === 1 && ws.debris.bodies[0].whole, `com o desmoronar ligado, a árvore cortada ainda cai inteira (${ws.debris.bodies[0]?.count} voxels)`);
}

/* ---------------- física ---------------- */
console.log('Física');
{
  const { world, info } = built.get('vale');
  const a = createWizard({});
  const sp = info.spawns[0];
  a.x = sp.x * V + 0.25;
  a.z = sp.z * V + 0.25;
  a.y = sp.y * V + 2;
  for (let i = 0; i < 120; i++) moveActor(world, a, 1 / 60);
  ok(a.onGround && Math.abs(a.y - Math.round(a.y / V) * V) < 0.01, 'o bruxo cai e fica em pé no chão');
  // anda: sobe degraus de um voxel sozinho
  const y0 = a.y;
  let maxDy = 0;
  for (let i = 0; i < 600; i++) {
    a.vx = 4.8;
    moveActor(world, a, 1 / 60);
    maxDy = Math.max(maxDy, Math.abs(a.y - y0));
  }
  ok(Math.abs(a.x - (sp.x * V + 0.25)) > 10, `anda pelo terreno (${(a.x - sp.x * V).toFixed(1)} m, desnível ${maxDy.toFixed(1)} m)`);
}

/* ---------------- magias ---------------- */
console.log('Magias');
{
  const { world, info } = generateWorld(small(ARENAS[0]));
  const sim = createSim({ world, info, rng: makeRng(3), rules: { difficulty: 'normal' } });
  const sp = info.spawns[0];
  const me = sim.spawnWizard({ name: 'teste', team: 0, levels: Object.fromEntries(SCHOOL_IDS.map(s => [s, 100])), local: true }, sp.x * V, sp.y * V + 1, sp.z * V);
  sim.player = me;
  const errors = [];
  let hits = 0;
  for (const s of SPELLS) {
    // um inimigo à frente para cada magia
    const foe = sim.spawnCreature('guerreiro', me.x, me.y + 1, me.z - 9, { team: 1 });
    me.yaw = me.input.yaw = 0;
    me.mana = me.maxMana;
    me.cds = {};
    me.alive = true;
    me.hp = me.maxHp;
    me.input.aim = [foe.x, foe.y + 1, foe.z];
    me.spells[0] = s.id;
    me.slot = 0;
    const hp0 = foe.hp;
    try {
      me.input.castStart = true;
      me.input.cast = true;
      for (let i = 0; i < 90; i++) {
        me.input.aim = [foe.x, foe.y + 1, foe.z];
        me.input.yaw = Math.atan2(-(foe.x - me.x), -(foe.z - me.z));
        sim.step(1 / 60);
      }
      me.input.cast = false;
      for (let i = 0; i < 60; i++) sim.step(1 / 60);
    } catch (e) {
      errors.push(`${s.id}: ${e.message}`);
    }
    if (foe.hp < hp0 || !foe.alive) hits++;
    sim.remove(foe);
    for (const a of sim.actors.slice()) if (a !== me) sim.remove(a);
    sim.effects.length = 0;
    sim.projectiles.length = 0;
  }
  ok(!errors.length, `as ${SPELLS.length} magias conjuram sem erro${errors.length ? ': ' + errors.join('; ') : ''}`);
  ok(hits >= 24, `${hits} magias machucam o guerreiro à frente`);
}
{
  // magias novas: cada uma faz o que promete (num mundo novo, sem as crateras do teste de cima)
  const { world, info } = generateWorld(small(ARENAS[0]));
  const sim = createSim({ world, info, rng: makeRng(11), rules: { difficulty: 'normal' } });
  const sp = info.spawns[0];
  const me = sim.spawnWizard({ name: 'teste', team: 0, levels: Object.fromEntries(SCHOOL_IDS.map(s => [s, 100])), local: true }, sp.x * V, sp.y * V + 1, sp.z * V);
  sim.player = me;
  for (let i = 0; i < 60; i++) sim.step(1 / 60);
  const reset = () => {
    for (const a of sim.actors.slice()) if (a !== me) sim.remove(a);
    sim.effects.length = 0;
    sim.projectiles.length = 0;
    me.mana = me.maxMana = 1e4;
    me.cds = {};
    me.st.stun = me.st.silence = 0;
  };
  const castAt = (id, p) => {
    me.cds = {};
    me.yaw = me.input.yaw = Math.atan2(-(p[0] - me.x), -(p[2] - me.z));
    me.input.aim = p;
    sim.cast(me, id);
  };
  const run = n => {
    for (let i = 0; i < n; i++) sim.step(1 / 60);
  };
  reset();
  {
    // reflexo: a flecha volta para o arqueiro
    const archer = sim.spawnCreature('arqueiro', me.x, me.y + 0.3, me.z - 5, { team: 1 });
    archer.st.stun = 99;
    run(20);
    castAt('reflexo', [me.x, me.y, me.z]);
    const o = [archer.x, archer.y + 1.4, archer.z],
      t = [me.x, me.y + 1, me.z];
    const L = Math.hypot(t[0] - o[0], t[1] - o[1], t[2] - o[2]);
    sim.projectiles.push({ id: 99999, type: 'arrow', spell: { id: 'flecha', color: 0 }, owner: archer.id, team: 1, pos: o, vel: [((t[0] - o[0]) / L) * 40, ((t[1] - o[1]) / L) * 40, ((t[2] - o[2]) / L) * 40], grav: 0, life: 3, rad: 0.12, dmg: 12 });
    const hp0 = archer.hp,
      me0 = me.hp;
    run(60);
    ok(me.hp === me0 && archer.hp < hp0, `Reflexo: a flecha volta e acerta quem atirou (${Math.round(hp0 - archer.hp)} de dano nele)`);
  }
  reset();
  {
    // runa: arma, espera, explode quando o ladrão chega
    const g = [me.x, me.y, me.z - 8];
    castAt('runa', g);
    run(60);
    const armed = sim.effects.some(e => e.type === 'rune');
    const thief = sim.spawnCreature('ladrao', g[0] + 1, g[1] + 0.5, g[2], { team: 1 });
    thief.st.stun = 99;
    const hp0 = thief.hp;
    run(30);
    ok(armed && !sim.effects.some(e => e.type === 'rune') && (thief.hp < hp0 || !thief.alive), 'Runa Explosiva: fica no chão e explode quando o inimigo pisa perto');
  }
  reset();
  {
    // encanto: o guerreiro muda de lado e volta depois
    const foe = sim.spawnCreature('guerreiro', me.x, me.y + 0.5, me.z - 8, { team: 1 });
    foe.st.stun = 99;
    castAt('encanto', [foe.x, foe.y + 1, foe.z]);
    run(40);
    const charmed = foe.team === me.team;
    foe.charm && (foe.charm.t = 0.01);
    run(5);
    ok(charmed && foe.team === 1, 'Encantar: o inimigo passa para o seu lado e volta quando acaba');
  }
  reset();
  {
    // troca: o bruxo e o guerreiro trocam de lugar
    const foe = sim.spawnCreature('guerreiro', me.x + 3, me.y + 0.5, me.z - 15, { team: 1 });
    run(30);
    const [mx, mz, fx, fz] = [me.x, me.z, foe.x, foe.z];
    castAt('troca', [foe.x, foe.y + 1, foe.z]);
    ok(Math.hypot(me.x - fx, me.z - fz) < 1 && Math.hypot(foe.x - mx, foe.z - mz) < 1, 'Troca: o bruxo e o alvo trocam de lugar');
  }
  reset();
  {
    // portal: entrada, saída e quem pisa sai do outro lado
    const a0 = [me.x, me.y, me.z],
      b0 = [me.x + 12, me.y, me.z - 12];
    castAt('portal', [a0[0], a0[1] - 0.5, a0[2]]);
    castAt('portal', [b0[0], b0[1] - 0.5, b0[2]]);
    const e = sim.effects.find(x => x.type === 'portal');
    sim.place(me, e.a[0], e.a[1] + 0.2, e.a[2]);
    run(10);
    ok(e && e.b && Math.hypot(me.x - e.b[0], me.z - e.b[2]) < 1.5, 'Portal: quem pisa na entrada sai na saída');
  }
  reset();
  {
    // raízes: o guerreiro não sai do lugar
    const foe = sim.spawnCreature('guerreiro', me.x, me.y + 0.5, me.z - 10, { team: 1 });
    run(30);
    castAt('raizes', [foe.x, foe.y, foe.z]);
    const [x0, z0] = [foe.x, foe.z];
    run(90);
    ok(foe.st.root > 0 && Math.hypot(foe.x - x0, foe.z - z0) < 0.3, `Raízes: o guerreiro fica preso (${Math.hypot(foe.x - x0, foe.z - z0).toFixed(2)} m)`);
  }
  reset();
}

/* ---------------- bots ---------------- */
console.log('Artes das Trevas');
{
  const { world, info } = generateWorld(small(ARENAS[0]));
  const sim = createSim({ world, info, rng: makeRng(13), rules: { difficulty: 'normal' } });
  const sp = info.spawns[0];
  const me = sim.spawnWizard({ name: 'Tenébrio', team: 0, levels: Object.fromEntries(SCHOOL_IDS.map(s => [s, 100])), local: true }, sp.x * V, sp.y * V + 1, sp.z * V);
  sim.player = me;
  const step = n => {
    for (let i = 0; i < n; i++) sim.step(1 / 60);
  };
  const clear = () => {
    for (const a of sim.actors.slice()) if (a !== me) sim.remove(a);
    sim.effects.length = 0;
    sim.projectiles.length = 0;
  };
  const castAt = (id, foe, frames = 30) => {
    me.mana = me.maxMana;
    me.cds = {};
    me.spells[0] = id;
    me.slot = 0;
    me.input.aim = foe ? [foe.x, foe.y + 1, foe.z] : [me.x, me.y + 1, me.z - 10];
    if (foe) me.input.yaw = me.yaw = Math.atan2(-(foe.x - me.x), -(foe.z - me.z));
    me.input.castStart = true;
    me.input.cast = true;
    for (let i = 0; i < frames; i++) {
      if (foe) me.input.aim = [foe.x, foe.y + 1, foe.z];
      sim.step(1 / 60);
    }
    me.input.cast = false;
    step(5);
  };
  const ahead = (kind, d = 10, dx = 0) => sim.spawnCreature(kind, me.x + dx, me.y + 1, me.z - d, { team: 1 });

  let foe = ahead('cavaleiro', 12);
  castAt('nex', foe, 4);
  const knightDown = !foe.alive;
  clear();
  const boss = ahead('rodrigo', 12);
  castAt('nex', boss, 4);
  ok(knightDown && boss.alive && boss.hp < boss.maxHp, `Maldição do Fim: o cavaleiro cai na hora; o chefe só perde vida (${Math.round(boss.hp)}/${boss.maxHp})`);
  clear();

  me.hp = 40;
  foe = ahead('guerreiro', 10);
  castAt('dreno', foe, 4);
  ok(foe.hp < foe.maxHp && me.hp > 50, `Dreno de Vida: o dano volta como cura (vida ${Math.round(me.hp)})`);
  clear();
  me.hp = me.maxHp;

  castAt('pacto', null, 2);
  sim.damage(me, 500, { type: 'magic' });
  const held = me.alive && me.hp >= 1;
  me.st.undying = 0;
  me.hp = me.maxHp;
  ok(held, 'Pacto das Cinzas: 500 de dano e a vida para em 1');

  castAt('mortos', null, 4);
  const servos = sim.actors.filter(a => a.kind === 'servo' && a.alive && a.team === me.team);
  ok(servos.length === 3 && servos.every(a => a.life > 0), `Erguer os Mortos: ${servos.length} servos de cinza do lado de Tenébrio`);
  clear();

  foe = ahead('guerreiro', 8);
  castAt('lacero', foe, 30);
  const bleeding = foe.st.bleed > 0,
    hpCut = foe.hp;
  step(60);
  ok(bleeding && foe.hp < hpCut, `Maldição Dilacerante: o corte sangra (${Math.round(hpCut)} → ${Math.round(foe.hp)} em 1 s)`);
  clear();

  const crowd = [-4, 0, 4].map(dx => ahead('guerreiro', 10, dx));
  castAt('sol_negro', null, 2);
  ok(crowd.every(a => a.st.fear > 0 && a.st.dread > 0), 'Sol Negro: quem está perto foge e fica fraco');
  clear();

  foe = ahead('guerreiro', 10);
  castAt('submissao', foe, 40);
  ok(foe.team === me.team && foe.charm?.t > 60, 'Maldição da Submissão: o guerreiro passa a servir Tenébrio');
  clear();

  foe = ahead('guerreiro', 10);
  castAt('trevas', foe, 40);
  ok(foe.st.blind > 0, 'Nuvem de Trevas: quem está dentro não enxerga');
  clear();

  // o corpo de Tenébrio: anos de feitiços no próprio corpo
  {
    const lv = Object.fromEntries(SCHOOL_IDS.map(s => [s, 60]));
    const plain = createWizard({ levels: lv }),
      dark = createWizard({ levels: lv, body: DARK_BODY });
    const hit = a => applyDamage(a, 100, { type: 'magic' });
    const nex = SPELLS.find(s => s.id === 'nex');
    ok(dark.maxHp === Math.round(plain.maxHp * 3) && dark.maxMana === Math.round(plain.maxMana * 2) && hit(dark) < hit(plain) * 0.6 && powerOf(dark, nex) > powerOf(plain, nex) * 1.29 && dark.speedMul > plain.speedMul, `o corpo de Tenébrio: ${dark.maxHp} de vida (um bruxo igual tem ${plain.maxHp}), ${dark.maxMana} de mana, leva 55% do dano e bate 30% mais forte`);
    const lord = sim.spawnWizard({ name: 'Tenébrio', team: 0, levels: lv, body: DARK_BODY }, me.x + 30, me.y + 1, me.z);
    lord.mana = lord.maxMana;
    lord.input.aim = [lord.x, lord.y + 1, lord.z - 10];
    lord.spells[0] = 'lacero';
    lord.slot = 0;
    lord.input.castStart = true;
    step(1);
    ok(Math.abs(lord.cds.lacero - SPELLS.find(s => s.id === 'lacero').cd * 0.7) < 0.05, 'e as recargas dele são 30% mais curtas');
    const crowd = Array.from({ length: 8 }, (_, i) => sim.spawnCreature('guerreiro', lord.x - 4 + i, lord.y + 1, lord.z - 6, { team: 1 }));
    sim.damage(crowd[0], 9999, { from: lord, type: 'magic' });
    const fled = crowd.filter(a => a.alive && a.st.fear > 0).length;
    ok(fled > 0, `quem cai perto de Tenébrio faz os outros fugirem (${fled} de 7)`);
    sim.remove(lord);
    clear();
  }

  ok(SCHOOL_IDS.every(s => SPELLS.filter(x => x.dark && x.school === s).length === 7), `as Artes das Trevas: sete por escola (${SPELLS.filter(s => s.dark).length})`);
  ok(SPELLS.every(s => s.inc && s.inc.length > 2) && new Set(SPELLS.map(s => s.inc)).size === SPELLS.length, `todo feitiço tem o seu encantamento (${SPELLS.length}, nenhum repetido)`);
}

{
  // as maldições novas, num mundo só delas (as que cavam o chão por último)
  const { world, info } = generateWorld(small(ARENAS[0]));
  const sim = createSim({ world, info, rng: makeRng(17), rules: { difficulty: 'normal' } });
  const sp = info.spawns[0];
  const me = sim.spawnWizard({ name: 'Tenébrio', team: 0, levels: Object.fromEntries(SCHOOL_IDS.map(s => [s, 100])), local: true }, sp.x * V, sp.y * V + 1, sp.z * V);
  sim.player = me;
  const step = n => {
    for (let i = 0; i < n; i++) sim.step(1 / 60);
  };
  const clear = () => {
    for (const a of sim.actors.slice()) if (a !== me) sim.remove(a);
    sim.effects.length = 0;
    sim.projectiles.length = 0;
  };
  const castAt = (id, foe, frames = 30) => {
    me.mana = me.maxMana;
    me.cds = {};
    me.spells[0] = id;
    me.slot = 0;
    me.input.aim = foe ? [foe.x, foe.y + 1, foe.z] : [me.x, me.y + 1, me.z - 10];
    if (foe) me.input.yaw = me.yaw = Math.atan2(-(foe.x - me.x), -(foe.z - me.z));
    me.input.castStart = true;
    me.input.cast = true;
    for (let i = 0; i < frames; i++) {
      if (foe) me.input.aim = [foe.x, foe.y + 1, foe.z];
      sim.step(1 / 60);
    }
    me.input.cast = false;
    step(5);
  };
  const ahead = (kind, d = 10, dx = 0) => sim.spawnCreature(kind, me.x + dx, me.y + 1, me.z - d, { team: 1 });
  step(30);
  let foe;
  const castRaw = id => {
    me.cds = {};
    me.spells[0] = id;
    me.slot = 0;
    me.input.castStart = true;
    me.input.cast = true;
    step(2);
    me.input.cast = false;
    step(2);
  };
  const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  me.hp = me.maxHp;

  foe = ahead('guerreiro', 10);
  castAt('ossos', foe, 30);
  ok(foe.st.root > 0 && foe.st.slow > 0 && foe.hp < foe.maxHp, 'Maldição Quebra-Ossos: preso no lugar e depois lento');
  clear();

  const row = [0, 3, 6].map(dx => ahead('guerreiro', 10, dx));
  castAt('relampago_negro', row[0], 2);
  const lost = row.map(a => a.maxHp - a.hp);
  ok(lost.every(x => x > 0) && lost[2] > lost[0] * 0.9, `Relâmpago Negro: pula pelos três sem enfraquecer (${lost.map(Math.round).join(', ')})`);
  clear();

  foe = ahead('guerreiro', 10);
  castAt('murchar', foe, 20);
  ok(foe.st.bleed > 0 && foe.st.slow > 0, 'Maldição Murchadora: apodrece por dentro e fica lento');
  clear();

  foe = ahead('guerreiro', 20);
  castAt('correntes', foe, 4);
  const pulled = near(foe, me);
  clear();
  const chief = ahead('rodrigo', 16);
  castAt('correntes', chief, 4);
  ok(pulled < 3 && near(chief, me) > 10, `Corrente Negra: arrasta o guerreiro até os pés (${pulled.toFixed(1)} m); o chefe só tropeça`);
  clear();

  foe = ahead('mago', 12);
  castAt('sufocar', foe, 30);
  ok(foe.st.silence > 0 && foe.st.bleed > 0, 'Maldição Sufocante: o mago fica sem conjurar e perde vida');
  clear();


  castAt('caes', null, 4);
  ok(sim.actors.filter(a => a.kind === 'caoNegro' && a.team === me.team).length === 2, 'Cães das Sombras: dois cães negros do lado de Tenébrio');
  clear();

  castAt('sombra', null, 4);
  const shadow = sim.actors.find(a => a.kind === 'sombra');
  ok(shadow && shadow.team === me.team && shadow.spells.includes('lacero'), 'Sombra Viva: a sombra de Tenébrio luta com as maldições dele');
  clear();

  castAt('espectros', null, 4);
  ok(sim.actors.filter(a => a.kind === 'espectro' && a.team === me.team).length === 2, 'Espectros Famintos: dois espectros do lado de Tenébrio');
  clear();

  me.hp = me.maxHp;
  me.mana = 10;
  castRaw('sangue');
  ok(me.hp < me.maxHp - 25 && me.mana > 100, `Sangue por Magia: vida por mana (vida ${Math.round(me.hp)}, mana ${Math.round(me.mana)})`);
  me.hp = me.maxHp;

  castAt('mortos', null, 4);
  me.hp = 40;
  me.mana = me.maxMana;
  castRaw('sacrificio');
  ok(sim.actors.filter(a => a.kind === 'servo' && a.alive).length === 2 && me.hp > 100, `Sacrifício: um servo vira cinza e a vida dele passa para Tenébrio (vida ${Math.round(me.hp)})`);
  clear();

  const ring = [-4, 0, 4].map(dx => ahead('guerreiro', 5, dx));
  me.hp = 40;
  castAt('colheita', null, 2);
  ok(ring.every(a => a.hp < a.maxHp) && me.hp > 70, `Colheita de Almas: tira de cada um e cura Tenébrio (vida ${Math.round(me.hp)})`);
  clear();
  me.hp = me.maxHp;

  foe = ahead('guerreiro', 6);
  const friend = sim.spawnCreature('guerreiro', me.x + 1.5, me.y + 1, me.z - 6, { team: me.team });
  foe.st.stun = friend.st.stun = 5;
  friend.hp = 30;
  castAt('profano', foe, 60);
  ok(foe.hp < foe.maxHp && foe.st.slow > 0 && friend.hp > 30, 'Círculo Profano: o inimigo apodrece e o aliado se cura');
  clear();

  castRaw('filacterio');
  const stone = [me.x, me.z];
  sim.place(me, me.x + 15, me.y + 1, me.z + 10);
  sim.damage(me, 99999, { type: 'magic' });
  ok(me.alive && me.hp === me.maxHp && Math.hypot(me.x - stone[0], me.z - stone[1]) < 1.5 && !(me.st.phyl > 0), 'Filactério: Tenébrio cai longe e levanta junto da pedra, com a vida cheia');

  const mad = ahead('guerreiro', 10),
    buddy = ahead('guerreiro', 10, 2);
  castAt('loucura', mad, 20);
  ok(mad.st.frenzy > 0, 'Maldição da Loucura: o guerreiro enlouquece e ataca quem estiver perto');
  clear();

  foe = ahead('mago', 10);
  foe.mana = foe.maxMana;
  castAt('desespero', foe, 30);
  ok(foe.st.dread > 0 && foe.st.slow > 0 && foe.mana < foe.maxMana * 0.65, 'Maldição do Desespero: leva mais dano, anda arrastado e perde mana');
  clear();

  const nap = [-2, 0, 2].map(dx => ahead('guerreiro', 12, dx));
  castAt('sono', nap[1], 2);
  const slept = nap.every(a => a.st.sleep > 0 && a.st.stun > 0);
  sim.damage(nap[0], 5, { from: me, type: 'magic' });
  ok(slept && nap[0].st.stun === 0 && nap[1].st.sleep > 0, 'Sono da Morte: os três dormem; quem leva dano acorda');
  clear();

  foe = ahead('cavaleiro', 10);
  castAt('traidor', foe, 30);
  ok(sim.actors.some(a => a.kind === 'cavaleiro' && a.team === me.team && a.shade && a.life > 0), 'Espelho Traidor: uma cópia de sombra do cavaleiro luta por Tenébrio');
  clear();

  // pedaço arremessado pela levitação: quebra o que acerta conforme o material (pedra arromba pedra)
  const throwAt = (mat, dx) => {
    const wz = Math.floor((me.z - 9) / V),
      wx0 = Math.floor((me.x + dx - 2) / V),
      wx1 = Math.floor((me.x + dx + 2) / V);
    const g = world.top(Math.floor((me.x + dx) / V), wz) + 1;
    const wall = [];
    for (let y = g; y < g + Math.round(3 / V); y++) for (let x = wx0; x <= wx1; x++) for (let z = wz; z < wz + 2; z++) {
      world.set(x, y, z, M.cobble);
      wall.push([x, y, z]);
    }
    sim.ws.settleNow();
    const n = Math.max(2, Math.round(1 / V));
    const bx = Math.floor((me.x + dx) / V) - (n >> 1),
      by = g + Math.round(0.8 / V),
      bz = wz + Math.round(3.5 / V);
    const voxels = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) voxels.push(bx + i, by + j, bz + k, mat);
    const body = sim.ws.debris.spawn({ voxels, min: [bx, by, bz], max: [bx + n - 1, by + n - 1, bz + n - 1] });
    body.vel = [0, 1, -28];
    body.thrownBy = me.id;
    step(40);
    const broke = wall.filter(([x, y, z]) => world.get(x, y, z) !== M.cobble).length;
    for (const [x, y, z] of wall) world.set(x, y, z, 0);
    sim.ws.settleNow();
    step(240);
    clear();
    return broke;
  };
  const byStone = throwAt(M.stone, -8),
    byWood = throwAt(M.planks, 8);
  ok(byStone > 10 && byStone > byWood * 2, `Levitação: pedra arremessada arromba o muro de pedra (${byStone} voxels); tábua do mesmo tamanho, bem menos (${byWood})`);

  foe = ahead('guerreiro', 10);
  const c0 = [foe.x, foe.z];
  castAt('gaiola', foe, 4);
  const cg = sim.effects.find(e => e.type === 'conjured' && e.mat === M.bone);
  const bones = cg ? cg.voxels.filter(([x, y, z]) => world.get(x, y, z) === M.bone).length : 0;
  step(150);
  const inside = Math.hypot(foe.x - c0[0], foe.z - c0[1]);
  if (cg) cg.t = 0; // desfaz a gaiola antes do próximo teste
  step(2);
  ok(bones > 60 && inside < 1.5 && !cg?.voxels.some(([x, y, z]) => world.get(x, y, z) === M.bone), `Gaiola de Ossos: ${bones} voxels de osso, o guerreiro não sai (${inside.toFixed(1)} m do meio) e ela se desfaz`);
  clear();

  foe = ahead('guerreiro', 8);
  const from = [me.x, me.z];
  castAt('fumaca', foe, 2);
  const flew = Math.hypot(me.x - from[0], me.z - from[1]);
  ok(flew > 8 && foe.st.blind > 0 && foe.hp < foe.maxHp, `Voo de Fumaça Negra: atravessa o guerreiro (${flew.toFixed(1)} m), que leva dano e fica cego`);
  sim.place(me, sp.x * V, sp.y * V + 1, sp.z * V);
  step(30);
  clear();

  foe = ahead('guerreiro', 8);
  castAt('serpente', foe, 120);
  ok(!foe.alive || (foe.hp < foe.maxHp && foe.st.burn > 0), 'Serpente de Fogo Maldito: rasteja até o guerreiro e o põe em chamas');
  clear();

  const mid = ahead('guerreiro', 16);
  const side = ahead('guerreiro', 16, 6);
  mid.st.stun = side.st.stun = 5;
  castAt('fenda', mid, 2);
  const rift = sim.effects.find(e => e.spell?.id === 'fenda');
  const p0 = rift ? [rift.center[0], rift.center[2]] : [mid.x, mid.z];
  const d0 = Math.hypot(side.x - p0[0], side.z - p0[1]);
  step(60);
  const d1 = Math.hypot(side.x - p0[0], side.z - p0[1]);
  ok(d1 < d0 - 1.5, `Fenda do Vazio: puxa para o centro (${d0.toFixed(1)} → ${d1.toFixed(1)} m)`);
  step(300);
  clear();

  foe = ahead('guerreiro', 14);
  castAt('sepultura', foe, 10);
  ok(foe.st.root > 0 || !foe.alive, 'Cova Aberta: quem cai na cova fica preso');
  clear();
}

console.log('Arena');
{
  const spec = small(ARENAS[0]);
  const { world, info } = generateWorld(spec);
  const sim = createSim({ world, info, rng: makeRng(9), rules: { difficulty: 'normal', dmgTaken: 1, dmgDone: 1 } });
  const match = createMatch(sim, { mode: 'ffa', seconds: 240 });
  sim.onKill = (v, k) => match.onKill(v, k);
  const loadouts = [
    ['faisca', 'bola', 'lamina', 'escudo', 'curar', 'gelo'],
    ['centelha', 'faisca', 'empurrao', 'curar', 'jato', 'atordoar'],
    ['bola', 'gelo', 'lamina', 'barreira', 'passo', 'desarmar'],
    ['faisca', 'cruzado', 'torrente', 'curar', 'lobo', 'escudo']
  ];
  for (let i = 0; i < 4; i++) {
    const b = sim.add(createWizard({ name: 'bot' + i, team: -1, spells: loadouts[i], levels: Object.fromEntries(SCHOOL_IDS.map(s => [s, 60])), bot: true }));
    match.join(b, b.name);
    match.spawn(b);
  }
  const t0 = performance.now();
  for (let i = 0; i < 60 * 120; i++) {
    sim.step(1 / 60);
    match.update(1 / 60);
  }
  const kills = match.players.reduce((s, p) => s + p.kills + p.deaths, 0);
  ok(kills >= 2, `4 bots em 2 minutos: ${match.players.map(p => `${p.name} ${p.kills}/${p.deaths}`).join(', ')} (${Math.round((performance.now() - t0) / 120)} ms por segundo de jogo)`);
}

/* ---------------- história ---------------- */
console.log('História');
const razed = new Set(); // alvos que uma missão anterior já derrubou (os mapas são os mesmos do teste)
for (const mission of MISSIONS) {
  const map = STORY_MAPS[mission.map || CHAPTERS[mission.chapter].map];
  const { world, info } = built.get(map.id);
  const sim = createSim({ world, info, rng: makeRng(5), rules: { difficulty: 'normal' } });
  const me = sim.spawnWizard({ name: 'teste', team: 0, local: true }, info.spawns[0].x * V, info.spawns[0].y * V + 1, info.spawns[0].z * V);
  sim.player = me;
  me.st.barrier = 1e9; // imortal no teste
  const ms = createMission(sim, mission);
  if (mission.army) ms.spawnArmy(me);
  ms.begin(0);
  let guard = 0;
  const empty = [];
  // passa pelos passos: vai até o lugar, derruba o alvo, mata os inimigos, apaga o fogo, espera
  while (ms.state === 'running' && guard++ < 400) {
    const s = ms.step;
    if (s.place) {
      const at = placeOf(info, s);
      if (at) sim.place(me, at.x + 3, at.y + 1, at.z + 3);
    }
    const target = `${map.id}:${s.place}:${s.i}:${s.what}`;
    if (s.type === 'destroy' && !ms.targetTotal && !razed.has(target) && !empty.includes(ms.stepI)) empty.push(ms.stepI);
    if (s.type === 'destroy') razed.add(target);
    if (s.type === 'destroy') for (const k of ms.targets) world.set(...world.unkey(k), 0);
    if (s.type === 'extinguish') sim.ws.fire.burning.clear();
    if (s.type === 'defend') ms.timer = s.seconds;
    if (s.type === 'rebuild') ms.rebuildKeys.forEach((k, i) => world.set(...world.unkey(k), ms.rebuildOrig[i]));
    for (const a of sim.actors) if (a.team === 1 && a.alive) sim.kill(a, { from: me });
    for (let i = 0; i < 90; i++) {
      sim.step(1 / 60);
      ms.update(1 / 60);
      if (s.type === 'survive') ms.timer += 1;
    }
  }
  ok(ms.state === 'won' && !empty.length, `${mission.id} ${mission.n}: ${mission.steps.length} passos${ms.state !== 'won' ? ` (parou em ${ms.stepI}: ${ms.step?.type})` : ''}${empty.length ? ` (passo ${empty.join(', ')} sem alvo para derrubar)` : ''}`);
}

/* ---------------- cercos ---------------- */
console.log('Cercos');
for (const id of ['2-3', '4-1']) {
  const mission = missionById(id);
  const map = STORY_MAPS[mission.map || CHAPTERS[mission.chapter].map];
  const { world, info } = generateWorld(map);
  const sim = createSim({ world, info, rng: makeRng(5), rules: { difficulty: 'normal' } });
  const at = placeOf(info, mission.start);
  const sx = at.x + Math.cos(1.2) * mission.start.back,
    sz = at.z + Math.sin(1.2) * mission.start.back;
  const me = sim.spawnWizard({ name: 'eu', team: 0, local: true }, sx, (world.top(Math.floor(sx / V), Math.floor(sz / V)) + 2) * V, sz);
  sim.player = me;
  me.st.barrier = 1e9;
  me.yaw = Math.atan2(-(at.x - me.x), -(at.z - me.z));
  const ms = createMission(sim, mission);
  ms.spawnArmy(me);
  ms.begin(0);
  if (id === '2-3') for (const a of ms.army) a.order = { type: 'auto' };
  let shots = 0;
  sim.onShot = () => shots++;
  for (let i = 0; i < 60 * 90 && ms.state === 'running'; i++) {
    sim.step(1 / 60);
    ms.update(1 / 60);
    if (id === '2-3' && ms.stepI === 0) sim.place(me, at.x + 30, at.y + 1, at.z + 40);
  }
  if (id === '2-3') ok(ms.stepI >= 2 || (ms.targetLeft ?? ms.targetTotal) < ms.targetTotal, `2-3: com o capitão no comando, o exército chega e o aríete arromba o portão (passo ${ms.stepI}, ${shots} pedras de catapulta)`);
  else ok(ms.integrity < 1 && ms.integrity > 0.5 && shots > 0, `4-1: o cerco do Conclave estraga o castelo aos poucos (${Math.round(ms.integrity * 1000) / 10}% de pé, ${shots} pedras)`);
}

/* ---------------- voxel fino (0,25 m) e reconstrução ---------------- */
console.log('Voxel fino e reconstrução');
{
  const spec = STORY_MAPS.pedravale;
  setVoxelSize(0.25);
  const t0 = performance.now();
  const { world, info } = generateWorld({ ...spec, scale: 2, detailed: true });
  const genMs = performance.now() - t0;
  const v = info.places.villages[0];
  const kinds = new Set(v.buildings.map(b => b.parts?.kind).filter(Boolean));
  ok(info.S === 2 && info.W === spec.size[0] * 2 && ['forge', 'bakery', 'tavern'].every(k => kinds.has(k)), `mapa em 0,25 m (${info.W}×${info.H}×${info.D}, ${Math.round(genMs)} ms) com oficinas: ${[...kinds].join(', ')}`);
  const chim = v.buildings.flatMap(b => b.parts?.chimneys || []);
  ok(chim.length >= 4 && chim.every(([x, y, z]) => SOLID[world.get(x, y - 1, z)] && world.get(x, y, z) === 0), `${chim.length} chaminés inteiras, com a boca livre para a fumaça`);
  // física: anda no chão e sobe um degrau de meio metro
  const sim = createSim({ world, info, rng: makeRng(4), rules: { difficulty: 'normal' } });
  const sp = info.spawns[0];
  const me = sim.spawnWizard({ name: 'fino', team: 0, local: true }, sp.x * 0.25, sp.y * 0.25 + 1, sp.z * 0.25);
  sim.player = me;
  me.st.barrier = 1e9;
  for (let i = 0; i < 120; i++) sim.step(1 / 60);
  const gy = (world.top(Math.floor(me.x / 0.25), Math.floor(me.z / 0.25)) + 1) * 0.25;
  ok(me.onGround && Math.abs(me.y - gy) < 0.6, `o bruxo fica de pé no chão fino (y ${me.y.toFixed(2)}, chão ${gy.toFixed(2)})`);
  // arruína a vila, reconstrói metade, depois tudo: os moradores voltam
  const mission = {
    id: 't',
    chapter: 4,
    n: 't',
    brief: [],
    ending: [],
    ruin: [{ place: 'villages', i: 0, amount: 0.6 }],
    steps: [{ type: 'rebuild', place: 'villages', i: 0, ratio: 0.85, villagers: 6, text: 't', milestones: [{ at: 0.5, radio: [{ who: 'lia', text: 'meio' }] }] }]
  };
  const ms = createMission(sim, mission);
  ms.begin(0);
  const keys = ms.rebuildKeys;
  ok(keys.length > 2000, `a vila começa arruinada: ${keys.length} voxels para refazer`);
  for (let i = 0; i < 40; i++) (sim.step(1 / 60), ms.update(1 / 60));
  ok(ms.progress < 0.2 && ms.rebuildFocus && sim.actors.filter(a => a.def?.villager).length === 0, `sem reconstruir: ${Math.round(ms.progress * 100)}%, a seta aponta a casa mais estragada e ninguém voltou`);
  const half = Math.floor(keys.length * 0.5);
  for (let i = 0; i < half; i++) world.set(...world.unkey(keys[i]), ms.rebuildOrig[i]);
  for (let i = 0; i < 40; i++) (sim.step(1 / 60), ms.update(1 / 60));
  const back1 = sim.actors.filter(a => a.def?.villager).length;
  ok(ms.progress > 0.4 && back1 >= 2 && back1 < 6 && ms.radio.some(l => l.text === 'meio'), `metade refeita: ${Math.round(ms.progress * 100)}%, ${back1} moradores voltaram e o rádio comemora`);
  for (let i = half; i < keys.length; i++) world.set(...world.unkey(keys[i]), ms.rebuildOrig[i]);
  for (let i = 0; i < 40; i++) (sim.step(1 / 60), ms.update(1 / 60));
  const folks = sim.actors.filter(a => a.def?.villager);
  ok(ms.state === 'won' && folks.length === 6 && folks.every(a => a.team === 0 && a.home), `vila de pé: missão cumprida e ${folks.length} moradores em casa`);
  // morador foge de ladrão
  const f = folks[0];
  sim.place(f, f.home[0], f.home[1] + 1, f.home[2]);
  const thief = sim.spawnCreature('ladrao', f.x + 5, f.y + 1, f.z);
  thief.st.stun = 99;
  const d0 = Math.hypot(thief.x - f.x, thief.z - f.z);
  for (let i = 0; i < 120; i++) sim.step(1 / 60);
  const d1 = Math.hypot(thief.x - f.x, thief.z - f.z);
  ok(d1 > d0 + 2, `morador foge do ladrão (${d0.toFixed(1)} m → ${d1.toFixed(1)} m)`);
  setVoxelSize(0.5);
}

/* ---------------- voxel bem fino (0,125 m): construções e níveis de detalhe ---------------- */
console.log('Voxel bem fino e níveis de detalhe');
{
  const spec = STORY_MAPS.pedravale;
  const summary = sc => {
    setVoxelSize(0.5 / sc);
    const t0 = performance.now();
    const { world, info } = generateWorld({ ...spec, scale: sc, detailed: true });
    const v = info.places.villages[0];
    const chim = v.buildings.flatMap(b => b.parts?.chimneys || []);
    return {
      world,
      info,
      ms: performance.now() - t0,
      kinds: v.buildings.map(b => b.parts?.kind || '-').join(','),
      chim: chim.length,
      chimOk: chim.every(([x, y, z]) => SOLID[world.get(x, y - 1, z)] && world.get(x, y, z) === 0),
      doors: v.buildings.flatMap(b => b.parts?.doors || []).length
    };
  };
  const a = summary(2);
  a.world = null;
  const b = summary(4);
  ok(b.info.S === 4 && b.kinds === a.kinds && b.chim === a.chim && b.chimOk && b.doors === a.doors, `0,125 m: a vila tem as mesmas construções do 0,25 m (${b.chim} chaminés com a boca livre, ${b.doors} portas; ${Math.round(b.ms)} ms)`);
  // malhas em níveis: perto em 0,125 m, longe em voxels maiores; tudo montado sem worker (Node)
  const THREE = await import('three');
  const { createLodChunkView } = await import('../src/shared/voxel/render/lodchunks.js');
  const view = createLodChunkView(b.world, new THREE.Scene(), { levels: 2 });
  const sp = b.info.spawns[0];
  const pos = new THREE.Vector3(sp.x * 0.125, sp.y * 0.125 + 2, sp.z * 0.125);
  let rounds = 0;
  while (rounds < 500 && view.progress() < 1) (view.update(pos, 60, 0.05, 64), rounds++);
  const levels = new Set();
  let tris = 0;
  view.group.traverse(o => {
    if (o.isMesh && o.visible) {
      levels.add(Math.round(Math.log2(o.scale.x / 0.125)));
      tris += o.geometry.index.count / 3;
    }
  });
  ok(view.progress() === 1 && levels.has(0) && levels.has(2) && tris > 1000, `níveis de detalhe: vista pronta em ${rounds} rodadas, níveis ${[...levels].sort().join('/')} na tela, ${Math.round(tris / 1000)} mil triângulos`);
  // um buraco perto refaz só o que mudou e continua pronto
  b.world.set(Math.floor(pos.x / 0.125), Math.floor(pos.y / 0.125) - 3, Math.floor(pos.z / 0.125), 0);
  view.update(pos, 60, 0.05, 64);
  for (let i = 0; i < 20 && view.progress() < 1; i++) view.update(pos, 60, 0.05, 64);
  ok(view.progress() === 1, 'níveis de detalhe: depois de mudar um voxel, a vista volta a ficar pronta');
  view.dispose();
  setVoxelSize(0.5);
}

/* ---------------- guarda-roupa ---------------- */
console.log('Guarda-roupa');
{
  const robe = outfitStats(DEFAULT_OUTFIT),
    heavy = outfitStats({ head: 'elmo_fechado', torso: 'peitoral', arms: 'manoplas', legs: 'grevas', feet: 'escarpes' });
  ok(robe.armor === 0 && heavy.armor > 0.5 && heavy.speed < 0.8 && heavy.mana < 0.7, `armadura pesada segura ${Math.round(heavy.armor * 100)}% e pesa (velocidade ${Math.round(heavy.speed * 100)}%, mana ${Math.round(heavy.mana * 100)}%)`);
  ok(JSON.stringify(sanitizeOutfit({ head: 'peitoral', torso: 'cota', legs: '???' })) === JSON.stringify({ ...DEFAULT_OUTFIT, torso: 'cota' }) && PIECES.length === 24, 'peça trocada de lugar ou inexistente volta para o traje');
}

/* ---------------- progressão e save ---------------- */
console.log('Progressão e save');
ok(levelInfo(0).level === 0 && levelInfo(xpForLevel(15)).level === 15 && levelInfo(1e9).level === 100, 'níveis das escolas de 0 a 100');
const zero = Object.fromEntries(SCHOOL_IDS.map(s => [s, 0]));
ok(unlocked(zero).length === SPELLS.filter(s => s.tier === 0 && !s.dark).length, 'no começo, só as magias de Novato (e nenhuma das trevas)');
ok(unlocked(zero, false, true).length === SPELLS.filter(s => s.tier === 0).length && SPELLS.some(s => s.dark && s.tier === 0), 'o vilão também tem as Artes das Trevas de Novato');
ok(unlocked({}, true).length === SPELLS.length, 'campo livre: todas');
{
  const p = sanitize({ loadout: ['lacero', 'faisca'], vilao: { loadout: ['nex', 'nada', 'lacero', 'ruina'], xp: { ilusao: -1 }, done: ['V1-1', 'zzz'] } });
  ok(p.loadout[0] === DEFAULT_LOADOUT[0] && p.loadout[1] === 'faisca', 'o aprendiz não leva Artes das Trevas na varinha');
  ok(levelInfo(p.vilao.xp.ilusao).level === 62 && p.vilao.loadout[0] === 'nex' && p.vilao.loadout[1] === DARK_LOADOUT[1] && p.vilao.loadout[2] === 'lacero' && p.vilao.loadout[3] === DARK_LOADOUT[3] && p.vilao.done.join() === 'V1-1', 'o vilão começa Especialista (na V1-2 já está no 62): a Maldição do Fim fica, a Ruína de Mestre sai da varinha, e as missões dele ficam à parte');
  ok(DARK_LOADOUT.every(id => SPELLS.find(s => s.id === id).dark) && DARK_LOADOUT.includes('fogo_maldito'), 'a varinha do começo de Tenébrio: só Artes das Trevas (com fogo para a primeira vila)');
  const fresh = sanitize({});
  ok(levelInfo(fresh.vilao.xp.destruicao).level === 60 && levelInfo(fresh.xp.destruicao).level === 0, 'save novo: Tenébrio Especialista, o aprendiz do zero');
}
{
  const v = campaignMissions('vilao');
  const at = n => Object.fromEntries(SCHOOL_IDS.map(s => [s, n]));
  const darkOpen = n => unlocked(at(n), false, true).filter(id => SPELLS.find(s => s.id === id).dark).length;
  ok(v.every((m, i) => m.rank >= 60 && (!i || m.rank >= v[i - 1].rank)) && villainRank([]) === 60 && villainRank(v.map(m => m.id)) === 100, `Tenébrio sobe a cada missão (${v.map(m => m.rank).join(' → ')}, e 100 no fim)`);
  const mestre = v.find(m => m.rank >= 85);
  const destroys = v.flatMap(m => m.steps.filter(s => s.type === 'destroy' && s.what !== 'gate' && s.what !== 'walls'));
  ok(v.every(m => m.steps.length >= 4) && v.reduce((n, m) => n + m.steps.length, 0) >= 65 && destroys.length >= 25 && destroys.every(s => s.ratio <= 0.5), `missões do vilão longas (${v.reduce((n, m) => n + m.steps.length, 0)} passos) e de arrasar: ${destroys.length} lugares para pôr abaixo, sem sobrar mais da metade`);
  ok(mestre.id === 'V5-2' && darkOpen(60) === 30 && darkOpen(mestre.rank) === 35 && !unlocked(at(80), false, true).includes('ruina'), 'na primeira missão, 30 das 35 maldições; depois da última página do grimório (V5-2), as de Mestre');
}
ok(missionOpen('V1-1', []) && missionOpen('1-1', []) && !missionOpen('V1-2', ['1-1']) && missionOpen('V1-2', ['V1-1']) && nextMission('7-4') === null && nextMission('V6-2').id === 'V6-3', 'as duas campanhas começam abertas e seguem cada uma a sua ordem');
{
  const p = sanitize({ name: 'x'.repeat(40), loadout: ['meteoro', 'nada', 'faisca'], xp: { destruicao: -5, alteracao: 'abc' }, arena: { bots: 99, mode: '???' } });
  ok(p.name.length === 16 && p.loadout[0] === DEFAULT_LOADOUT[0] && p.loadout[2] === 'faisca' && p.xp.destruicao === 0 && p.arena.bots === 9 && p.arena.mode === 'ffa', 'save mexido volta para valores válidos (magia bloqueada sai da varinha)');
}
{
  const data = new Uint8Array(32768);
  data.fill(3, 100, 9000);
  data.fill(7, 20000, 20010);
  const back = unrle(rle(data), data.length);
  ok(back.every((v, i) => v === data[i]) && rle(data).length < 20, 'compressão dos pedaços do mundo (quem entra no meio da partida)');
}

console.log(failed ? `\n${failed} verificação(ões) falharam.` : '\nTudo certo.');
process.exit(failed ? 1 : 0);
