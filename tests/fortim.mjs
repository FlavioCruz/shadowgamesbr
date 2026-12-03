// Testes do Fortim: mapa, construção (custo, lugar, apoio), Ocos (caminho, arrombar), noites e ondas,
// pólvora, martelo, salvar e recarregar o mundo, melhorias e o save.
// Rodar: node tests/fortim.mjs
import { generateFort } from '../src/games/fortim/world/fortgen.js';
import { createGame } from '../src/games/fortim/core/sim.js';
import { MAPS, mapById } from '../src/games/fortim/config/maps.js';
import { PIECES, BUILD_MATS, SPAN, rotate, pieceCost, YIELD } from '../src/games/fortim/config/blocks.js';
import { ENEMIES, nightWaves } from '../src/games/fortim/config/enemies.js';
import { UPGRADES, stats, maxLevels } from '../src/games/fortim/config/upgrades.js';
import { sanitize } from '../src/games/fortim/state.js';
import { makeRng } from '../src/shared/voxel/noise.js';
import { M, SOLID, HARD } from '../src/shared/voxel/materials.js';
import { snapshot, restore } from '../src/shared/voxel/snapshot.js';

let failed = 0;
const ok = (cond, msg) => {
  if (!cond) failed++;
  console.log(`${cond ? '  ✓' : '  ✘'} ${msg}`);
};
const run = (sim, seconds) => {
  for (let i = 0; i < seconds * 60; i++) sim.step(1 / 60);
};

console.log('Tabelas');
ok(PIECES.every(p => p.id && p.n && p.d && (p.vox.length || p.turret)), `${PIECES.length} peças com nome, descrição e formato`);
ok(PIECES.every(p => rotate(p.vox, 1).length === p.vox.length && JSON.stringify(rotate(p.vox, 4)) === JSON.stringify(rotate(p.vox, 0))), 'girar 4 vezes volta ao começo');
ok(BUILD_MATS.every(m => SPAN[m.m] > 0), 'todo material de construção tem apoio definido');
ok(SPAN[M.planks] > SPAN[M.cobble] && SPAN[M.iron] > SPAN[M.planks] && SPAN[M.rammed] < SPAN[M.cobble], 'apoio: ferro > madeira > pedra > terra batida');
ok(pieceCost(PIECES.find(p => p.id === 'parede'), BUILD_MATS[2]).pedra === 9, 'parede de pedra 3×3 custa 9 de pedra');
ok(YIELD[M.log][0] === 'madeira' && YIELD[M.ironOre][0] === 'ferro' && YIELD[M.stone][0] === 'pedra', 'o que cada bloco rende');
{
  const w1 = nightWaves(1, makeRng(1)),
    w5 = nightWaves(5, makeRng(1)),
    w10 = nightWaves(10, makeRng(1));
  ok(w1.flat().every(k => k === 'rastejo'), 'noite 1: só Rastejos');
  ok(w5.flat().filter(k => k === 'colosso').length === 1 && w10.flat().filter(k => k === 'colosso').length === 2, 'Colosso nas noites 5 (um) e 10 (dois)');
  ok(w10.flat().length > w1.flat().length * 2, `as noites crescem (${w1.flat().length} → ${w10.flat().length} Ocos)`);
  ok(nightWaves(4, makeRng(2), { players: 3 }).flat().length > nightWaves(4, makeRng(2)).flat().length, 'mais gente na sala, mais Ocos');
}
ok(stats(maxLevels()).toolPower > HARD[M.iron] && stats({}).toolPower < HARD[M.stone], 'ferramenta: começa sem quebrar pedra, no máximo quebra ferro');
ok(UPGRADES.every(u => u.cost.every((c, i) => !i || c > u.cost[i - 1])), 'melhorias: cada nível custa mais');
ok(ENEMIES.every(e => e.hp > 0 && e.speed > 0 && e.power > 0 && e.chew > 0), 'Ocos com vida, velocidade e força');

console.log('Mapa');
const t0 = performance.now();
const { world, info } = generateFort(mapById('clareira'));
ok(performance.now() - t0 < 8000, `gera em ${Math.round(performance.now() - t0)} ms`);
ok(info.heart && world.get(info.heart.vx, info.heart.vy - 1, info.heart.vz) === M.bedrock, 'o Coração em cima de rocha-mãe (não dá para derrubar)');
ok(info.rifts.length >= 3, `${info.rifts.length} fendas`);
ok(info.rifts.every(r => Math.hypot(r.x - info.heart.x, r.z - info.heart.z) > 40), 'as fendas ficam longe do Coração');
{
  let ore = 0;
  for (let i = 0; i < 40000; i++) {
    const x = (i * 7919) % world.sx,
      z = (i * 104729) % world.sz;
    const top = world.top(x, z);
    for (let y = top - 4; y <= top; y++) if (world.get(x, y, z) === M.ironOre || world.get(x, y, z) === M.crystalOre) ore++;
  }
  ok(ore > 0, 'tem minério perto da superfície');
}
ok(MAPS.length >= 4 && MAPS.every(m => m.n && m.d && m.seed), `${MAPS.length} mapas`);

console.log('Construção');
const sim = createGame({ world, info, rng: makeRng(9), mode: 'campanha', stock: { madeira: 200, pedra: 200, ferro: 50, terra: 50, cristal: 30 } });
const me = sim.addPlayer({ name: 'teste', local: true });
run(sim, 0.5);
const hx = info.heart.vx,
  hz = info.heart.vz;
const spot = (dx, dz) => {
  const x = (hx + dx) & ~1,
    z = (hz + dz) & ~1;
  return [x, world.top(x, z) + 1, z];
};
{
  const [x, y, z] = spot(10, 0);
  const before = sim.stock.pedra;
  const res = sim.placement(me, 'parede', 'pedra', 0, x, y, z);
  ok(res.ok && res.voxels.length === 72, 'parede 3×3: 72 voxels, pode');
  sim.apply({ t: 'build', id: me.id, piece: 'parede', mat: 'pedra', rot: 0, ax: x, ay: y, az: z });
  ok(sim.stock.pedra === before - 9 && world.get(x, y + 3, z) === M.cobble, 'construiu e pagou');
  ok(sim.plan.size === 72, 'o martelo sabe o que foi construído');
  ok(!sim.placement(me, 'parede', 'pedra', 0, x, y, z).ok, 'não constrói em cima de outra peça');
  ok(sim.placement(me, 'parede', 'pedra', 0, x, y + 30, z).why === 'apoio' || sim.placement(me, 'parede', 'pedra', 0, x, y + 30, z).why === 'longe', 'não constrói no ar');
  ok(sim.placement(me, 'bloco', 'pedra', 0, hx & ~1, info.heart.vy, hz & ~1).why === 'coracao', 'não constrói em cima do Coração');
  ok(sim.placement(me, 'portao', 'madeira', 0, x, y, z + 40).why === 'bloqueada' || sim.placement(me, 'portao', 'madeira', 0, x, y, z + 40).why === 'longe', 'portão só a partir da noite 2 na campanha');
  // balanço: laje encostada no alto da parede, saindo para o lado
  const top = y + 5;
  const slabStone = sim.placement(null, 'laje', 'pedra', 0, x, top, z + 4);
  const slabIron = sim.placement(null, 'laje', 'madeira', 0, x, top, z + 4);
  ok(slabStone.why === 'apoio' && slabIron.ok, 'laje saindo 3 m da parede: pedra não aguenta, madeira aguenta');
}
{
  // pilar + laje de madeira longa; tirar o pilar derruba a ponta
  const [x, y, z] = spot(-14, 8);
  sim.stock.madeira = 500;
  sim.apply({ t: 'build', id: me.id, piece: 'pilar', mat: 'madeira', rot: 0, ax: x, ay: y, az: z });
  const ok1 = world.get(x, y + 7, z) === M.planks;
  const pieces = [];
  for (let k = 0; k < 4; k++) {
    const res = sim.placement(null, 'laje', 'madeira', 0, x + 2 + k * 6, y + 8, z);
    pieces.push(res.ok);
    if (res.ok) sim.apply({ t: 'build', id: me.id, piece: 'laje', mat: 'madeira', rot: 0, ax: x + 2 + k * 6, ay: y + 8, az: z });
  }
  ok(ok1 && pieces[0] && !pieces.every(Boolean), `ponte de madeira presa num pilar: aceita as primeiras lajes e recusa a que passa do limite (${pieces.map(p => (p ? 'sim' : 'não')).join(', ')})`);
  // derruba o pilar pela base
  const n0 = [...sim.plan].filter(([k, m]) => world.get(...world.unkey(k)) === m).length;
  for (let yy = y; yy < y + 8; yy++) for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) sim.ws.destruction.remove(x + dx, yy, z + dz, 'blast');
  run(sim, 4);
  const n1 = [...sim.plan].filter(([k, m]) => world.get(...world.unkey(k)) === m).length;
  ok(n1 < n0 - 40, `sem o pilar, a ponte cai (${n0} → ${n1} voxels no lugar)`);
  // o martelo refaz
  sim.stock.madeira = 500;
  for (let i = 0; i < 40; i++) sim.apply({ t: 'repair', id: me.id, x: (x + 1) * 0.5, y: (y + 4) * 0.5, z: (z + 1) * 0.5 });
  ok(world.get(x, y + 2, z) === M.planks, 'o martelo refaz o pilar derrubado');
}

console.log('Ferramentas');
{
  me.x = info.heart.x + 6;
  me.z = info.heart.z + 6;
  const gx = Math.floor(me.x * 2) + 2,
    gz = Math.floor(me.z * 2);
  const gy = world.top(gx, gz);
  const before = sim.stock.terra;
  sim.apply({ t: 'dig', id: me.id, x: gx, y: gy, z: gz, nx: 0, ny: 1, nz: 0 });
  ok(sim.stock.terra > before && !SOLID[world.get(gx, gy, gz)], 'cavar a grama tira o bloco e dá terra');
  // pedra precisa da ferramenta melhor
  world.set(gx, gy, gz, M.stone);
  const p0 = sim.stock.pedra;
  sim.apply({ t: 'dig', id: me.id, x: gx, y: gy, z: gz, nx: 0, ny: 1, nz: 0 });
  ok(world.get(gx, gy, gz) === M.stone && sim.stock.pedra === p0, 'sem melhoria, a ferramenta não quebra pedra');
  sim.levels.ferramenta = 1;
  sim.refreshStats();
  sim.apply({ t: 'dig', id: me.id, x: gx, y: gy, z: gz, nx: 0, ny: 1, nz: 0 });
  ok(world.get(gx, gy, gz) !== M.stone && sim.stock.pedra > p0, 'com a ferramenta nível 2, quebra pedra');
  // oficina
  sim.stock.cristal = 10;
  sim.apply({ t: 'buy', id: me.id, up: 'vida', cost: 6 });
  ok(sim.levels.vida === 1 && sim.stock.cristal === 4 && me.maxHp === 135, 'comprar vida na Oficina');
  sim.apply({ t: 'buy', id: me.id, up: 'coracao', cost: 10 });
  ok(!sim.levels.coracao, 'sem cristal suficiente, não compra');
}
{
  // barril de pólvora: um tiro e ele explode
  const [x, y, z] = spot(-20, -16);
  me.x = (x + 1) * 0.5 + 3;
  me.z = (z + 1) * 0.5;
  me.y = y * 0.5 + 0.1;
  sim.stock.ferro = 20;
  sim.night = 4;
  sim.apply({ t: 'build', id: me.id, piece: 'barril', mat: 'madeira', rot: 0, ax: x, ay: y, az: z });
  ok(world.get(x, y, z) === M.powder, 'barril de pólvora no chão');
  const e = sim.spawnEnemy('bruto', { x: (x + 1) * 0.5 + 2, y: y * 0.5, z: (z + 1) * 0.5 });
  const hp0 = e.hp;
  sim.shoot('arrow', [(x + 1) * 0.5, y * 0.5 + 3, (z + 1) * 0.5], [0, -1, 0], 30, me, { dmg: 1, g: 0 });
  run(sim, 1.5);
  ok(world.get(x, y, z) !== M.powder, 'o tiro explode o barril');
  ok(e.hp < hp0 - 30, `a explosão machuca o Oco do lado (${hp0} → ${Math.round(e.hp)})`);
  sim.hurt(e, 9999);
  sim.night = 0;
}

console.log('Noite');
{
  const sim2 = createGame({ world, info, rng: makeRng(4), mode: 'campanha' });
  const p = sim2.addPlayer({ name: 'b', local: true });
  p.x = info.heart.x + 30; // longe do caminho
  sim2.clock = 0.1;
  run(sim2, 6);
  ok(sim2.phase === 'night' && sim2.actors.some(a => a.type === 'enemy'), 'escurece e os Ocos saem das fendas');
  run(sim2, 40);
  const near = sim2.actors.filter(a => a.type === 'enemy' && a.alive && Math.hypot(a.x - info.heart.x, a.z - info.heart.z) < 6).length;
  ok(near > 0, `os Ocos chegam ao Coração (${near})`);
  ok(sim2.heart.hp < sim2.heart.max, 'e o Coração leva dano');
  // mata todos: amanhece
  for (let w = 0; w < 4; w++) {
    for (const a of sim2.actors) if (a.type === 'enemy' && a.alive) sim2.hurt(a, 9999);
    sim2.queue.length = 0;
    sim2.waveT = 0;
    run(sim2, 1);
  }
  for (const a of sim2.actors) if (a.type === 'enemy' && a.alive) sim2.hurt(a, 9999);
  sim2.queue.length = 0;
  run(sim2, 2);
  ok(sim2.phase === 'dawn' && sim2.night === 1, 'sem Ocos e sem ondas: amanhece (noite 1 vencida)');
  ok(sim2.stock.cristal > 0, 'cristais pelos Ocos e pelo amanhecer');
  run(sim2, 8);
  ok(sim2.phase === 'day', 'e começa o dia 2');
  // chamar a noite cedo dá cristal
  const c0 = sim2.stock.cristal;
  sim2.apply({ t: 'night', id: p.id });
  ok(sim2.stock.cristal > c0 && sim2.clock <= 26, 'chamar a noite mais cedo dá cristal');
}
{
  // muralha fechada: os Ocos arrombam
  const sim3 = createGame({ world, info, rng: makeRng(6), mode: 'livre' });
  sim3.addPlayer({ name: 'c', local: true });
  run(sim3, 0.3);
  const R = 18;
  let walls = 0;
  for (let k = -R; k <= R; k += 6)
    for (const [dx, dz, rot] of [
      [k, -R, 0],
      [k, R, 0],
      [-R, k, 1],
      [R, k, 1]
    ]) {
      const x = (hx + dx) & ~1,
        z = (hz + dz) & ~1;
      const y = world.top(x, z) + 1;
      const res = sim3.placement(null, 'parede', 'pedra', rot, x, y, z);
      if (res.ok) {
        sim3.apply({ t: 'build', id: sim3.actors[0].id, piece: 'parede', mat: 'pedra', rot, ax: x, ay: y, az: z });
        walls++;
      }
    }
  const intact = () => [...sim3.plan].filter(([k, m]) => world.get(...world.unkey(k)) === m).length;
  const before = intact();
  run(sim3, 1);
  for (let i = 0; i < 3; i++) sim3.spawnEnemy('bruto');
  run(sim3, 50);
  ok(walls >= 20 && intact() < before, `${walls} paredes; os Brutos arrombam (${before} → ${intact()} voxels)`);
}

console.log('Salvar');
{
  const text = snapshot(world);
  const again = generateFort(mapById('clareira'));
  restore(again.world, text);
  let diff = 0;
  for (const ci of world.originals.keys()) {
    const a = world.chunks[ci],
      b = again.world.chunks[ci];
    for (let i = 0; i < 32768; i += 7) if ((a ? a[i] : world.fill[ci]) !== (b ? b[i] : again.world.fill[ci])) diff++;
  }
  ok(text.length > 0 && diff === 0, `o mundo salvo (${Math.round(text.length / 1024)} KB) volta igual`);
  const p = sanitize({ name: 'x'.repeat(40), color: 9, campaign: { map: 'nada', difficulty: 'impossivel' }, best: { clareira: 7, nada: 3 } });
  ok(p.name.length === 16 && p.color === 3 && p.campaign.map === 'clareira' && p.campaign.difficulty === 'normal' && p.best.clareira === 7 && !('nada' in p.best), 'save mexido volta para valores válidos');
}

console.log(failed ? `\n${failed} verificação(ões) falharam.` : '\nTudo certo.');
process.exit(failed ? 1 : 0);
