// Testes de unidade de Fratura (sem navegador): rochas, mira, o laser (carga, faixa, fratura, sobrecarga),
// fragmentos, refino, bancada e save.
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

console.log('\n=== rochas ===');
const field = R.createRockField();
{
  const again = R.createRockField();
  ok(field.rocks.length === C.WORLD.rocks && JSON.stringify(field.rocks.slice(0, 20)) === JSON.stringify(again.rocks.slice(0, 20)), `${field.rocks.length} rochas, sempre as mesmas`);
  ok(field.rocks.every(r => Math.hypot(r.x - C.BASE.x, r.z - C.BASE.z) >= C.WORLD.minFromBase), 'nenhuma rocha no posto');
  ok(field.rocks.slice(0, 3).every(r => r.kind === 'arenito' && Math.hypot(r.x - C.SPAWN.x, r.z - C.SPAWN.z) < 16), 'as três primeiras são de arenito, perto de onde se começa');
  const at = (kind, max) => field.rocks.filter(r => r.kind === kind && Math.hypot(r.x, r.z) < max).length;
  ok(at('arenito', 80) > 15 && at('obsidiana', 150) === 0, `perto do posto, arenito (${at('arenito', 80)}); obsidiana só longe`);
  ok(Object.keys(C.ROCKS).every(kind => field.rocks.some(r => r.kind === kind)), 'os quatro tipos de rocha aparecem');
  ok(
    field.rocks.every(r => r.content.length >= 2 && r.content.length <= 3 && r.content.every(c => C.ROCKS[r.kind].ores[c.ore] && c.kg > 0 && c.purity >= C.ROCKS[r.kind].purity[0] && c.purity <= C.ROCKS[r.kind].purity[1])),
    'cada rocha tem 2 ou 3 minérios do tipo dela, com a pureza na faixa'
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
  const loaded = R.createRockField();
  loaded.importChanges(field.exportChanges());
  ok(loaded.rocks[0].gen === 1 && JSON.stringify(loaded.rocks[0].content) === JSON.stringify(rock.content), 'o save guarda só as mexidas, e elas voltam iguais');
  ok(T.heightAt(0, 0) === 0 && T.heightAt(C.WORLD.radius, 0) > 15, 'posto plano, paredões na borda do mapa');
}

console.log('\n=== laser ===');
{
  const base = M.gearOf([]),
    kinds = Object.keys(C.ROCKS);
  ok(M.reachable(base, 'arenito') && M.reachable(base, 'basalto'), 'com o laser do começo dá para quebrar arenito e basalto');
  ok(!M.reachable(base, 'granito') && !M.reachable(base, 'obsidiana'), '…mas não granito nem obsidiana');
  ok(M.reachable(M.gearOf(['faisca2']), 'granito') && !M.reachable(M.gearOf(['faisca2']), 'obsidiana'), 'a Faísca II abre o granito');
  ok(M.reachable(M.gearOf(['faisca3']), 'obsidiana'), 'a Faísca III abre a obsidiana');
  const best = M.gearOf(C.RECIPES.map(r => r.id));
  for (const kind of kinds) {
    const rock = field.rocks.find(r => r.kind === kind && !r.minedAt),
      gear = kind === 'obsidiana' ? M.gearOf(['faisca3']) : kind === 'granito' ? M.gearOf(['faisca2']) : base,
      run = drillUntil(rock, gear, M.idealPower(gear, kind));
    ok(run.result === 'fractured' && run.time < 15, `${kind}: na potência certa a rocha quebra (${run.time.toFixed(1)} s)`);
  }
  const sand = field.rocks.find(r => r.kind === 'arenito' && !r.minedAt);
  const full = drillUntil(sand, base, 1);
  ok(full.result === 'burst', `arenito na potência máxima: sobrecarga e a rocha estoura (${full.time.toFixed(1)} s)`);
  const damped = drillUntil(sand, M.gearOf(['amortecedor']), 1);
  ok(damped.result === 'burst' && damped.time > full.time + 0.5, `o Amortecedor aguenta mais tempo (${damped.time.toFixed(1)} s)`);
  const weak = drillUntil(sand, base, 0.2, 10);
  ok(weak.result === null && weak.drill.zone === 'low' && weak.drill.fracture === 0, 'potência baixa: a carga não chega na faixa e nada acontece');
  const cool = drillUntil(sand, base, M.idealPower(base, 'arenito'), 3).drill;
  const charge = cool.charge,
    fracture = cool.fracture;
  ok(fracture > 0 && fracture < 1, 'na faixa, a fratura vai enchendo');
  for (let i = 0; i < 60; i++) M.stepDrill(cool, { rock: sand, gear: base, power: 0, firing: false, dt: 1 / 60 });
  ok(cool.charge < charge && cool.fracture < fracture, 'soltando o gatilho, a carga e a fratura voltam');
  const wobbly = field.rocks.find(r => r.kind === 'obsidiana');
  const steady = M.gearOf(['faisca3', 'estabilizador']),
    shaky = M.gearOf(['faisca3']),
    spread = gear => {
      const d = M.freshDrill(),
        p = M.idealPower(gear, 'obsidiana'),
        seen = [];
      for (let t = 0; t < 12; t += 1 / 60) {
        M.stepDrill(d, { rock: { ...wobbly, size: 50 }, gear, power: p, firing: true, dt: 1 / 60 });
        if (t > 8) seen.push(d.shown);
      }
      return Math.max(...seen) - Math.min(...seen);
    };
  ok(spread(steady) < spread(shaky) * 0.7, 'o Estabilizador diminui o balanço da carga');
  ok(M.idealPower(best, 'arenito') < M.idealPower(base, 'arenito'), 'com o laser melhor, a potência certa é menor');
}

console.log('\n=== fragmentos, refino e bancada ===');
{
  const content = [
    { ore: 'ferro', kg: 3, purity: 0.4 },
    { ore: 'cobre', kg: 1.2, purity: 0.5 }
  ];
  let seed = 1;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pieces = M.splitContent(content, rng);
  near(M.bagWeight(pieces), 4.2, 'quebrando certo, todo o minério vira fragmentos', 1e-9);
  ok(pieces.filter(p => p.ore === 'ferro').length <= 3 && pieces.every(p => p.purity > 0.3 && p.purity < 0.6), 'até 3 fragmentos por minério, com a pureza parecida com a da rocha');
  near(M.bagWeight(M.splitContent(content, rng, 1 - C.LASER.lost)), 4.2 * (1 - C.LASER.lost), 'estourando, sobra só uma parte', 1e-9);

  const s = fresh();
  s.bag = [
    { ore: 'ferro', kg: 2, purity: 0.5 },
    { ore: 'ferro', kg: 1, purity: 0.2 },
    { ore: 'cobre', kg: 1, purity: 0.6 }
  ];
  const got = M.depositBag(s);
  near(got.ferro, 1.2, 'a refinaria rende massa × pureza (ferro)');
  ok(s.bag.length === 0 && Math.abs(s.storage.cobre - 0.6) < 1e-9 && Math.abs(s.stats.refined - 1.8) < 1e-9, 'a mochila esvazia e o depósito guarda o refinado');

  ok(!M.craft(s, 'mochila1') && !s.crafted.length, 'sem minério suficiente não fabrica');
  Object.assign(s.storage, { ferro: 10, cobre: 10 });
  ok(M.craft(s, 'mochila1') && s.crafted.includes('mochila1') && s.storage.ferro === 7 && !M.craft(s, 'mochila1'), 'fabrica uma vez, gastando o minério');
  ok(M.gearOf(s.crafted).bag === 35, 'a mochila nova leva mais');
  ok(new Set(C.RECIPES.map(r => r.id)).size === C.RECIPES.length && C.RECIPES.every(r => Object.keys(r.cost).every(ore => C.ORES[ore])), 'receitas com ids diferentes e minérios que existem');
  const lumenitaRecipes = C.RECIPES.filter(r => r.cost.lumenita);
  ok(lumenitaRecipes.every(r => C.RECIPES.indexOf(r) > C.RECIPES.findIndex(x => x.id === 'faisca3')), 'as receitas com lumenita vêm depois da Faísca III (a obsidiana precisa dela)');

  // o começo: quantas rochas de arenito para as três primeiras receitas
  const early = ['mochila1', 'scanner', 'faisca2'].map(M.recipeById),
    need = {};
  for (const r of early) for (const [ore, kg] of Object.entries(r.cost)) need[ore] = (need[ore] || 0) + kg;
  const sands = field.rocks.filter(r => r.kind === 'arenito'),
    perRock = {};
  for (const r of sands) for (const c of r.content) perRock[c.ore] = (perRock[c.ore] || 0) + (c.kg * c.purity) / sands.length;
  const rocks = Math.max(...Object.entries(need).map(([ore, kg]) => kg / perRock[ore]));
  ok(rocks > 5 && rocks < 25, `as três primeiras receitas pedem umas ${Math.round(rocks)} rochas de arenito`);
}

console.log('\n=== save ===');
{
  const fixed = S.sanitize({ storage: { ferro: -2, cobre: 'x', ouro: 3, plutonio: 9 }, crafted: ['scanner', 'scanner', 'nada'], bag: [{ ore: 'ferro', kg: 2, purity: 7 }, { ore: 'x', kg: 1 }], power: 9, loose: [{ ore: 'ouro', kg: 1, x: NaN, z: 0 }] });
  ok(JSON.stringify(fixed.storage) === '{"ouro":3}' && fixed.crafted.join() === 'scanner', 'depósito e receitas inválidos somem');
  ok(fixed.bag.length === 1 && fixed.bag[0].purity === 0.99 && fixed.power === 1 && fixed.loose.length === 0, 'mochila, potência e fragmentos soltos corrigidos');
  ok(S.sanitize(null).power === C.LASER.startPower && S.sanitize(undefined).stats.rocks === 0, 'sem save: começa do zero');
}

console.log(failures ? `\n${failures} teste(s) falharam.` : '\nTudo certo.');
process.exit(failures ? 1 : 0);
