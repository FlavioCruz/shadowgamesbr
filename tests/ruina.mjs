// Testes de Ruína Arcana (Node, sem navegador): mapas, malha, destruição (explosão, corte, apoio e
// pedaços que caem), fogo, água, física do bruxo, todas as magias, bots numa arena, as 12 missões da
// história e o save.
// Rodar: node tests/ruina.mjs
import { generateWorld } from '../src/games/ruina-arcana/world/gen.js';
import { makeRng } from '../src/games/ruina-arcana/world/noise.js';
import { createWorldSim } from '../src/games/ruina-arcana/world/sim.js';
import { meshChunk } from '../src/games/ruina-arcana/render/mesher.js';
import { createSim } from '../src/games/ruina-arcana/core/sim.js';
import { createMission, placeOf } from '../src/games/ruina-arcana/core/mission.js';
import { createMatch } from '../src/games/ruina-arcana/core/match.js';
import { moveActor } from '../src/games/ruina-arcana/core/physics.js';
import { createWizard } from '../src/games/ruina-arcana/core/actors.js';
import { ARENAS, STORY_MAPS } from '../src/games/ruina-arcana/config/maps.js';
import { MISSIONS, CHAPTERS } from '../src/games/ruina-arcana/config/story.js';
import { SPELLS, SCHOOL_IDS, DEFAULT_LOADOUT } from '../src/games/ruina-arcana/config/spells.js';
import { M, VOXEL, SOLID, isWater, LOGS } from '../src/games/ruina-arcana/config/materials.js';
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
  const { world, info } = generateWorld(spec);
  const ms = performance.now() - t0;
  built.set(spec.id, { world, info, spec });
  const p = info.places;
  const want = ['villages', 'towns', 'castles', 'camps', 'ruins', 'towers', 'bases'].filter(k => (spec[k] || []).length);
  const missing = want.filter(k => p[k].length < spec[k].length);
  ok(!missing.length && info.spawns.length >= 4, `${spec.id}: ${spec.size[0]}×${spec.size[2]} em ${Math.round(ms)} ms, lugares ${want.map(k => k + ' ' + p[k].length).join(', ')}${missing.length ? ' — faltou ' + missing.join(', ') : ''}`);
}
ok(built.get('pedravale').info.places.bridges.length > 0, 'Pedravale tem a ponte do rio (missão 1-3)');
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
  ok(hits >= 14, `${hits} magias machucam o guerreiro à frente`);
}

/* ---------------- bots ---------------- */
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
  // passa pelos passos: vai até o lugar, derruba o alvo, mata os inimigos, apaga o fogo, espera
  while (ms.state === 'running' && guard++ < 400) {
    const s = ms.step;
    if (s.place) {
      const at = placeOf(info, s);
      if (at) sim.place(me, at.x + 3, at.y + 1, at.z + 3);
    }
    if (s.type === 'destroy') for (const k of ms.targets) world.set(...world.unkey(k), 0);
    if (s.type === 'extinguish') sim.ws.fire.burning.clear();
    if (s.type === 'defend') ms.timer = s.seconds;
    for (const a of sim.actors) if (a.team === 1 && a.alive) sim.kill(a, { from: me });
    for (let i = 0; i < 90; i++) {
      sim.step(1 / 60);
      ms.update(1 / 60);
      if (s.type === 'survive') ms.timer += 1;
    }
  }
  ok(ms.state === 'won', `${mission.id} ${mission.n}: ${mission.steps.length} passos${ms.state !== 'won' ? ` (parou em ${ms.stepI}: ${ms.step?.type})` : ''}`);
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
ok(unlocked(Object.fromEntries(SCHOOL_IDS.map(s => [s, 0]))).length === SPELLS.filter(s => s.tier === 0).length, 'no começo, só as magias de Novato');
ok(unlocked({}, true).length === SPELLS.length, 'campo livre: todas');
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
