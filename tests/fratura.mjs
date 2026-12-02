// Testes de unidade de Fratura (sem navegador): rochas, crateras, mira, o laser (carga, faixa, fratura,
// sobrecarga que queima o minério e estoura a rocha), fragmentos, refinaria, peças, ordens de serviço,
// equipamento e save.
// Uso: node tests/fratura.mjs (também roda em `npm run test:unit`).
const G = '../src/games/fratura/';
const C = await import(G + 'config.js');
const M = await import(G + 'mining.js');
const S = await import(G + 'state.js');
const R = await import(G + 'world/rocks.js');
const T = await import(G + 'world/terrain.js');

let failures = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? '  ✔' : '  ✘'} ${msg}`);
  if (!cond) failures++;
};
const near = (a, b, msg, eps = 1e-6) => ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${msg} (${a} ≈ ${b})`);
const fresh = () => S.freshState();

/** Atira na rocha com a potência dada até quebrar, estourar ou passar `limit` s. */
function drillUntil(rock, gear, power, limit = 30) {
  const drill = M.freshDrill();
  for (let t = 0; t < limit; t += 1 / 60) {
    const result = M.stepDrill(drill, { rock, gear, power, firing: true, dt: 1 / 60 });
    if (result) return { result, time: t, drill };
  }
  return { result: null, time: limit, drill };
}
/** O equipamento mais simples que quebra esse tipo de rocha (estabilizador para as instáveis). */
function gearFor(kind) {
  for (const head of [[], ['faisca2'], ['faisca3'], ['lanca']]) {
    const crafted = C.ROCKS[kind].instability > 0.25 ? [...head, 'estabilizador'] : head;
    if (M.reachable(M.gearOf(crafted), kind)) return M.gearOf(crafted);
  }
  return null;
}

console.log('\n=== rochas ===');
const field = R.createRockField();
{
  const again = R.createRockField();
  ok(field.rocks.length === C.WORLD.rocks && JSON.stringify(field.rocks.slice(0, 20)) === JSON.stringify(again.rocks.slice(0, 20)), `${field.rocks.length} rochas, sempre as mesmas`);
  ok(field.rocks.every(r => Math.hypot(r.x - C.BASE.x, r.z - C.BASE.z) >= C.WORLD.minFromBase), 'nenhuma rocha no posto');
  ok(field.rocks.slice(0, 3).map(r => r.kind).join() === 'arenito,hematita,malaquita' && field.rocks.slice(0, 3).every(r => Math.hypot(r.x - C.SPAWN.x, r.z - C.SPAWN.z) < 16), 'perto de onde se começa: arenito, hematita (ferro) e malaquita (cobre)');
  const at = (kind, max) => field.rocks.filter(r => r.kind === kind && Math.hypot(r.x, r.z) < max).length;
  ok(at('arenito', 80) > 10 && at('obsidiana', 150) === 0, `perto do posto, arenito (${at('arenito', 80)}); obsidiana só longe`);
  const kinds = Object.keys(C.ROCKS);
  ok(kinds.length >= 10 && kinds.every(kind => field.rocks.some(r => r.kind === kind)), `os ${kinds.length} tipos de rocha aparecem no mapa`);
  ok(new Set(kinds.map(k => C.ROCKS[k].style)).size >= 5, 'cinco formatos de rocha (pedra, laje, cristais, cubos, meteorito)');
  ok(
    field.rocks.every(r => r.content.length >= 1 && r.content.length <= 3 && r.content.every(c => C.ROCKS[r.kind].ores[c.ore] && c.kg > 0 && c.purity >= C.ROCKS[r.kind].purity[0] && c.purity <= C.ROCKS[r.kind].purity[1])),
    'cada rocha tem os minérios do tipo dela, com a pureza na faixa'
  );
  const rock = field.rocks[0],
    c = R.rockCenter(rock),
    eye = { x: rock.x, y: c.y, z: rock.z + 5 };
  const hit = field.pick(eye, { x: 0, y: 0, z: -1 }, C.LASER.range);
  ok(hit?.rock === rock && Math.abs(hit.distance - (5 - rock.size * 0.95)) < 1e-6, 'a mira acerta a rocha de frente');
  ok(!field.pick(eye, { x: 0, y: 1, z: 0 }, C.LASER.range), 'olhando para o céu, nada na mira');
  const now = Date.now(),
    before = JSON.stringify(rock.content);
  field.mine(rock, now, 100);
  ok(!field.pick(eye, { x: 0, y: 0, z: -1 }, C.LASER.range), 'rocha quebrada some da mira');
  field.regrow(now + 99000);
  ok(rock.minedAt, 'e só volta depois do tempo');
  field.regrow(now + 101000);
  ok(!rock.minedAt && rock.gen === 1 && JSON.stringify(rock.content) !== before, 'volta outra rocha no lugar (outro minério)');
  const gone = field.rocks[1];
  field.destroy(gone, now);
  field.regrow(now + 1e12);
  ok(gone.minedAt && gone.gone, 'rocha que estourou não volta nunca');
  const loaded = R.createRockField();
  loaded.importChanges(field.exportChanges());
  ok(loaded.rocks[0].gen === 1 && JSON.stringify(loaded.rocks[0].content) === JSON.stringify(rock.content) && loaded.rocks[1].gone, 'o save guarda só as mexidas, e elas voltam iguais (as estouradas continuam sumidas)');
  ok(T.heightAt(0, 0) === 0 && T.heightAt(C.WORLD.radius, 0) > 15, 'posto plano, paredões na borda do mapa');
  const spot = { x: 200, z: -150 },
    flat = T.heightAt(spot.x, spot.z);
  T.addCrater({ ...spot, r: 3, depth: 1.2 });
  ok(T.heightAt(spot.x, spot.z) < flat - 1.1 && Math.abs(T.heightAt(spot.x + 10, spot.z) - (T.heightAt(spot.x + 10, spot.z))) < 1e-9, 'a cratera afunda o chão no lugar da rocha');
  ok(T.heightAt(spot.x + 3.6, spot.z) > T.heightAt(spot.x, spot.z) + 1 && T.groundColor(spot.x, spot.z)[0] < 0.25, 'com borda levantada e o fundo queimado');
}

console.log('\n=== laser ===');
{
  const base = M.gearOf([]),
    kinds = Object.keys(C.ROCKS);
  ok(['arenito', 'hematita', 'malaquita', 'basalto'].every(k => M.reachable(base, k)), 'com o laser do começo dá para quebrar as rochas de perto do posto');
  ok(!M.reachable(base, 'granito') && !M.reachable(base, 'obsidiana') && !M.reachable(base, 'meteorito'), '…mas não granito, obsidiana nem meteorito');
  ok(M.reachable(M.gearOf(['faisca2']), 'granito') && !M.reachable(M.gearOf(['faisca2']), 'obsidiana'), 'a Faísca II abre o granito');
  ok(M.reachable(M.gearOf(['faisca3']), 'obsidiana') && M.reachable(M.gearOf(['faisca3']), 'meteorito'), 'a Faísca III abre a obsidiana e o meteorito');
  for (const kind of kinds) {
    const rock = { ...field.rocks.find(r => r.kind === kind && !r.minedAt), kept: 1 },
      gear = gearFor(kind),
      run = gear ? drillUntil(rock, gear, M.idealPower(gear, kind)) : { result: null, time: 0 };
    ok(run.result === 'fractured' && run.time < 15, `${kind}: com o equipamento certo e a potência certa a rocha quebra (${run.time.toFixed(1)} s)`);
  }
  const sand = () => ({ ...field.rocks.find(r => r.kind === 'arenito' && !r.minedAt), kept: 1 });
  const full = drillUntil(sand(), base, 1);
  ok(full.result === 'burst', `arenito na potência máxima: sobrecarga e a rocha estoura (${full.time.toFixed(1)} s)`);
  const damped = drillUntil(sand(), M.gearOf(['amortecedor']), 1);
  ok(damped.result === 'burst' && damped.time > full.time + 0.5, `o Amortecedor aguenta mais tempo (${damped.time.toFixed(1)} s)`);
  // na sobrecarga o minério queima: parando antes de estourar, sobra menos
  const burning = sand(),
    drill = M.freshDrill();
  for (let t = 0; t < 30 && drill.zone !== 'over'; t += 1 / 60) M.stepDrill(drill, { rock: burning, gear: base, power: 1, firing: true, dt: 1 / 60 });
  for (let t = 0; t < 0.8; t += 1 / 60) M.stepDrill(drill, { rock: burning, gear: base, power: 1, firing: true, dt: 1 / 60 });
  const kept = burning.kept;
  ok(kept < 0.85 && kept > 0.5, `na faixa vermelha o minério queima (sobrou ${Math.round(kept * 100)}%)`);
  near(M.bagWeight(M.rockContent(burning)), M.bagWeight(burning.content) * kept, 'e a rocha rende só o que sobrou');
  const weak = drillUntil(sand(), base, 0.2, 10);
  ok(weak.result === null && weak.drill.zone === 'low' && weak.drill.fracture === 0, 'potência baixa: a carga não chega na faixa e nada acontece');
  const cool = drillUntil(sand(), base, M.idealPower(base, 'arenito'), 3).drill;
  const charge = cool.charge,
    fracture = cool.fracture;
  ok(fracture > 0 && fracture < 1, 'na faixa, a fratura vai enchendo');
  for (let i = 0; i < 60; i++) M.stepDrill(cool, { rock: sand(), gear: base, power: 0, firing: false, dt: 1 / 60 });
  ok(cool.charge < charge && cool.fracture < fracture, 'soltando o gatilho, a carga e a fratura voltam');
  const wobbly = field.rocks.find(r => r.kind === 'obsidiana');
  const spread = gear => {
    const d = M.freshDrill(),
      p = M.idealPower(gear, 'obsidiana'),
      seen = [];
    for (let t = 0; t < 12; t += 1 / 60) {
      M.stepDrill(d, { rock: { ...wobbly, size: 50, kept: 1 }, gear, power: p, firing: true, dt: 1 / 60 });
      if (t > 8) seen.push(d.shown);
    }
    return Math.max(...seen) - Math.min(...seen);
  };
  ok(spread(M.gearOf(['faisca3', 'estabilizador'])) < spread(M.gearOf(['faisca3'])) * 0.7, 'o Estabilizador diminui o balanço da carga');
}

console.log('\n=== fragmentos e refinaria ===');
{
  const content = [
    { ore: 'ferro', kg: 3, purity: 0.4 },
    { ore: 'cobre', kg: 1.2, purity: 0.5 }
  ];
  let seed = 1;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pieces = M.splitContent(content, rng);
  near(M.bagWeight(pieces), 4.2, 'quebrando certo, todo o minério vira fragmentos', 1e-9);
  ok(pieces.filter(p => p.ore === 'ferro').length <= 3 && pieces.every(p => p.purity > 0.3 && p.purity < 0.6), 'até 3 fragmentos por minério, com a pureza parecida com a da rocha');

  const s = fresh(),
    gear = M.gearOf([]);
  s.bag = [
    { ore: 'ferro', kg: 2, purity: 0.5 },
    { ore: 'ferro', kg: 1, purity: 0.2 },
    { ore: 'cobre', kg: 1, purity: 0.6 }
  ];
  near(M.depositBag(s), 4, 'a mochila vai inteira para a fila da refinaria');
  ok(s.bag.length === 0 && s.refinery.length === 3 && !s.storage.ferro, 'e o refino não é na hora');
  near(M.refineryEta(s, gear), 4 / C.REFINERY.rate, 'o tempo da fila: kg ÷ velocidade do forno');
  M.runRefinery(s, gear, 2 / C.REFINERY.rate);
  near(s.storage.ferro, 1, 'refina aos poucos, na ordem (massa × pureza)');
  M.runRefinery(s, gear, 1e6);
  ok(s.refinery.length === 0 && Math.abs(s.storage.ferro - 1.2) < 1e-9 && Math.abs(s.storage.cobre - 0.6) < 1e-9 && Math.abs(s.stats.refined - 1.8) < 1e-9, 'no fim, tudo refinado no depósito');
  const fast = fresh();
  fast.refinery = [{ ore: 'ferro', kg: 10, purity: 1 }];
  M.runRefinery(fast, M.gearOf(['forno2']), 10);
  near(fast.storage.ferro, C.REFINERY.rate * 2 * 10, 'o Forno de indução refina 2 vezes mais rápido');
  ok(M.refineryEta(fresh(), gear) === 0, 'fila vazia: nada a esperar');
}

console.log('\n=== peças e ordens de serviço ===');
{
  const s = fresh();
  ok(M.orderAt(0).items.parafuso === 2 && Object.keys(M.orderAt(0).items).length === 1, 'nível 1: uma ordem fácil (2 parafusos)');
  ok(C.ORDERS.every((o, i) => i === 0 || o.pay > C.ORDERS[i - 1].pay), 'cada nível paga mais que o anterior');
  ok(C.ORDERS.every(o => Object.keys(o.items).every(id => M.partById(id))) && C.PARTS.every(p => Object.keys(p.cost).every(k => C.ORES[k] || M.partById(k))), 'ordens e peças só pedem o que existe');
  ok(C.ORDERS.every((o, i) => Object.keys(o.items).every(id => M.partById(id).level <= i + 1)), 'cada ordem só pede peças já liberadas no nível dela');
  near(M.missingOres(s).ferro, 3, 'falta minerar: o ferro dos 2 parafusos');
  s.storage.ferro = 2;
  s.bag = [{ ore: 'ferro', kg: 1, purity: 0.5 }];
  near(M.missingOres(s).ferro, 0.5, 'contando o depósito e o que está na mochila');
  ok(M.makePart(s, 'parafuso') && s.parts.parafuso === 1 && Math.abs(s.storage.ferro - 0.5) < 1e-9, 'fazer uma peça gasta o minério refinado');
  ok(!M.makePart(s, 'parafuso') && !M.canDeliver(s) && !M.deliver(s), 'sem minério não faz, e a ordem incompleta não pode ser entregue');
  s.storage.ferro = 1.5;
  M.makePart(s, 'parafuso');
  const order = M.deliver(s);
  ok(order && s.level === 1 && s.credits === C.ORDERS[0].pay && !s.parts.parafuso && s.stats.orders === 1, 'entregar: gasta as peças, paga os créditos e passa de nível');
  const motor = fresh();
  motor.level = 4;
  Object.assign(motor.storage, { cobre: 4, ferro: 6 });
  ok(Object.keys(M.missingOres(motor)).length === 0, 'peça composta: o minério das peças de dentro conta');
  ok(!M.makePart(motor, 'motor'), 'o motor precisa das peças de dentro prontas');
  ['fio', 'fio', 'chapa', 'parafuso', 'parafuso'].forEach(id => M.makePart(motor, id));
  ok(M.makePart(motor, 'motor') && motor.parts.motor === 1 && !motor.parts.fio && !motor.parts.chapa, 'com elas prontas, faz o motor (e gasta as de dentro)');
  ok(M.partsShown(fresh()).map(p => p.id).join() === 'parafuso', 'no nível 1 a bancada mostra só a peça do nível');
  const late = M.orderAt(C.ORDERS.length + 5);
  ok(late.free && late.pay > C.ORDERS[C.ORDERS.length - 1].pay && Object.values(late.items).every(n => n >= 1), 'depois da última ordem vêm pedidos livres, maiores');
}

console.log('\n=== equipamento ===');
{
  const s = fresh();
  Object.assign(s.storage, { ferro: 10, cobre: 10 });
  ok(!M.craft(s, 'mochila1') && !s.crafted.length, 'sem créditos não fabrica');
  s.credits = 100;
  ok(M.craft(s, 'mochila1') && s.crafted.includes('mochila1') && s.storage.ferro === 7 && s.credits === 60 && !M.craft(s, 'mochila1'), 'fabrica uma vez, gastando minério e créditos');
  ok(M.gearOf(s.crafted).bag === 35, 'a mochila nova leva mais');
  ok(new Set(C.RECIPES.map(r => r.id)).size === C.RECIPES.length && C.RECIPES.every(r => Object.keys(r.cost).every(ore => C.ORES[ore])), 'equipamento com ids diferentes e minérios que existem');
  const total = C.ORDERS.slice(0, 6).reduce((sum, o) => sum + o.pay, 0);
  ok(total >= M.recipeById('faisca2').credits + M.recipeById('mochila1').credits + M.recipeById('scanner').credits, `os créditos dos 6 primeiros níveis (${total}) pagam a Faísca II antes da ordem com prata`);
}

console.log('\n=== save ===');
{
  const fixed = S.sanitize({
    storage: { ferro: -2, cobre: 'x', ouro: 3, plutonio: 9 },
    crafted: ['scanner', 'scanner', 'nada'],
    bag: [{ ore: 'ferro', kg: 2, purity: 7 }, { ore: 'x', kg: 1 }],
    power: 9,
    loose: [{ ore: 'ouro', kg: 1, x: NaN, z: 0 }],
    level: -3,
    credits: 'muito',
    parts: { parafuso: 2.7, foguete: 1 },
    refinery: [{ ore: 'cobre', kg: 1, purity: 0.5 }, null],
    craters: [[1, 2, 3, 0.5], [1, 'x'], 'cratera']
  });
  ok(JSON.stringify(fixed.storage) === '{"ouro":3}' && fixed.crafted.join() === 'scanner', 'depósito e equipamento inválidos somem');
  ok(fixed.bag.length === 1 && fixed.bag[0].purity === 0.99 && fixed.power === 1 && fixed.loose.length === 0, 'mochila, potência e fragmentos soltos corrigidos');
  ok(fixed.level === 0 && fixed.credits === 0 && JSON.stringify(fixed.parts) === '{"parafuso":2}' && fixed.refinery.length === 1 && fixed.craters.length === 1, 'nível, créditos, peças, fila da refinaria e crateras corrigidos');
  ok(S.sanitize(null).power === C.LASER.startPower && S.sanitize(undefined).stats.rocks === 0, 'sem save: começa do zero');
}

console.log(failures ? `\n${failures} teste(s) falharam.` : '\nTudo certo.');
process.exit(failures ? 1 : 0);
