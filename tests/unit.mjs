// Testes de unidade do Continente Nevado (sem navegador): números, save, offline, prestígio e
// a curva de balanceamento. Uso: npm run test:unit
import { execFileSync } from 'node:child_process';

// localStorage de mentira (o save roda fora do navegador)
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};

const G = '../src/games/continente-nevado/';
const { formatNumber, suffix, money, durationLabel } = await import(G + 'core/format.js');
const { state, replaceState, freshState } = await import(G + 'game/state.js');
const E = await import(G + 'game/economy.js');
const { applyOffline } = await import(G + 'game/offline.js');
const P = await import(G + 'game/persistence.js');
const { PRESTIGE, OFFLINE, VEHICLES, LEGACY_VEHICLE_ORDER, TOOLS, SLEDS, LEGACY_TOOL_ORDER, FOOT_UPGRADES } = await import(G + 'config/catalog.js');
// veículos possuídos, por id (saves até o formato 2 guardavam a posição numa lista de 7)
const ownedIds = (own) => own.map((x, i) => (x ? (own.length <= LEGACY_VEHICLE_ORDER.length ? LEGACY_VEHICLE_ORDER : VEHICLES.map((v) => v.id))[i] : null)).filter(Boolean).join();
const curId = (own, cur) => (cur < 0 ? '-' : (own.length <= LEGACY_VEHICLE_ORDER.length ? LEGACY_VEHICLE_ORDER : VEHICLES.map((v) => v.id))[cur]);
const { STORAGE_KEY, SNOW_REFILL, BLIZZARD_REFILL_MULT } = await import(G + 'config/constants.js');
const { readFileSync } = await import('node:fs');

let fails = 0;
const eq = (got, want, msg) => {
  const ok = Object.is(got, want) || JSON.stringify(got) === JSON.stringify(want);
  console.log(`${ok ? '  ✔' : '  ✘'} ${msg}${ok ? '' : ` (veio ${JSON.stringify(got)}, esperado ${JSON.stringify(want)})`}`);
  if (!ok) fails++;
};
const ok = (cond, msg) => eq(!!cond, true, msg);
const near = (a, b, msg, tol = 1e-9) => ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${msg} (${a} ≈ ${b})`);

console.log('\n=== números ===');
for (const [n, s] of [
  [0, '0'], [0.05, '0.05'], [1.5, '1.5'], [2, '2'], [999, '999'], [1000, '1K'], [1250, '1.25K'],
  [4.8e6, '4.80M'], [12.4e9, '12.4B'], [1e12, '1T'], [22e15, '22AA'], [31e18, '31BB'],
  [125e3, '125K'], [999999, '1.00M'], [-1500, '-1.50K'],
]) eq(formatNumber(n), s, `formatNumber(${n}) = ${s}`);
eq([1, 4, 5, 6, 30, 31].map(suffix), ['K', 'T', 'AA', 'BB', 'ZZ', 'AAA'], 'sufixos K … T, AA, BB … ZZ, AAA');
eq(money(1250), 'R$ 1.25K', 'dinheiro');
eq([45, 600, 3 * 3600 + 5 * 60].map(durationLabel), ['45 s', '10 min', '3 h 05 min'], 'durações');

console.log('\n=== prestígio ===');
eq(E.prestigeGain(PRESTIGE.min * 0.99), 0, 'abaixo do mínimo não dá cristais');
eq(E.prestigeGain(PRESTIGE.min), PRESTIGE.k, `no mínimo dá ${PRESTIGE.k} cristais`);
eq(E.prestigeGain(PRESTIGE.min * 32), PRESTIGE.k * 2, '32× o mínimo dá o dobro (expoente 0,2)');
// progressivo: os cristais vêm do ganho TOTAL e o inverno dá só os que faltam
eq(E.prestigeGain(PRESTIGE.min * 32, PRESTIGE.k), PRESTIGE.k, 'com 10 cristais e 32× o mínimo no total, o inverno dá só os 10 que faltam');
eq(E.prestigeGain(PRESTIGE.min, PRESTIGE.k), 0, 'logo depois do 1º inverno não há cristal novo (precisa ganhar mais)');
eq(E.prestigeGain(PRESTIGE.min, 30), 0, 'quem tem mais cristais do que a conta daria não perde nenhum (ganho nunca é negativo)');
eq([E.totalForCrystals(10), E.totalForCrystals(20), E.totalForCrystals(30)].map(Math.round), [PRESTIGE.min, PRESTIGE.min * 32, PRESTIGE.min * 243], 'limiares sobem: 10, 20, 30 cristais com 1×, 32×, 243× o mínimo');
replaceState({ crystals: 10, totalEarned: PRESTIGE.min });
near(E.nextCrystalAt(), E.totalForCrystals(11), 'depois do 1º inverno, o próximo cristal vem com mais ganho total');
ok(E.prestigeGain(E.nextCrystalAt()) === 1 && E.prestigeGain(E.nextCrystalAt() * 0.999) === 0, 'o limiar mostrado é exatamente onde nasce o próximo cristal');
replaceState();
replaceState({ crystals: 10 });
near(E.incomeMult(), 1 + 10 * PRESTIGE.bonus, '10 cristais multiplicam a renda');

console.log('\n=== ganhos offline ===');
replaceState({ help: [20, 5, 0, 0, 0, 0, 0, 0, 0], motor: 3, auto: true });
{
  const r = E.idleProduction(3600);
  const off = applyOffline(3600);
  ok(off && off.value > 0, '1 h fora com frota rende dinheiro');
  near(state.money, (r.processed / 0.05) * E.mval() * E.incomeMult(), 'valor = processado pela fábrica × preço do boneco');
  ok(r.processed <= E.facRate() * 3600 + 1e-9, 'a fábrica continua sendo o limite');
}
replaceState({ help: [20, 0, 0, 0, 0, 0, 0, 0, 0], auto: false });
{
  const off = applyOffline(30 * 3600);
  ok(off.capped && off.used === OFFLINE.hours * 3600, `conta no máximo ${OFFLINE.hours} h`);
  ok(state.money === 0 && state.men > 0 && state.stock > 0, 'sem vendedor automático, os bonecos esperam na fábrica');
}
replaceState({ help: [20, 0, 0, 0, 0, 0, 0, 0, 0] });
eq(applyOffline(OFFLINE.minSeconds - 1), null, 'menos de um minuto fora não conta');
eq(applyOffline(-500), null, 'relógio voltando no tempo não dá nem tira nada');
replaceState();
eq(applyOffline(3600), null, 'sem frota não há ganho offline');

console.log('\n=== save ===');
{
  // save antigo (v1, sem versão nem hora) migra sem perder nada
  const v1 = { s: { ...freshState(), money: 1234, motor: 4, help: [3, 1, 0, 0, 0, 0, 0, 0, 0], earned: 5000 } };
  delete v1.s.crystals; delete v1.s.totalEarned; delete v1.s.lastSavedAt;
  const m = P.migrate(JSON.parse(JSON.stringify(v1)));
  eq([m.v, m.s.money, m.s.legacyEarned, m.s.totalEarned, m.s.lastSavedAt, m.s.earned], [P.SAVE_VERSION, 1234, 5000, 0, 0, 0], 'v1 → v2 mantém o dinheiro, guarda o ganho antigo como histórico e recomeça a temporada');
  eq(P.migrate({ nada: 1 }), null, 'lixo não é save');
  const s = P.sanitize({ ...freshState(), money: NaN, hop: -5, cur: -1, help: [1, 'x'], own: [1] });
  eq([s.money, s.hop, s.cur, s.help.length, s.help[1], s.own[0], s.own.length], [0, 0, -1, 9, 0, true, VEHICLES.length], 'números inválidos voltam ao padrão (sem estragar o resto)');
  // v2 → v3: veículos novos entraram no meio da lista; os que o jogador tinha continuam os mesmos
  const v2 = { v: 2, s: { ...freshState(), own: [true, false, false, true, false, false, false], vc: [5, 0, 0, 9, 0, 0, 0], cur: 3 } };
  const m3 = P.migrate(JSON.parse(JSON.stringify(v2)));
  eq([m3.v, ownedIds(m3.s.own), curId(m3.s.own, m3.s.cur), m3.s.vc[VEHICLES.findIndex((v) => v.id === 'fresadora')]], [P.SAVE_VERSION, 'moto,fresadora', 'fresadora', 9], 'v2 → v3: moto e fresadora continuam suas, com a carga e o veículo em uso');
  // save novo que passou por uma versão antiga e voltou como v2, já com 12 veículos: não converte de novo
  const back = { v: 2, s: { ...freshState(), own: VEHICLES.map((v) => v.id === 'quad'), cur: 1 } };
  const mb = P.migrate(JSON.parse(JSON.stringify(back)));
  eq([ownedIds(mb.s.own), curId(mb.s.own, mb.s.cur)], ['quad', 'quad'], 'save novo que voltou como v2 não é convertido duas vezes');

  // ida e volta pelo localStorage
  mem.clear();
  replaceState({ money: 4.8e6, crystals: 12, help: [7, 2, 1, 0, 0, 0, 0, 0, 0], started: true });
  const before = Date.now();
  P.save();
  ok(state.lastSavedAt >= before, 'o save grava a hora');
  const saved = JSON.parse(mem.get(STORAGE_KEY));
  eq([saved.v, typeof saved.t, saved.app], [P.SAVE_VERSION, 'number', 'dev'], 'formato versionado com hora e versão do jogo');
  replaceState();
  P.load();
  eq([state.money, state.crystals, state.help[2]], [4.8e6, 12, 1], 'carrega o que foi salvo');

  // save principal corrompido: usa a cópia de segurança
  mem.set(STORAGE_KEY, '{quebrado');
  replaceState();
  P.load();
  eq([state.money, P.persistence.loadedFrom], [4.8e6, 'cópia de segurança'], 'save corrompido cai na cópia de segurança');

  // chave antiga continua a mesma
  eq(STORAGE_KEY, 'continenteNevado.v1', 'a chave do save não mudou');
}

console.log('\n=== retrocompatibilidade (saves reais de cada versão, em tests/fixtures) ===');
{
  const { FINE } = await import(G + 'world/snowField.js');
  const fixture = (name) => JSON.parse(readFileSync(`tests/fixtures/save-${name}.json`, 'utf8'));
  const loadRaw = (d) => {
    mem.clear();
    FINE.m.clear();
    mem.set(STORAGE_KEY, JSON.stringify(d));
    replaceState();
    P.load();
  };
  for (const name of ['original', 'v1.0.0', 'v1.1.0', 'v1.1.1', 'v1.2.0', 'v1.3.0', 'v1.4.0']) {
    const d = fixture(name), o = d.s;
    loadRaw(d);
    const toolId = (d.v || 1) < 5 ? LEGACY_TOOL_ORDER[o.tool | 0] : TOOLS[o.tool | 0].id;
    eq([TOOLS[state.tool].id, SLEDS[state.sled].id, (state.fup || []).join()], [toolId, SLEDS[o.sled | 0].id, (o.fup || [0, 0]).join()], `save ${name}: ferramenta, trenó e melhorias a pé`);
    eq(
      [state.money, state.motor, state.lines, state.deco, state.help.join(), ownedIds(state.own), curId(state.own, state.cur), state.postos.length, state.chests.join()],
      [o.money, o.motor, o.lines, o.deco, o.help.join(), ownedIds(o.own), curId(o.own, o.cur), o.postos.length, o.chests.join()],
      `save ${name}: dinheiro, melhorias, frota, veículos, postos e baús`
    );
    ok(FINE.m.size === (d.f2 || []).length && FINE.m.size > 0, `save ${name}: buracos escavados voltam (${FINE.m.size} trechos)`);
    P.save();
    const again = JSON.parse(mem.get(STORAGE_KEY));
    eq([again.v, (again.f2 || []).length], [P.SAVE_VERSION, (d.f2 || []).length], `save ${name}: regravado no formato atual sem perder os buracos`);
  }
  // jogo original: a temporada da economia antiga não vira cristais
  loadRaw(fixture('original'));
  eq([state.earned, E.prestigeGain()], [0, 0], 'save do jogo original: temporada recomeça (sem cristais de graça)');
  ok(state.legacyEarned >= 1e9 && state.totalEarned === 0, 'save do jogo original: o ganho da economia antiga fica só como histórico (não vira cristais)');
  // save novo que passou pelo jogo original (perdeu "v" e "t", mas manteve os campos novos)
  const trip = fixture('v1.1.0');
  Object.assign(trip.s, { crystals: 15, prestiges: 1, earned: 7e6, totalEarned: 9e6 });
  delete trip.v; delete trip.t; delete trip.app;
  loadRaw(trip);
  eq([state.crystals, state.prestiges, state.earned], [15, 1, 7e6], 'save novo que passou pelo jogo original mantém cristais e temporada');
}

console.log('\n=== a pé (1.4.0) ===');
{
  // v4 → v5: entraram ferramentas no meio da lista; quem tinha o soprador continua com o soprador
  for (const [old, id] of [[0, 'maos'], [2, 'palarga'], [3, 'soprador'], [4, 'sopradorind']]) {
    const m5 = P.migrate({ v: 4, s: { ...freshState(), tool: old } });
    eq([m5.v, TOOLS[m5.s.tool].id], [P.SAVE_VERSION, id], `v4 → v5: ferramenta ${old} continua sendo ${id}`);
  }
  ok(TOOLS.length === 10 && SLEDS.length === 10, 'linha a pé com 10 ferramentas e 10 trenós');
  ok(TOOLS.every((t, i) => i === 0 || (t.rate > TOOLS[i - 1].rate && t.c > TOOLS[i - 1].c && t.r >= TOOLS[i - 1].r)), 'cada ferramenta coleta mais, alcança mais e custa mais que a anterior');
  ok(SLEDS.every((t, i) => i === 0 || (t.v > SLEDS[i - 1].v && t.c > SLEDS[i - 1].c)), 'cada trenó carrega mais e custa mais que o anterior');
  // Força e Reforço: sem teto, multiplicam coleta e carga
  replaceState({ tool: 1, sled: 1, fup: [3, 2] });
  near(E.toolRate(), TOOLS[1].rate * FOOT_UPGRADES[0].mult ** 3, 'Força nível 3 multiplica a coleta');
  near(E.sledCap(), SLEDS[1].v * FOOT_UPGRADES[1].mult ** 2, 'Reforço nível 2 multiplica a carga do trenó');
  near(E.loadCap(), E.sledCap(), 'a pé, a carga máxima é a do trenó reforçado');
  ok(FOOT_UPGRADES.every((u) => u.max === Infinity) && isFinite(E.fUpCost(0)) && E.fUpCost(1) > FOOT_UPGRADES[1].c0, 'melhorias a pé sem teto e com preço crescente');
  replaceState({ fup: [80, 80] });
  ok(isFinite(E.fUpCost(0)) && isFinite(E.toolRate()), 'melhorias a pé têm preço em qualquer nível');
  // save sem o campo novo (versões antigas) começa do nível 0
  replaceState();
  eq([state.fup.join(), E.fLevel(0), E.fLevel(1)], ['0,0', 0, 0], 'save sem melhorias a pé começa do nível 0');
}

console.log('\n=== economia sem teto ===');
{
  replaceState();
  // decorações: as 10 com nome e depois ✦1, ✦2… (valor ×2 por nível)
  eq([E.decoName(9), E.decoName(10), E.decoName(12)], ['Cristal brilhante', 'Cristal brilhante ✦1', 'Cristal brilhante ✦3'], 'decorações continuam depois da última (✦)');
  eq([E.decoValue(10), E.decoValue(11)], [E.decoValue(9) * 2, E.decoValue(9) * 4], 'cada ✦ dobra o valor do boneco');
  ok(E.decoCost(11) > E.decoCost(10) && isFinite(E.decoCost(60)), 'decoração tem preço para qualquer nível');
  // marcos da frota: a cada 25 unidades do mesmo tipo, a produção dobra
  replaceState({ help: [24, 0, 0, 0, 0, 0, 0, 0, 0] });
  const r24 = E.fleetRate(0);
  replaceState({ help: [25, 0, 0, 0, 0, 0, 0, 0, 0] });
  near(E.fleetRate(0), (r24 / 24) * 25 * 2, 'a 25ª unidade dobra a produção daquele tipo');
  // motor, linhas e melhorias de veículo sem teto
  replaceState({ motor: 500, lines: 80 });
  ok(isFinite(E.motorCost()) && isFinite(E.lineCost()) && E.facRate() > 0, 'motor e linhas têm preço em qualquer nível');
  replaceState({ vup: Array(36).fill(40) });
  ok(isFinite(E.vUpCost(0, 0)) && E.vCap(0) > 1e6, 'melhorias de veículo continuam depois do nível 5');
  // exportação: tende a 50% e o cais despacha no máximo o volume da fábrica
  eq([0, 1, 5, 10].map((l) => Math.round(E.exportShare(l) * 1000) / 10), [0, 7.5, 27.8, 40.2], 'exportação: 0%, 7,5%, 28%, 40%…');
  ok(E.exportShare(500) <= 0.5, 'exportação nunca passa de 50% do preço');
  replaceState({ help: [0, 0, 0, 0, 0, 30, 0, 0, 0], export: 3 });
  const ip = E.idleProduction(3600);
  ok(ip.exported > 0 && ip.exported <= E.facRate() * 3600 + 1e-6, 'offline: excesso do funil é exportado, até o volume da fábrica');
}

console.log('\n=== lembranças do inverno ===');
{
  replaceState({ crystals: 19 });
  E.applyPerks();
  eq([state.auto, E.offlineHours()], [false, OFFLINE.hours], 'com 19 cristais ainda não há lembranças');
  replaceState({ crystals: 85 });
  E.applyPerks();
  eq([state.auto, E.offlineHours(), state.tool, state.sled, state.det], [true, 12, 2, 2, false], 'com 85 cristais: vendedor, offline 12 h, Pá larga e Trenó grande');
  replaceState({ crystals: 1500 });
  E.applyPerks();
  eq([state.det, state.tele, E.offlineHours(), ownedIds(state.own)], [true, true, 24, 'moto'], 'com 1.500 cristais: detector, teletransporte, offline 24 h e moto');
  // save v3 com cristais da conta antiga (√): o ganho total vira o equivalente na conta nova
  const v3 = { v: 3, s: { ...freshState(), crystals: 200, totalEarned: 1.6e9 } };
  const m4 = P.migrate(JSON.parse(JSON.stringify(v3)));
  eq([m4.v, m4.s.crystals, E.prestigeGain(m4.s.totalEarned, m4.s.crystals)], [P.SAVE_VERSION, 200, 0], 'v3 → v4: mantém os 200 cristais, sem cristal de graça');
  ok(m4.s.totalEarned >= E.totalForCrystals(200) * 0.999, 'v3 → v4: o próximo cristal exige mais do que os 200 já exigiram');
}

console.log('\n=== versão e neve ===');
{
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')).version;
  const top = (readFileSync('CHANGELOG.md', 'utf8').match(/^## \[([0-9]+\.[0-9]+\.[0-9]+)\]/m) || [])[1];
  eq(top, pkg, `versão do package.json (${pkg}) é a mais recente do CHANGELOG`);
  ok(/^[0-9]+\.[0-9]+\.[0-9]+$/.test(pkg), 'versão no formato MAIOR.MENOR.CORREÇÃO');
  near(SNOW_REFILL, 0.004 * 0.01, 'neve enche os buracos a 1% da taxa antiga');
  eq(BLIZZARD_REFILL_MULT, 10, 'nevasca continua 10× a taxa normal');
}

console.log('\n=== curva (simulador) ===');
const run = (profile, crystals = 0) =>
  JSON.parse(execFileSync(process.execPath, ['scripts/balance.mjs', profile, '50', '--json'], { env: { ...process.env, CRYSTALS: String(crystals) } }).toString());
for (const p of ['ativo', 'meio', 'idle']) {
  const r = run(p);
  const min = r.prestigeAt / 60;
  ok(r.prestigeAt && min >= 20 && min <= 45, `${p}: primeiro prestígio entre 20 e 45 min (${min.toFixed(1)} min)`);
  if (p !== 'idle') {
    let prev = 0, maxGap = 0, n = 0;
    for (const e of r.log) { if (e.t > 900) break; maxGap = Math.max(maxGap, e.t - prev); prev = e.t; n++; }
    ok(maxGap <= 90, `${p}: nos primeiros 15 min nenhuma pausa sem compra passa de 90 s (${Math.round(maxGap)} s)`);
    ok(n >= 30, `${p}: pelo menos 30 compras nos primeiros 15 min (${n})`);
  }
}

console.log('\n=== longo prazo (6 temporadas, simulador) ===');
{
  const long = JSON.parse(execFileSync(process.execPath, ['scripts/balance-long.mjs', 'ativo', '6', '3', '--json']).toString());
  const rows = long.rows;
  ok(rows.length === 6 && rows.every((r) => r.reached), 'as 6 temporadas chegam ao próximo inverno');
  ok(rows.slice(1).every((r) => r.t >= 15 * 60), `nenhuma temporada encolhe abaixo de 15 min (${rows.map((r) => Math.round(r.t / 60)).join(', ')} min)`);
  ok(rows.every((r) => r.t <= 90 * 60), 'nenhuma temporada passa de 1h30 (o jogo não estagna)');
  ok(rows.every((r) => r.maxed.filter((m) => /motor|linhas|decora|no máx/.test(m)).length === 0), 'nenhuma linha de melhoria chega a um teto');
  ok(rows.every((r, i) => i === 0 || r.income > rows[i - 1].income * 2), 'a renda máxima cresce a cada temporada');
}

console.log(fails ? `\n${fails} teste(s) falharam.` : '\nTudo certo.');
process.exit(fails ? 1 : 0);
