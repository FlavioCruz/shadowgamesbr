// Testes de unidade do Lasca a Lasca (sem navegador): floresta, mira, economia, loja, save e a curva de
// progressão medida pelo simulador (scripts/balance-lasca.mjs).
// Uso: node tests/lasca.mjs (também roda em `npm run test:unit`).
const G = '../src/games/lasca-a-lasca/';
const C = await import(G + 'config.js');
const E = await import(G + 'economy.js');
const S = await import(G + 'state.js');
const F = await import(G + 'world/forest.js');
const T = await import(G + 'world/terrain.js');
const { shopItems, buy, TABS } = await import(G + 'game/shopItems.js');
const P = await import(G + 'game/progress.js');
const { createCrew, crossesFactory, waypoint } = await import(G + 'game/crew.js');
const { simulate, minuteOf, playerSupply } = await import('../scripts/balance-lasca.mjs');

let failures = 0;
const kgOf = kg => `${kg.toFixed(2)} kg`;
const ok = (cond, msg) => {
  console.log(`${cond ? '  ✔' : '  ✘'} ${msg}`);
  if (!cond) failures++;
};
const near = (a, b, msg, eps = 1e-6) => ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${msg} (${a} ≈ ${b})`);

console.log('\n=== floresta ===');
{
  const forest = F.createForest(),
    again = F.createForest();
  ok(forest.trees.length > 3000 && JSON.stringify(forest.trees.slice(0, 50)) === JSON.stringify(again.trees.slice(0, 50)), `floresta grande e sempre igual (${forest.trees.length} árvores)`);
  ok(forest.trees.slice(C.STARTERS.length).every(t => Math.hypot(t.x, t.z) >= C.WORLD.clearing), 'nenhuma árvore na clareira da fábrica (só as três do começo)');
  ok(new Set(forest.trees.map(t => t.kind)).size === Object.keys(C.SPECIES).length, 'as três espécies aparecem');
  const eye = { x: C.SPAWN.x, y: T.heightAt(C.SPAWN.x, C.SPAWN.z) + C.PLAYER.eye, z: C.SPAWN.z },
    forward = { x: -Math.sin(C.SPAWN.yaw), y: 0, z: -Math.cos(C.SPAWN.yaw) },
    now = Date.now(),
    aimed = forest.pick(eye, forward, C.TOOLS[0].reach, T.heightAt, now);
  ok(aimed?.tree.id === 0, 'de onde se começa, a primeira árvore já está na mira (dá para arrancar sem andar)');
  ok(!forest.pick(eye, { x: 0, y: 1, z: 0 }, 5, T.heightAt, now), 'olhando para o céu não há tronco na mira');
  const tree = aimed.tree;
  near(forest.take(tree, 0.5, now), 0.5, 'arrancar tira a madeira pedida');
  ok(forest.take(tree, 1e9, now) === tree.maxWood - 0.5 && tree.felledAt === now, 'a madeira acaba e a árvore cai (vira toco)');
  ok(!forest.pick(eye, forward, C.TOOLS[0].reach, T.heightAt, now), 'toco não fica na mira');
  const later = s => now + s * 1000;
  ok(F.growthOf(tree, later(C.REGROW.stump - 1)) === 0 && F.growthOf(tree, later(C.REGROW.stump + C.REGROW.grow / 2)) > 0.4, 'toco, depois muda crescendo');
  forest.regrow(later(C.REGROW.stump + C.REGROW.grow + 1));
  ok(tree.felledAt === 0 && tree.wood === tree.maxWood, 'a árvore volta a ser adulta, com a madeira cheia');
  forest.take(forest.trees[5], 10, now);
  const changes = forest.exportChanges(),
    loaded = F.createForest();
  loaded.importChanges(changes);
  ok(changes.length === 1 && loaded.trees[5].wood === forest.trees[5].wood, 'o save guarda só as árvores mexidas, e elas voltam iguais');
  const side = { x: 2, y: 1, z: 0 },
    trunk = { x: 0, z: 0, r: 0.5, kind: 'pinheiro', scale: 1 };
  near(F.rayTrunk({ x: 5, y: 1, z: 0 }, { x: -1, y: 0, z: 0 }, trunk, 0), 5 - 0.65, 'raio de frente acerta a casca do tronco');
  ok(F.rayTrunk(side, { x: 1, y: 0, z: 0 }, trunk, 0) === null, 'raio para o outro lado não acerta');
  ok(F.rayTrunk({ x: 5, y: 40, z: 0 }, { x: -1, y: 0, z: 0 }, trunk, 0) === null, 'raio acima da copa não acerta');
}

console.log('\n=== terreno ===');
{
  ok(T.heightAt(0, 0) === 0 && Math.abs(T.heightAt(10, 10)) < 1e-9, 'clareira da fábrica plana');
  ok(T.heightAt(C.WORLD.radius, 0) > 8, 'morros na borda do mapa');
  const spot = { x: 1000, z: 0 };
  T.confineToWorld(spot);
  ok(Math.hypot(spot.x, spot.z) <= C.WORLD.radius, 'ninguém sai do mapa');
  const [r, g, b] = T.groundColor(0, 0),
    [gr, gg] = T.groundColor(120, 37);
  ok(r > g && gg > gr, 'terra na clareira, grama na floresta');
}

console.log('\n=== economia ===');
{
  const s = S.freshState();
  near(E.ripRate(s), C.TOOLS[0].rate, 'começa com as mãos');
  s.strength = 2;
  near(E.ripRate(s), C.TOOLS[0].rate * C.STRENGTH.mult ** 2, 'Força multiplica o que se arranca');
  ok(C.TOOLS.every((t, i) => i === 0 || (t.rate > C.TOOLS[i - 1].rate && t.c > C.TOOLS[i - 1].c)), 'cada ferramenta arranca mais e custa mais que a anterior');
  ok(C.BAGS.every((b, i) => i === 0 || (b.cap > C.BAGS[i - 1].cap && b.c > C.BAGS[i - 1].c)), 'cada carga leva mais e custa mais que a anterior');
  ok(C.VEHICLES.every((v, i) => i === 0 || (v.cap > C.VEHICLES[i - 1].cap && v.c > C.VEHICLES[i - 1].c)), 'cada veículo leva mais e custa mais que o anterior');
  const vehicle = C.VEHICLES[0];
  s.reinforce = 3;
  near(E.vehicleCapacity(s, vehicle), vehicle.cap * C.REINFORCE.mult ** 3, 'Reforço aumenta também a caçamba dos veículos');
  near(E.vehiclePullTime(s, vehicle), vehicle.pull / C.STRENGTH.mult ** 2, 'Força acelera também a garra');
  ok(E.palitoPrice(C.PALITOS.length) === E.palitoPrice(C.PALITOS.length - 1) * 2 && isFinite(E.palitoCost(40)), 'depois do último palito vêm ✦1, ✦2… (sem fim)');
  const f = S.freshState();
  f.stock = 10;
  E.runFactory(f, 1);
  near(f.stock, 10 - C.FACTORY.base, 'a fábrica transforma a madeira do funil no ritmo dela');
  ok(f.money === 0 && f.readyPalitos === C.FACTORY.base * C.PALITOS_PER_KG, 'sem vendedor automático, os palitos esperam a venda');
  const value = E.sellPalitos(f);
  ok(f.money === value && value > 0 && f.readyPalitos === 0, 'vender os palitos prontos');
  const raw = E.sellRawWood(f);
  near(raw, (10 - C.FACTORY.base) * E.rawValuePerKg(f), 'madeira crua vendida pela metade do palito simples');
  const idle = S.freshState();
  Object.assign(idle, { stock: 1e9, auto: true });
  const off = E.offlineProgress(idle, 100 * 3600);
  ok(off.seconds === C.OFFLINE.hours * 3600 && idle.money > 0, `com o jogo fechado a fábrica trabalha até ${C.OFFLINE.hours} h`);
}

console.log('\n=== loja ===');
{
  const s = S.freshState();
  s.money = 1e12;
  ok(buy(s, 'tool:4').ok && s.tool === 4, 'comprar uma ferramenta mais forte troca a ferramenta');
  ok(!buy(s, 'tool:2').ok && s.tool === 4, 'não dá para voltar para uma ferramenta mais fraca');
  ok(shopItems('pe', s).filter(i => i.key.startsWith('tool:'))[0].key === 'tool:4', 'as ferramentas que ficaram para trás somem da loja');
  ok(buy(s, 'vehicle:trator').ok && s.vehicles.trator && !buy(s, 'vehicle:trator').ok, 'veículo se compra uma vez só');
  ok(shopItems('veiculos', s).find(i => i.key === 'vehicle:trator').status === 'use', 'veículo comprado vira "Usar"');
  s.readyValue = 50;
  const before = s.money;
  ok(buy(s, 'auto').ok && s.auto && s.money === before - C.FACTORY.autoSeller + 50, 'o vendedor automático vende o que estava pronto');
  const poor = S.freshState();
  ok(!buy(poor, 'tool:1').ok && poor.money === 0, 'sem dinheiro não compra');
  ok(TABS.every(tab => shopItems(tab.id, s).length > 0), `as ${TABS.length} abas têm itens`);
}

console.log('\n=== save ===');
{
  const fixed = S.sanitize({ money: NaN, tool: 99, bag: -3, vehicles: { trator: { load: 'x' }, foguete: {} }, driving: 'foguete', trees: 'x' });
  ok(fixed.money === 0 && fixed.tool === C.TOOLS.length - 1 && fixed.bag === 0, 'números inválidos voltam ao padrão');
  ok(Object.keys(fixed.vehicles).join() === 'trator' && fixed.vehicles.trator.load === 0 && fixed.driving === null, 'veículos desconhecidos somem do save');
  ok(Array.isArray(fixed.trees), 'lista de árvores sempre é lista');
  const meta = S.sanitize({ helpers: { aprendiz: 99, fantasma: 2 }, meta: { seeds: -4, achievements: ['lasca', 'lasca', 'nada'], stats: { trees: 'x', golden: 3 }, goal: { i: 2.7 } } });
  ok(meta.helpers.aprendiz === C.HELPER_MAX && !('fantasma' in meta.helpers), 'ajudantes: no máximo 5 de cada, tipos desconhecidos somem');
  ok(meta.meta.seeds === 0 && meta.meta.achievements.join() === 'lasca' && meta.meta.stats.trees === 0 && meta.meta.stats.golden === 3 && meta.meta.goal.i === 2, 'sementes, conquistas, estatísticas e meta corrigidas');
  ok(S.sanitize({}).meta.stats.playSeconds === 0, 'save antigo (sem nada disso) começa do zero');
}

console.log('\n=== ajudantes ===');
{
  const s = S.freshState();
  s.money = 1e12;
  const first = E.helperCost(s, C.HELPERS[0]);
  ok(buy(s, 'helper:aprendiz').ok && s.helpers.aprendiz === 1 && E.helperCost(s, C.HELPERS[0]) === Math.round(first * C.HELPER_GROWTH), 'contratar um ajudante; o próximo do mesmo tipo custa mais');
  for (let i = 0; i < 10; i++) buy(s, 'helper:aprendiz');
  ok(s.helpers.aprendiz === C.HELPER_MAX && !buy(s, 'helper:aprendiz').ok, `no máximo ${C.HELPER_MAX} de cada tipo`);
  ok(shopItems('ajudantes', s).find(i => i.key === 'helper:aprendiz').status === 'max', 'na loja, o tipo completo aparece como máximo');
  const before = E.helperSupply(s, C.HELPERS[0]);
  ok(buy(s, 'training').ok && E.helperSupply(s, C.HELPERS[0]) > before, 'o Treino da equipe aumenta o que cada ajudante traz');
  s.strength = 4;
  s.reinforce = 4;
  ok(E.helperRate(s, C.HELPERS[0]) > C.HELPERS[0].rate * E.trainingMult(s) && E.helperBag(s, C.HELPERS[0]) > C.HELPERS[0].bag, 'a Força e o Reforço do jogador valem para os ajudantes');
  ok(C.HELPERS.every((h, i) => i === 0 || (h.rate > C.HELPERS[i - 1].rate && h.c > C.HELPERS[i - 1].c)), 'cada tipo de ajudante corta mais e custa mais que o anterior');

  ok(crossesFactory({ x: 0, z: -30 }, { x: 4, z: 10 }) && !crossesFactory({ x: 30, z: 0 }, { x: 4, z: 10.4 }), 'sabe quando o caminho passa por dentro da fábrica');
  const corner = waypoint({ x: 0, z: -30 }, { x: 4.2, z: 10.4 });
  ok(corner.x !== 4.2 && !crossesFactory({ x: 0, z: -30 }, corner), 'quem vem de trás da fábrica contorna por uma quina');
  const next = waypoint(corner, { x: 4.2, z: 10.4 });
  ok(next !== corner && !crossesFactory(corner, next), 'e de lá segue para a próxima (não fica parado na quina)');

  const game = S.freshState();
  game.helpers = { lenhador: 2 };
  const forest = F.createForest(),
    crew = createCrew({ state: game, forest });
  crew.sync();
  ok(crew.members.length === 2, 'um boneco para cada ajudante contratado');
  let now = Date.now(),
    events = [],
    targets = new Set();
  for (let t = 0; t < 600 && !events.some(e => e.type === 'deposit'); t += 0.1) {
    now += 100;
    events.push(...crew.update(0.1, now));
    for (const m of crew.members) if (m.tree) targets.add(`${m.index}:${m.tree.id}`);
    const busy = crew.members.filter(m => m.tree).map(m => m.tree.id);
    if (new Set(busy).size !== busy.length) targets.add('repetida');
  }
  const deposit = events.find(e => e.type === 'deposit');
  ok(!targets.has('repetida'), 'dois ajudantes nunca vão na mesma árvore');
  ok(events.some(e => e.type === 'chop') && forest.trees.some(t => t.wood < t.maxWood), 'os ajudantes cortam as árvores de verdade');
  ok(deposit && game.stock > 0 && Math.abs(game.stock - game.meta.stats.helperKg) < 1e-9, `levam a madeira até o funil (${deposit ? kgOf(deposit.kg) : 'nada'})`);
  game.helpers = {};
  crew.sync();
  ok(crew.members.length === 0, 'sem ajudantes contratados, ninguém na floresta');

  const idle = S.freshState();
  Object.assign(idle, { helpers: { serrador: 3 }, auto: true });
  const off = E.offlineProgress(idle, 3600);
  near(off.brought, E.crewSupply(idle) * 3600, 'com o jogo fechado os ajudantes continuam trazendo madeira');
  ok(off.value > 0, 'e a fábrica transforma em dinheiro');
}

console.log('\n=== árvores douradas, conquistas, metas e reflorestamento ===');
{
  const forest = F.createForest(),
    golden = forest.trees.filter(t => t.golden);
  ok(golden.length > forest.trees.length * 0.005 && golden.length < forest.trees.length * 0.03, `árvores douradas são raras (${golden.length} de ${forest.trees.length})`);
  ok(golden.every(t => t.id >= C.STARTERS.length) && F.createForest().trees.filter(t => t.golden).length === golden.length, 'sempre as mesmas, e nenhuma entre as três do começo');
  const s = S.freshState();
  s.machine = 5;
  const prize = P.treeFelled(s, golden[0]);
  near(prize, E.goldenPrize(s), 'derrubar uma dourada paga o prêmio');
  ok(s.money === prize && s.meta.stats.golden === 1 && s.meta.stats.trees === 1 && P.treeFelled(s, forest.trees[0]) === 0, 'e conta (as comuns só contam)');

  const a = S.freshState(),
    base = E.incomeMultiplier(a);
  ok(P.checkAchievements(a).length === 0, 'começa sem conquistas');
  a.meta.stats.ripped = 0.01;
  ok(P.checkAchievements(a).map(x => x.id).join() === 'lasca' && P.checkAchievements(a).length === 0, 'a conquista é liberada uma vez só');
  near(E.incomeMultiplier(a), base * (1 + C.ACHIEVEMENT_BONUS), 'cada conquista: +2% de renda');
  ok(new Set(C.ACHIEVEMENTS.map(x => x.id)).size === C.ACHIEVEMENTS.length, 'conquistas com ids diferentes');

  const g = S.freshState();
  let goal = P.currentGoal(g);
  ok(goal.i === 0 && !goal.done, 'a primeira meta começa');
  g.meta.stats.ripped = 1;
  g.meta.stats.deposited = 5; // antes de a meta do funil começar: não conta
  const done = P.checkGoal(g, 0);
  ok(done && g.money === done.prize && done.prize >= C.GOALS[0].prize && P.currentGoal(g).i === 1, 'meta cumprida: paga o prêmio e começa a próxima');
  ok(!P.currentGoal(g).done, 'metas de contador contam só a partir do começo delas');
  g.meta.stats.deposited += C.GOALS[1].at;
  ok(P.currentGoal(g).done, 'e se cumprem com o que se faz depois');
  near(P.goalPrize(g, { prize: 10, seconds: 60 }, 100), 6000, 'prêmio: o que for maior, o fixo ou segundos da renda');
  const endless = S.freshState();
  P.startGoal(endless, C.GOALS.length);
  const t1 = endless.meta.goal.target;
  P.startGoal(endless, C.GOALS.length + C.ENDLESS_GOALS.length);
  ok(endless.meta.goal.target > t1, 'depois das metas da lista vêm as sem fim, cada vez maiores');

  ok(E.seedsFor(0) === 0 && E.seedsFor(C.REFOREST.unit * 8) === 2 && E.nextSeedAt(C.REFOREST.unit * 8) === C.REFOREST.unit * 27, 'sementes: raiz cúbica do que se ganhou na rodada');
  const r = S.freshState();
  Object.assign(r, { earned: C.REFOREST.unit * 27, money: 5000, tool: 5, helpers: { lenhador: 2 }, palito: 3 });
  r.meta.achievements.push('lasca');
  ok(P.reforest(r) === 3, 'reflorestar dá as sementes');
  ok(r.money === 0 && r.tool === 0 && !Object.keys(r.helpers).length && r.palito === 0 && r.earned === 0, 'e recomeça a rodada');
  ok(r.meta.seeds === 3 && r.meta.achievements.includes('lasca') && r.meta.stats.reforests === 1, 'ficam as sementes, as conquistas e as estatísticas');
  near(E.incomeMultiplier(r), (1 + 3 * C.REFOREST.perSeed) * (1 + C.ACHIEVEMENT_BONUS), 'cada semente: +10% de renda');
  ok(P.reforest(r) === 0 && r.meta.seeds === 3, 'sem ganhar nada na rodada, não dá para reflorestar');
}

console.log('\n=== curva (simulador, jogador ativo) ===');
{
  const { log } = simulate(240),
    at = key => minuteOf(log, key),
    tools = C.TOOLS.map((t, i) => at(`tool:${i}`)),
    show = m => (isFinite(m) ? `${m.toFixed(1)} min` : 'nunca');
  ok(tools[1] < 1.5, `canivete no primeiro minuto e meio (${show(tools[1])})`);
  ok(tools[4] > 5 && tools[4] < 20, `machado entre 5 e 20 min (${show(tools[4])})`);
  ok(tools[6] > 12 && tools[6] < 35, `motosserra entre 12 e 35 min (${show(tools[6])})`);
  const tractor = at('vehicle:trator'),
    harvester = at('vehicle:arrancadora'),
    feller = at('vehicle:cortadeira');
  ok(tractor > tools[6] && tractor < 60, `o primeiro veículo vem depois da motosserra, antes de 1 h (${show(tractor)})`);
  ok(harvester > tractor && harvester < 120, `arrancadora depois do trator, antes de 2 h (${show(harvester)})`);
  ok(feller > harvester && feller < 180, `cortadeira depois da arrancadora, antes de 3 h (${show(feller)})`);
  const helper = at('helper:aprendiz');
  ok(helper < 15, `o primeiro ajudante nos primeiros 15 min (${show(helper)})`);
  const hour = simulate(60).state,
    share = E.crewSupply(hour) / playerSupply(hour);
  ok(share > 0.03 && share < 0.6, `com 1 h de jogo os ajudantes trazem entre 3% e 60% do que o jogador traz (${Math.round(share * 100)}%)`);
  const pauses = log.slice(1).map((entry, i) => entry.minute - log[i].minute).filter((gap, i) => log[i + 1].minute < 60);
  ok(Math.max(...pauses) < 8, `na primeira hora nunca passa de 8 min sem comprar nada (${Math.max(...pauses).toFixed(1)} min)`);
}

console.log(failures ? `\n${failures} teste(s) falharam.` : '\nTudo certo.');
process.exit(failures ? 1 : 0);
