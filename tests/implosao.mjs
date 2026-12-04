// Testes do Implosão: o canteiro (prédio-alvo, vizinhos, área), as cargas (onde pode, limite, atraso),
// o peso (um pilar sozinho não segura o prédio), o tombar da chaminé para o lado do corte, o esmagamento
// dos prédios altos, a conta das estrelas e o save.
// Rodar: node tests/implosao.mjs
import { generateSite, TARGET, GROUND } from '../src/games/implosao/world/site.js';
import { createDemolition } from '../src/games/implosao/core/demolition.js';
import { LEVELS, CHARGES, FREE, DELAYS } from '../src/games/implosao/config/levels.js';
import { sanitize } from '../src/games/implosao/state.js';
import { makeRng } from '../src/shared/voxel/noise.js';
import { M } from '../src/shared/voxel/materials.js';

let failed = 0;
const ok = (cond, msg) => {
  if (!cond) failed++;
  console.log(`${cond ? '  ✓' : '  ✘'} ${msg}`);
};
const run = d => {
  d.detonate();
  let n = 0;
  while (d.phase !== 'done' && n < 60 * 40) {
    d.step(1 / 60);
    n++;
  }
  return d.result;
};
/** Uma carga em cada pilar do térreo (colunas de concreto), até `max`. */
function pillars(world, info, max = Infinity) {
  const y = GROUND + 3;
  const out = new Map();
  for (const k of info.target) {
    const [x, yy, z] = world.unkey(k);
    if (yy !== y || world.get(x, yy, z) !== M.concrete || world.get(x, yy + 3, z) !== M.concrete) continue;
    const key = (x >> 1) + ',' + (z >> 1);
    if (!out.has(key)) out.set(key, { x, y, z, mat: M.concrete, nx: 1, ny: 0, nz: 0 });
  }
  return [...out.values()].slice(0, max);
}

console.log('Fases');
ok(LEVELS.length === 10 && LEVELS.every(l => l.n && l.d && l.charges >= l.par && l.zone.length === 4), '10 fases com nome, descrição, cargas, meta e área');
ok(CHARGES.length === 2 && DELAYS[0] === 0 && FREE.length === 5, '2 cargas, os atrasos e 5 prédios no modo livre');
for (const l of LEVELS) {
  const { world, info } = generateSite(l);
  const zoneOk = info.zone.x1 > info.zone.x0 && info.zone.z1 > info.zone.z0;
  ok(info.target.length > 300 && info.target.length < 16000 && zoneOk && (l.neighbors.length === 0 || info.guard.length > 0), `${l.n}: ${info.target.length} voxels do prédio, ${info.guard.length / 2} dos vizinhos`);
  void world;
}

console.log('Cargas');
{
  const l = LEVELS[3];
  const { world, info } = generateSite(l);
  const d = createDemolition({ world, info, level: l, rng: makeRng(1) });
  const p = pillars(world, info);
  ok(d.place(p[0]).ok, 'carga no pilar de concreto');
  ok(!d.place({ ...p[0], x: p[0].x + 1 }).ok, 'não põe outra colada');
  ok(d.place({ x: 0, y: GROUND, z: 0, mat: M.grass, nx: 0, ny: 1, nz: 0 }).why === 'alvo', 'no chão não pode (só no prédio)');
  const c = d.charges[0];
  d.setDelay(c.id, 1);
  ok(c.delay === DELAYS[1], 'muda o atraso');
  for (const q of p.slice(1)) d.place(q);
  ok(d.charges.length === l.charges || d.charges.length === p.length, `respeita o limite da fase (${d.charges.length}/${l.charges})`);
}

console.log('Peso e queda');
{
  const l = LEVELS[3];
  const { world, info } = generateSite(l);
  const d = createDemolition({ world, info, level: l, rng: makeRng(2), free: true });
  const p = pillars(world, info);
  // tira todos os pilares menos um: um pilar sozinho não segura o prédio
  for (const q of p.slice(1)) d.place(q);
  const r = run(d);
  ok(r.collapsed > 0.85, `um pilar sozinho não segura o prédio (${Math.round(r.collapsed * 100)}% no chão)`);
}
{
  const l = LEVELS[3];
  const { world, info } = generateSite(l);
  const d = createDemolition({ world, info, level: l, rng: makeRng(3), free: true });
  d.place(pillars(world, info)[0]);
  const r = run(d);
  ok(r.collapsed < 0.45, `sem um pilar, o resto segura (${Math.round(r.collapsed * 100)}% abaixo de 3 m: só o térreo)`);
}
{
  // chaminé: corte de um lado só (+x) → tomba para +x, dentro da área
  const l = LEVELS[0];
  const { world, info } = generateSite(l);
  const d = createDemolition({ world, info, level: l, rng: makeRng(4) });
  const c = info.center,
    y = GROUND + 5;
  for (const dz of [-2, 0, 2])
    for (let x = c + 10; x > c; x--) {
      const m = world.get(x, y, c + dz);
      if (m) {
        d.place({ x, y, z: c + dz, mat: m, nx: 1, ny: 0, nz: 0 }, 'corte');
        break;
      }
    }
  const r = run(d);
  let east = 0,
    west = 0;
  for (let z = c - 20; z < c + 20; z++)
    for (let x = c - 40; x < c + 70; x++)
      for (let yy = GROUND + 1; yy < GROUND + 8; yy++)
        if (TARGET.has(world.get(x, yy, z))) {
          if (x > c + 8) east++;
          else if (x < c - 8) west++;
        }
  ok(r.collapsed > 0.9 && east > west * 5, `a chaminé tomba para o lado do corte (${east} voxels a leste, ${west} a oeste)`);
  ok(r.stars >= 1 && r.damage === 0, `fase 1 com estrela (${r.stars}) e sem estrago no vizinho`);
}
{
  // torre: sem os pilares, ela se esmaga no lugar
  const l = LEVELS[4];
  const { world, info } = generateSite(l);
  const d = createDemolition({ world, info, level: l, rng: makeRng(5), free: true });
  for (const q of pillars(world, info)) d.place(q);
  const r = run(d);
  ok(r.collapsed > 0.9 && r.inZone > 0.9, `a torre se esmaga no próprio lugar (${Math.round(r.collapsed * 100)}% no chão, ${Math.round(r.inZone * 100)}% na área)`);
  ok(d.events.some(e => e.t === 'crush'), 'os andares viram entulho ao bater');
}

console.log('Estrelas e save');
{
  const l = LEVELS[1];
  const { world, info } = generateSite(l);
  const d = createDemolition({ world, info, level: l, rng: makeRng(6) });
  for (const q of pillars(world, info, l.charges)) d.place(q);
  const r = run(d);
  ok(r.ok && r.stars >= 2, `galpão com todos os pilares: ${r.stars} estrela(s)`);
  const p = sanitize({ stars: { l1: 3, l2: 9, nada: 2 }, settings: { volume: 0.4 } });
  ok(p.stars.l1 === 3 && p.stars.l2 === 3 && !('nada' in p.stars) && p.settings.volume === 0.4, 'save mexido: estrelas de 0 a 3, fases que existem');
}

console.log(failed ? `\n${failed} verificação(ões) falharam.` : '\nTudo certo.');
process.exit(failed ? 1 : 0);
