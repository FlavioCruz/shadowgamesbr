// Testes do Bota-Abaixo: as contas (etapas, equipes, preços, melhorias, o tempo passando com e sem o jogo
// aberto, a Nova Terra), quanto tempo leva para pôr o planeta abaixo, os quarteirões de cada tema, as
// ferramentas da obra (golpe, dinamite, implosão, raio, o prédio que desmorona), o mapa-múndi e o save.
// Rodar: node tests/bota-abaixo.mjs
import * as E from '../src/games/bota-abaixo/core/economy.js';
import { STAGES, STAGE_START, TOTAL_BUILDINGS, CREWS, TOOLS, UPGRADES, HANDS, OFFLINE_CAP, CREW_TIERS } from '../src/games/bota-abaixo/config/economy.js';
import { generateBlock, standing, BUILDING, HEIGHTS, GROUND, SIZE } from '../src/games/bota-abaixo/world/block.js';
import { createSite } from '../src/games/bota-abaixo/core/site.js';
import { buildMap, REGIONS, HOME, progressMoment } from '../src/games/bota-abaixo/world/globe.js';
import { sanitize } from '../src/games/bota-abaixo/state.js';
import { makeRng } from '../src/shared/voxel/noise.js';
import { VOXEL } from '../src/shared/voxel/materials.js';

let failed = 0;
const ok = (cond, msg) => {
  if (!cond) failed++;
  console.log(`${cond ? '  ✓' : '  ✘'} ${msg}`);
};
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));

/* ---------------------------------------------------------------- tabelas */
console.log('Tabelas');
ok(STAGES.length === 10 && STAGES.at(-1).manual && STAGES.at(-1).count === 1 && STAGES.slice(0, -1).every(s => !s.manual), '10 etapas, da sua rua até a Antártida (a última só no braço, com 1 construção)');
ok(STAGES.slice(1, -1).every((s, i) => s.count > STAGES[i].count && s.value > STAGES[i].value), 'cada etapa tem mais prédios e cada prédio vale mais');
ok(STAGE_START[0] === 0 && STAGE_START.length === STAGES.length + 1 && TOTAL_BUILDINGS === STAGE_START.at(-1) && TOTAL_BUILDINGS > 3e9, `${(TOTAL_BUILDINGS / 1e9).toFixed(2)} bilhões de construções no planeta`);
ok(CREWS.every((c, i) => c.n && c.icon && (i === 0 || (c.cost > CREWS[i - 1].cost && c.rate > CREWS[i - 1].rate))), 'equipes: cada uma mais cara e mais rápida que a anterior');
ok(TOOLS[0].id === 'marreta' && TOOLS[0].cost === 0 && TOOLS.every((t, i) => t.n && t.d && t.icon && (i === 0 || (t.cost > TOOLS[i - 1].cost && t.mult > TOOLS[i - 1].mult))), 'ferramentas: a marreta de graça; cada uma mais cara e mais rendosa');
ok(UPGRADES.every(u => u.n && u.d && u.cost > 0 && u.mult > 1 && ['money', 'crews', 'hands'].includes(u.kind)), 'melhorias com nome, descrição, preço e efeito');
ok(Object.keys(HEIGHTS).every(th => STAGES.some(s => s.theme === th)) && STAGES.every(s => HEIGHTS[s.theme]), 'cada etapa tem um tema de quarteirão (e todo tema é usado)');

/* ---------------------------------------------------------------- contas */
console.log('Contas');
{
  const g = E.freshGame();
  ok(E.stageIndex(g) === 0 && E.crewRate(g) === 0 && E.income(g) === 0 && g.tools.join() === 'marreta', 'jogo novo: sua rua, nenhuma equipe, só a marreta');
  const c = CREWS[0];
  ok(!E.buyCrew(g, c.id) && E.owned(g, c.id) === 0, 'sem dinheiro não contrata');
  g.money = 1e6;
  ok(E.crewCost(g, c) === c.cost && near(E.crewCost(g, c, 3), c.cost * (1 + 1.15 + 1.15 ** 2)), 'o preço sobe 15% a cada uma (×3 = soma das três)');
  const before = g.money;
  ok(E.buyCrew(g, c.id, 3) && E.owned(g, c.id) === 3 && near(before - g.money, c.cost * (1 + 1.15 + 1.15 ** 2)), 'contrata três de uma vez e paga certo');
  ok(near(E.crewRate(g), 3 * c.rate), 'três pedreiros: três vezes os prédios por segundo');
  // melhoria da equipe: só com 10
  ok(!E.buyTier(g, c.id), 'melhoria da equipe só com 10 nela');
  E.buyCrew(g, c.id, 7);
  const r0 = E.crewUnitRate(g, c);
  ok(E.buyTier(g, c.id) && near(E.crewUnitRate(g, c), r0 * 2) && E.nextTier(g, c)?.at === CREW_TIERS[1].at, 'com 10: a melhoria dobra o que cada uma faz; a próxima é com 25');
  // melhorias gerais
  const rc = E.crewRate(g);
  ok(E.buyUpgrade(g, 'prefeitura') && near(E.crewRate(g), rc * 1.5) && !E.buyUpgrade(g, 'prefeitura'), 'contrato com a prefeitura: equipes 50% mais rápidas (uma vez só)');
  const v0 = E.buildingValue(g);
  ok(E.buyUpgrade(g, 'cacambas') && near(E.buildingValue(g), v0 * 1.5), 'caçambas: cada prédio paga 50% a mais');
  const h0 = E.handsMult(g);
  ok(E.buyTool(g, 'britadeira') && g.tool === 'britadeira' && near(E.handsMult(g), (h0 * TOOLS[1].mult) / TOOLS[0].mult) && !E.buyTool(g, 'britadeira'), 'a britadeira: vira a ferramenta da mão e rende mais na obra');
  ok(!E.buyTool(g, 'raio') && !g.tools.includes('raio'), 'o raio orbital é caro demais para agora');
}
{
  // o tempo passando: prédios e dinheiro
  const g = E.freshGame();
  g.crews.pedreiro = 10;
  const r = E.crewRate(g),
    v = E.buildingValue(g);
  const out = E.advance(g, 5);
  ok(near(out.buildings, r * 5) && near(out.money, r * 5 * v) && near(g.money, out.money) && near(g.done, r * 5), '5 s de equipe: prédios = ritmo × tempo; dinheiro = prédios × valor');
  // atravessa etapas: cada uma paga o seu valor e o ritmo sobe com o bônus da etapa
  const h = E.freshGame();
  h.crews.satelite = 5;
  h.done = STAGE_START[1] - 1;
  const r0 = E.crewRate(h);
  const o2 = E.advance(h, 10);
  ok(o2.stages.includes(1) && E.stageIndex(h) >= 1 && E.crewRate(h) > r0, 'atravessa a etapa (avisa qual é a nova) e as equipes ficam mais rápidas');
  // para na Antártida
  h.done = STAGE_START[9] - 50;
  const o3 = E.advance(h, 3600);
  ok(h.done === STAGE_START[9] && E.stageIndex(h) === 9 && E.crewRate(h) === 0 && o3.stages.includes(9) && !h.won, 'as equipes param na Antártida: a última construção é só no braço');
  // offline: no máximo 8 h
  const a = E.freshGame(),
    b = E.freshGame();
  a.crews.pedreiro = b.crews.pedreiro = 5;
  E.offline(a, 3 * 24 * 3600);
  E.advance(b, OFFLINE_CAP);
  ok(near(a.done, b.done) && near(a.money, b.money) && OFFLINE_CAP === 8 * 3600, 'com o jogo fechado: até 8 horas de trabalho');
  ok(E.offline(E.freshGame(), -50).buildings === 0, 'tempo negativo (relógio mexido) não faz nada');
}
{
  // a obra: prédio, blocos, quarteirão
  const g = E.freshGame();
  const v = E.buildingValue(g);
  const r = E.handsBuilding(g);
  ok(near(r.money, v * HANDS.perBuilding) && g.done === 1 && g.stats.hands === 1 && r.stage === null, `prédio do quarteirão abaixo: conta 1 e paga ${HANDS.perBuilding}× o valor`);
  ok(near(E.handsVoxels(g, 0.5), v * HANDS.perVoxels * 0.5), 'os blocos pingam dinheiro pela fração do prédio');
  const m0 = g.money;
  E.handsBlock(g);
  ok(g.block === 1 && near(g.money - m0, v * HANDS.blockBonus), 'quarteirão limpo: bônus');
  g.done = STAGE_START[1] - 0.5;
  const r2 = E.handsBuilding(g);
  ok(r2.stage === 1 && g.done === STAGE_START[1], 'o último prédio da rua abre o bairro (e não passa do fim da etapa)');
  // a última construção: vitória
  g.done = STAGE_START[9];
  ok(E.stageIndex(g) === 9 && E.planetFraction(g) < 1, 'na Antártida: falta uma construção');
  E.handsBuilding(g);
  ok(g.won && E.planetFraction(g) === 1, 'a estação polar abaixo: o planeta inteiro foi');
  // Nova Terra
  g.stats.buildings = 123;
  E.newEarth(g);
  ok(g.planets === 1 && g.done === 0 && g.money === 0 && !g.won && g.tools.join() === 'marreta' && g.stats.buildings === 123 && E.prestigeMult(g) === 2, 'Nova Terra: recomeça da rua, com tudo rendendo 2× (as estatísticas ficam)');
}

/* ---------------------------------------------------------------- ritmo */
console.log('Ritmo');
{
  // um jogador que joga a obra 30% do tempo e compra sempre o que rende mais pelo preço
  const HANDT = { marreta: 30, britadeira: 18, bola: 11, garra: 8, dinamite: 6, implosao: 4, raio: 3 };
  const active = 0.3;
  const g = E.freshGame();
  let t = 0,
    handT = 0,
    built = 0;
  const handIncome = () => ((E.buildingValue(g) * (HANDS.perBuilding + HANDS.perVoxels) * E.handsMult(g) + (E.buildingValue(g) * HANDS.blockBonus * E.handsMult(g) + E.income(g) * HANDS.blockSeconds) / 6) / HANDT[g.tool]) * active;
  const dt = 2;
  while (t < 6 * 3600 && E.stageIndex(g) < STAGES.length - 1) {
    t += dt;
    E.advance(g, dt);
    handT += dt * active;
    if (handT >= HANDT[g.tool]) {
      handT = 0;
      E.handsBuilding(g);
      E.handsVoxels(g, 1);
      if (++built % 6 === 0) E.handsBlock(g);
    }
    for (let k = 0; k < 20; k++) {
      const inc0 = E.income(g) + handIncome();
      let best = null;
      const consider = (cost, apply, undo) => {
        apply();
        const gain = E.income(g) + handIncome() - inc0;
        undo();
        if (gain > 0 && (!best || cost / gain < best.pay)) best = { pay: cost / gain, cost, apply };
      };
      for (const c of CREWS) consider(E.crewCost(g, c), () => (g.crews[c.id] = E.owned(g, c.id) + 1), () => (g.crews[c.id] -= 1));
      for (const c of CREWS) {
        const nt = E.nextTier(g, c);
        if (nt && E.owned(g, c.id) >= nt.at) consider(nt.cost, () => (g.tiers[c.id] = E.tierOf(g, c.id) + 1), () => (g.tiers[c.id] -= 1));
      }
      for (const u of UPGRADES) if (!g.upgrades.includes(u.id)) consider(u.cost, () => g.upgrades.push(u.id), () => g.upgrades.pop());
      for (const tl of TOOLS)
        if (!g.tools.includes(tl.id)) {
          const old = g.tool;
          consider(tl.cost, () => (g.tools.push(tl.id), (g.tool = tl.id)), () => (g.tools.pop(), (g.tool = old)));
        }
      if (!best || best.cost > g.money) break;
      g.money -= best.cost;
      best.apply();
    }
  }
  const min = Math.round(t / 60);
  ok(E.stageIndex(g) === 9 && min > 45 && min < 180, `da rua até a Antártida em ${min} min de jogo (jogando a obra 30% do tempo; esperado entre 45 min e 3 h)`);
  ok(g.tools.includes('raio') && CREWS.every(c => E.owned(g, c.id) > 0), 'no caminho: todas as ferramentas e todas as equipes');
}

/* ---------------------------------------------------------------- quarteirões */
console.log('Quarteirões');
for (const theme of Object.keys(HEIGHTS)) {
  const { world, buildings, info } = generateBlock(theme, 7);
  const problems = [];
  for (const b of buildings) {
    if (!b.total || b.keys.length !== b.total || b.mats.length !== b.total) problems.push(`${b.kind}: contagem`);
    if (b.x0 < 0 || b.z0 < 0 || b.x1 >= SIZE || b.z1 >= SIZE || b.h > world.sy) problems.push(`${b.kind}: fora do mundo`);
    if (standing(world, b) !== b.total) problems.push(`${b.kind}: não está todo de pé`);
    const xyz = [0, 0, 0];
    for (let i = 0; i < b.keys.length; i += 97) {
      world.unkey(b.keys[i], xyz);
      if (!BUILDING[world.get(xyz[0], xyz[1], xyz[2])] || xyz[1] <= GROUND) problems.push(`${b.kind}: bloco que não é de prédio`);
    }
  }
  const again = generateBlock(theme, 7);
  const same = again.buildings.length === buildings.length && again.buildings.every((b, i) => b.total === buildings[i].total && b.kind === buildings[i].kind);
  ok(buildings.length >= (theme === 'arranhaceu' ? 3 : 4) && !problems.length && same && (theme === 'polo' || info.street), `${theme}: ${buildings.length} prédios (${[...new Set(buildings.map(b => b.kind))].join(', ')}), todos de pé, iguais com a mesma semente${problems.length ? ' — ' + problems.slice(0, 4).join('; ') : ''}`);
}
{
  const a = generateBlock('rua', 1),
    b = generateBlock('rua', 2);
  ok(a.buildings.map(x => x.total).join() !== b.buildings.map(x => x.total).join(), 'sementes diferentes, ruas diferentes');
}

/* ---------------------------------------------------------------- a obra */
console.log('A obra');
/** Mira na fachada de um prédio: raio horizontal vindo da rua (ou de fora do quarteirão). */
function aim(site, b, yv, fx = 0.5) {
  const w = site.world;
  const x = b.x0 + 0.5 + (b.x1 - b.x0) * fx;
  for (const [oz, dz] of [
    [-2, 1],
    [SIZE + 2, -1]
  ]) {
    const hit = w.raycast(x * VOXEL, (yv + 0.5) * VOXEL, oz * VOXEL, 0, 0, dz, SIZE * VOXEL + 4, m => m !== 0);
    if (hit && site.buildingAt(hit.x, hit.z) === b) return hit;
  }
  return null;
}
const steps = (site, s) => {
  for (let i = 0; i < Math.round(s * 30); i++) site.step(1 / 30);
};
{
  const site = createSite({ theme: 'rua', seed: 3, rng: makeRng(5) });
  const b = site.buildings[0];
  const hit = aim(site, b, GROUND + 3);
  ok(!!hit, 'acha a fachada da casa');
  site.use('marreta', hit);
  steps(site, 0.5);
  const hitE = site.events.find(e => e.t === 'hit'),
    chunk = site.events.find(e => e.t === 'chunk' && e.id === b.id);
  ok(hitE && hitE.n > 0 && chunk && chunk.share > 0 && b.left < b.total && !b.down, `marretada: tira ${hitE?.n} blocos e o dinheiro pinga (${((chunk?.share || 0) * 100).toFixed(1)}% da casa)`);
  site.events.length = 0;
  ok(!site.use('marreta', hit, true), 'a marreta não repete segurando');
  // dinamite: acende e explode em 1,5 s
  const h2 = aim(site, b, GROUND + 4, 0.2); // longe do buraco da marreta
  const left = b.left;
  ok(site.use('dinamite', h2) && site.charges.length === 1, 'dinamite posta');
  steps(site, 1);
  ok(!site.events.some(e => e.t === 'boom'), 'ainda não explodiu (1 s)');
  steps(site, 1);
  ok(site.events.some(e => e.t === 'boom') && site.charges.length === 0 && (b.left < left || b.down), 'explodiu e levou um pedaço');
}
{
  // implosão: o prédio desce inteiro
  const site = createSite({ theme: 'cidade', seed: 4, rng: makeRng(2) });
  const b = site.buildings.find(x => x.h > GROUND + 20) || site.buildings[0];
  const hit = aim(site, b, GROUND + 2);
  ok(site.use('implosao', hit), `implosão no ${b.kind}`);
  let t = 0;
  while (!b.down && t < 30) {
    steps(site, 0.5);
    t += 0.5;
  }
  ok(b.down && site.events.some(e => e.t === 'down' && e.id === b.id), `o ${b.kind} foi abaixo em ${t.toFixed(1)} s`);
  ok(!site.use('implosao', hit) || site.buildingAt(hit.x, hit.z) !== b, 'não implode o mesmo prédio duas vezes');
  // o entulho assenta (o quarteirão fica parado)
  let s = 0;
  while (site.busy() && s < 60) {
    steps(site, 1);
    s++;
  }
  ok(!site.busy(), `o entulho assentou (${s} s)`);
}
{
  // raio orbital: corta a coluna inteira
  const site = createSite({ theme: 'metropole', seed: 5, rng: makeRng(3) });
  const b = site.buildings[0];
  const hit = aim(site, b, GROUND + 10);
  const before = b.left;
  site.use('raio', hit);
  steps(site, 0.5);
  const beam = site.events.find(e => e.t === 'beam');
  ok(beam && beam.n > 50 && b.left < before, `raio orbital: ${beam?.n} blocos de cima a baixo`);
}
{
  // o quarteirão inteiro: cada casa abaixo e o bônus de quarteirão limpo
  const site = createSite({ theme: 'rua', seed: 9, rng: makeRng(4) });
  for (const b of site.buildings) {
    const hit = aim(site, b, GROUND + 2);
    if (hit) site.use('implosao', hit);
    steps(site, 0.3);
  }
  let t = 0;
  while (!site.cleared && t < 60) {
    steps(site, 1);
    t++;
  }
  ok(site.cleared && site.remaining() === 0 && site.progress() === 1 && site.events.filter(e => e.t === 'down').length === site.buildings.length, `rua inteira abaixo em ${t} s: quarteirão limpo`);
}

/* ---------------------------------------------------------------- mapa */
console.log('Mapa');
{
  const W = 360,
    H = 180;
  const map = buildMap(W, H);
  const at = (lon, lat) => Math.floor(((90 - lat) / 180) * H) * W + Math.floor(((lon + 180) / 360) * W);
  const reg = (lon, lat) => REGIONS[map.region[at(lon, lat)]];
  const places = [
    ['BR', -47, -15, 'Brasília'],
    ['BR', -60, -3, 'Manaus'],
    ['SA', -58, -34.6, 'Buenos Aires'],
    ['SA', -70.6, -33.4, 'Santiago'],
    ['NA', -99, 19.4, 'Cidade do México'],
    ['NA', -87.6, 41.9, 'Chicago'],
    ['NA', -74, 40.7, 'Nova York'],
    ['EU', 2.3, 48.8, 'Paris'],
    ['EU', 37.6, 55.7, 'Moscou'],
    ['AF', 31.2, 30, 'Cairo'],
    ['AF', 18.4, -33.9, 'Cidade do Cabo'],
    ['AS', 116.4, 39.9, 'Pequim'],
    ['AS', 77.2, 28.6, 'Nova Délhi'],
    ['OC', 151.2, -33.8, 'Sydney'],
    ['AN', 0, -80, 'polo sul'],
    ['', -30, 0, 'meio do Atlântico'],
    ['', -150, 0, 'meio do Pacífico']
  ];
  const wrong = places.filter(([r, lon, lat]) => reg(lon, lat) !== r).map(p => `${p[3]} (${reg(p[1], p[2]) || 'mar'})`);
  ok(!wrong.length, `continentes no lugar: ${places.length} cidades e mares${wrong.length ? ' — errado: ' + wrong.join(', ') : ''}`);
  const STAGE_OF = { BR: [3, 5], SA: [5, 6], NA: [6, 7], EU: [7, 8], AF: [7, 8], AS: [8, 9], OC: [8, 9], AN: [9, 10] };
  const bad = [];
  let land = 0;
  for (let i = 0; i < W * H; i++) {
    const r = REGIONS[map.region[i]];
    if (!r) {
      if (map.order[i] !== Infinity) bad.push('mar com momento');
      continue;
    }
    land++;
    const [a, b] = STAGE_OF[r];
    if (!(map.order[i] >= a && map.order[i] < b)) bad.push(`${r}: ${map.order[i].toFixed(2)}`);
  }
  ok(!bad.length && land > W * H * 0.2, `cada pixel de terra cai na etapa da sua região (${((land / (W * H)) * 100).toFixed(0)}% do mapa é terra)${bad.length ? ' — ' + bad.slice(0, 4).join(', ') : ''}`);
  const home = map.order[at(HOME[0], HOME[1])];
  ok(home >= 3 && home < 3.05, 'a demolição no mapa começa na sua cidade (o estado de São Paulo)');
  ok(map.order[at(-47, -15)] > home && map.order[at(-60, -3)] > map.order[at(-47, -15)], 'e se espalha pelo Brasil a partir dela');
  ok(progressMoment(4, 0.5) === 4.5 && progressMoment(2, 7) === 3 && progressMoment(5, -1) === 5, 'momento do jogo = etapa + fração (sem passar de 0 a 1)');
}

/* ---------------------------------------------------------------- save */
console.log('Save');
{
  const s = sanitize({ game: { money: -5, done: 1e20, crews: { pedreiro: 3.7, fantasma: 9 }, tiers: { pedreiro: 99 }, upgrades: ['cacambas', 'x'], tools: ['raio', 'nada'], tool: 'nada', planets: 'abc', won: true }, settings: { volume: 0.3 }, seen: 'ontem' });
  const g = s.game;
  ok(g.money === 0 && g.done === TOTAL_BUILDINGS && g.crews.pedreiro === 3 && !('fantasma' in g.crews) && g.tiers.pedreiro === CREW_TIERS.length, 'save mexido: dinheiro negativo zera, equipe inventada some, números presos ao limite');
  ok(g.upgrades.join() === 'cacambas' && g.tools.join() === 'marreta,raio' && g.tool === 'marreta' && g.planets === 0 && g.won, 'melhorias e ferramentas só as que existem (a marreta sempre)');
  ok(s.settings.volume === 0.3 && s.settings.shake === true && s.seen === 0 && s.started === false, 'configurações completam com o padrão');
  const fresh = sanitize(null);
  ok(fresh.game.done === 0 && fresh.game.tools.join() === 'marreta' && !fresh.game.won, 'sem save: jogo novo');
  ok(!sanitize({ game: { done: 10, won: true } }).game.won, 'vitória só com o planeta inteiro abaixo');
}

console.log(failed ? `\n${failed} verificação(ões) falharam.` : '\nTudo certo.');
process.exit(failed ? 1 : 0);
