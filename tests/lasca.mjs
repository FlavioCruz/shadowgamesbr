// Testes de unidade do Lasca a Lasca (sem navegador): floresta, mira, economia, loja, save e a curva de
// progressão medida pelo simulador (scripts/balance-lasca.mjs).
// Uso: node tests/lasca.mjs (também roda em `npm run test:unit`).
const G = '../src/games/lasca-a-lasca/';
const C = await import(G + 'config.js');
const E = await import(G + 'economy.js');
const S = await import(G + 'state.js');
const F = await import(G + 'world/forest.js');
const T = await import(G + 'world/terrain.js');
const { shopItems, buy } = await import(G + 'game/shopItems.js');
const { simulate, minuteOf } = await import('../scripts/balance-lasca.mjs');

let failures = 0;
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
  near(raw, (10 - C.FACTORY.base) * E.rawValuePerKg(), 'madeira crua vendida pela metade do palito simples');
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
  ok(['pe', 'veiculos', 'fabrica'].every(tab => shopItems(tab, s).length > 0), 'as três abas têm itens');
}

console.log('\n=== save ===');
{
  const fixed = S.sanitize({ money: NaN, tool: 99, bag: -3, vehicles: { trator: { load: 'x' }, foguete: {} }, driving: 'foguete', trees: 'x' });
  ok(fixed.money === 0 && fixed.tool === C.TOOLS.length - 1 && fixed.bag === 0, 'números inválidos voltam ao padrão');
  ok(Object.keys(fixed.vehicles).join() === 'trator' && fixed.vehicles.trator.load === 0 && fixed.driving === null, 'veículos desconhecidos somem do save');
  ok(Array.isArray(fixed.trees), 'lista de árvores sempre é lista');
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
  const pauses = log.slice(1).map((entry, i) => entry.minute - log[i].minute).filter((gap, i) => log[i + 1].minute < 60);
  ok(Math.max(...pauses) < 8, `na primeira hora nunca passa de 8 min sem comprar nada (${Math.max(...pauses).toFixed(1)} min)`);
}

console.log(failures ? `\n${failures} teste(s) falharam.` : '\nTudo certo.');
process.exit(failures ? 1 : 0);
