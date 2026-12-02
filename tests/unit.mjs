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
const { PRESTIGE, OFFLINE, VEHICLES, LEGACY_VEHICLE_ORDER, TOOLS, SLEDS, LEGACY_TOOL_ORDER, FOOT_UPGRADES, VEHICLE_TOP_SPEED } = await import(G + 'config/catalog.js');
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
  eq([saved.v, typeof saved.t, saved.app], [P.SAVE_VERSION, 'number', (await import('../games.config.js')).gameVersion('continente-nevado')], 'formato versionado com hora e a versão do próprio jogo (games.config.js)');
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
  for (const name of ['original', 'v1.0.0', 'v1.1.0', 'v1.1.1', 'v1.2.0', 'v1.3.0', 'v1.4.0', 'v2.0.0', 'v2.5.0', 'v2.6.0']) {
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

console.log('\n=== dirigível no topo (2.8.0) ===');
{
  // v7 → v8: o dirigível e a fortaleza trocaram de lugar; quem tinha cada um continua com o mesmo
  const own = VEHICLES.map((_, i) => i === 10),
    vc = VEHICLES.map((_, i) => (i === 10 ? 123 : 0)),
    vup = VEHICLES.flatMap((_, i) => (i === 10 ? [1, 2, 3] : [0, 0, 0]));
  const m8 = P.migrate({ v: 7, s: { ...freshState(), own, vc, vup, cur: 10, mp: { amigo: { own: [...own], cur: 10 } } } });
  const D = VEHICLES.findIndex(v => v.id === 'dirigivel');
  eq([m8.v, m8.s.own[D], m8.s.vc[D], m8.s.vup.slice(D * 3, D * 3 + 3), m8.s.cur, m8.s.mp.amigo.cur], [P.SAVE_VERSION, true, 123, [1, 2, 3], D, D], 'v7 → v8: quem tinha o dirigível continua com ele (carga, melhorias e em uso)');
  ok(D === VEHICLES.length - 1 && VEHICLES.every((v, i) => i === 0 || (v.rate > VEHICLES[i - 1].rate && v.c > VEHICLES[i - 1].c)), 'o dirigível é o último e o mais forte; cada veículo coleta mais e custa mais que o anterior');
  ok(VEHICLES[D].len > VEHICLES.find(v => v.id === 'fortaleza').len, 'o dirigível é o maior veículo');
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
  // motor, linhas e melhorias de veículo sem teto
  replaceState({ motor: 500, lines: 80 });
  ok(isFinite(E.motorCost()) && isFinite(E.lineCost()) && E.facRate() > 0, 'motor e linhas têm preço em qualquer nível');
  replaceState({ vup: Array(36).fill(40) });
  ok(isFinite(E.vUpCost(0, 1)) && isFinite(E.vUpCost(0, 2)) && E.vCap(0) > 1e6, 'caçamba e ferramenta dos veículos continuam depois do nível 5');
}

console.log('\n=== ajudantes de verdade (2.6) ===');
{
  const { FLEET, WALKERS, HELPER_SPEED: HS } = await import(G + 'config/catalog.js');
  replaceState({ help: [5, 0, 0, 0, 0, 0, 1, 0, 0] });
  eq([E.helpCost(0), E.helpCost(6), isFinite(E.helpCost(1))], [Infinity, Infinity, true], 'no máximo (5 de cada; estruturas, 1) não dá para comprar mais');
  ok(FLEET.every((F, i) => F.max === (i < WALKERS ? 5 : 1)), 'limite: 5 de cada tipo que anda, 1 de cada estrutura');
  // Velocidade: única melhoria, para todo o tipo, até a velocidade máxima (≈ 2,5×)
  const r0 = E.hUnitRate(0);
  replaceState({ help: [5, 0, 0, 0, 0, 0, 0, 0, 0], hsp: [HS.max, 0, 0, 0, 0, 0, 0, 0, 0] });
  near(E.hPace(0), Math.pow(HS.mult, HS.max), 'Velocidade no máximo: ritmo 1,2^5');
  ok(E.hPace(0) <= 2.5 && E.helpSpeedCost(0) === Infinity && isFinite(E.helpSpeedCost(1)), 'para na velocidade máxima (≤ 2,5×) e não tem mais preço');
  near(E.hUnitRate(0), r0 * E.hPace(0), 'andar, cavar e descarregar mais rápido: a produção cresce na mesma proporção');
  const F = FLEET[0];
  replaceState({ help: [1, 0, 0, 0, 0, 0, 0, 0, 0] });
  near(E.hUnitRate(0), F.bag / (F.bag / F.dig + (2 * E.hDist(0)) / F.sp + F.un), 'produção de um ajudante = bolsa ÷ tempo da viagem (cavar, ir e voltar, descarregar)');
  ok(FLEET.slice(0, WALKERS).every((F, i) => i === 0 || (F.c > FLEET[i - 1].c && E.hUnitRate(i) > E.hUnitRate(i - 1) * 3)), 'cada tipo custa mais e produz bem mais que o anterior');
  // na simulação de verdade: andam, cavam (buracos no terreno), voltam e enchem o funil
  const H = await import(G + 'game/helpers.js');
  const { FINE, COARSE } = await import(G + 'world/snowField.js');
  replaceState({ help: [3, 1, 0, 0, 0, 0, 0, 0, 0] });
  H.clearCrew();
  H.syncCrew(true);
  const before = FINE.m.size + COARSE.m.size;
  const modes = new Set();
  for (let t = 0; t < 600; t += 0.1) {
    H.updateCrew(0.1);
    for (const u of H.crew) modes.add(u.mode);
  }
  ok(H.crew.length === 4, 'uma unidade no mundo para cada ajudante comprado');
  ok(state.hop > 0 && state.remP > 0 && FINE.m.size + COARSE.m.size > before, `cavaram buracos de verdade e levaram ${state.hop.toFixed(1)} m³ ao funil em 10 min`);
  ok([0, 1, 2, 3].every((m) => modes.has(m)), 'passam por ir, cavar, voltar e descarregar');
  const est = (E.fleetRate(0) + E.fleetRate(1)) * 600;
  ok(state.hop > est * 0.3 && state.hop < est * 3, `a estimativa da loja bate com o jogo (${state.hop.toFixed(1)} m³ de ~${est.toFixed(1)} m³)`);
  H.clearCrew();
  // save v6 → v7: quem tinha mais que o limite fica com o limite e recebe o que pagou pelos outros
  const m7 = P.migrate({ v: 6, s: { ...freshState(), money: 10, help: [7, 2, 0, 0, 0, 0, 3, 0, 0] } });
  const back7 = Math.round(FLEET[0].c * 1.15 ** 5) + Math.round(FLEET[0].c * 1.15 ** 6) + Math.round(FLEET[6].c * 1.15) + Math.round(FLEET[6].c * 1.15 ** 2);
  eq([m7.v, m7.s.help.join(), m7.s.money, m7.s.refundHelp], [P.SAVE_VERSION, '5,2,0,0,0,0,1,0,0', 10 + back7, back7], 'v6 → v7: ajudantes acima do limite viram dinheiro de volta');
  replaceState();
}

console.log('\n=== velocidade máxima e venda do funil (2.0) ===');
{
  // cada veículo tem a sua velocidade máxima; o Motor para nela
  replaceState({ vup: Array(36).fill(0) });
  ok(VEHICLES.every((V, i) => E.vTopSpeed(i) === V.sp * VEHICLE_TOP_SPEED), 'velocidade máxima de cada veículo = 2,5× a de fábrica');
  replaceState({ vup: Array(36).fill(7) });
  ok(VEHICLES.every((V, i) => E.vSpeed(i) === E.vTopSpeed(i)) && E.vUpCost(0, 0) === Infinity, 'Motor no nível 7 chega na máxima e para');
  replaceState({ vup: Array(36).fill(40) });
  ok(VEHICLES.every((V, i) => E.vSpeed(i) <= E.vTopSpeed(i)), 'nenhum veículo passa da máxima');
  // vender o funil: tudo de uma vez, pela metade do preço dos bonecos
  replaceState({ hop: 10, deco: 2 });
  near(E.hopperValue(), (10 / 0.05) * 2 * 0.5, 'funil de 10 m³ vale metade de 200 bonecos sem decoração (neve crua)');
  const r = E.sellHopper();
  eq([state.hop, state.money, Math.round(r.vol)], [0, r.value, 10], 'Vender funil esvazia o funil e paga');
  eq(E.sellHopper(), null, 'funil vazio: nada a vender');
  // offline: a frota enche o funil e o que a fábrica não processa fica esperando a venda
  replaceState({ help: [5, 5, 5, 5, 5, 5, 0, 0, 0], hsp: [5, 5, 5, 5, 5, 5, 0, 0, 0] });
  const ip = E.idleProduction(3600);
  near(ip.hopLeft, ip.mined - ip.processed, 'offline: o excesso fica no funil');
  // save v5 → v6: devolve o gasto com Exportação e com Motor acima do nível 7
  const m6 = P.migrate({ v: 5, s: { ...freshState(), money: 100, export: 2, vup: Array(36).fill(0).map((x, i) => (i === 0 ? 9 : 0)) } });
  const back = 1500 + 3900 + Math.round(VEHICLES[0].c * 0.2 * 1.9 ** 7) + Math.round(VEHICLES[0].c * 0.2 * 1.9 ** 8);
  eq([m6.v, m6.s.export, m6.s.vup[0], m6.s.money, m6.s.refund], [P.SAVE_VERSION, undefined, 7, 100 + back, back], 'v5 → v6: devolve Exportação e Motor acima do 7, Motor fica no 7');
}

console.log('\n=== modo Níveis (2.0) ===');
{
  const { mode } = await import(G + 'config/mode.js');
  const { LEVELS, LEVEL_MULT, LEVEL_DONE } = await import(G + 'config/levels.js');
  const LV = await import(G + 'world/level.js');
  const T = await import(G + 'world/terrain.js');
  const SF = await import(G + 'world/snowField.js');
  const LP = await import(G + 'game/levelProgress.js');
  const { LEVELS_KEY } = await import(G + 'config/constants.js');
  const total0 = T.TOTAL_SNOW;
  mode.id = 'niveis';

  // geometria: o volume cresce a cada nível; neve só no campo; barranco em volta; ninguém sai da área
  const vols = LEVELS.map((L, i) => LV.setLevel(i + 1).total);
  ok(vols.every((v, i) => v > 0 && (i === 0 || v > vols[i - 1] * 2)), `cada nível tem bem mais neve que o anterior (${vols.map((v) => v.toPrecision(2)).join(', ')} m³)`);
  LV.setLevel(3);
  const L = LV.lvl, mid = [0, (L.z0 + L.z1) / 2];
  ok(T.snowBaseAt(...mid) > 0 && T.snowBaseAt(0, 0) === 0 && T.snowBaseAt(L.x1 + 30, mid[1]) === 0, 'neve que conta só no campo (nem na base, nem fora)');
  ok(LV.bankAt(L.x1 + 30, mid[1]) > 0.3 && LV.bankAt(...mid) === 0 && LV.bankAt(0, -1) === 0, 'barranco fixo em volta da área, nada dentro');
  ok(T.snowBaseAt(L.fac.x, L.fac.z) === 0 && T.snowBaseAt(L.spawn.x, L.spawn.z) === 0 && T.snowBaseAt(0, L.z1 - 1) > 0, 'a fábrica e o ponto de partida ficam na faixa sem neve, de frente para o campo');
  const p = { x: L.x1 + 50, z: mid[1] };
  LV.confine(p, 1);
  ok(LV.inArea(p.x, p.z, 0.5), `quem sai do campo volta para dentro (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
  const q = { x: 0, z: 80 };
  LV.confine(q, 1);
  ok(LV.inArea(q.x, q.z, 0.5) && q.z > L.z1, 'quem sai pelo lado da fábrica volta para a faixa da fábrica');
  ok(LEVELS.every((Lv, i) => LV.setLevel(i + 1).theme === Lv.theme && LV.lvl.depth > 0), 'cada nível tem o seu mapa (tema) e neve');
  LV.setLevel(3);

  // liberação por nível e multiplicador
  replaceState({ lv: 1 });
  eq([E.unlocked('tool', 2), E.unlocked('tool', 3), E.unlocked('veh', 0), E.unlocked('fleet', 1)], [true, false, false, false], 'nível 1: só pás e vizinhos (sem veículos)');
  replaceState({ lv: 2 });
  eq([E.unlocked('veh', 0), E.unlocked('veh', 1), E.unlockLevel('veh', VEHICLES.length - 1)], [true, false, LEVELS.length], 'nível 2 libera a moto; o dirigível (o maior) só no último');
  ok(LEVELS.every((Lv, i) => i === 0 || ['tool', 'sled', 'veh', 'fleet'].every((k) => Lv.unlock[k] >= LEVELS[i - 1].unlock[k])), 'cada nível libera pelo menos o que o anterior liberava');
  replaceState({ lv: 4, crystals: 500 });
  near(E.incomeMult(), LEVEL_MULT ** 3, 'nível 4: dinheiro × 1,5³ (cristais não contam no modo Níveis)');
  E.applyPerks();
  eq([state.auto, state.tool], [false, 0], 'sem lembranças do inverno: todo nível começa com as mãos');

  // progresso: medido no terreno; a frota afina a neve por igual; termina em 99,5%
  replaceState({ lv: 2 });
  LV.setLevel(2);
  SF.snowState.gf = 0;
  SF.FINE.m.clear();
  SF.COARSE.m.clear();
  LP.measureLevel();
  ok(LP.progress.frac < 0.01 && Math.abs(LP.progress.rem / LV.lvl.total - 1) < 0.02, `começo: nada limpo, faltam ${Math.round(LP.progress.rem)} de ${Math.round(LV.lvl.total)} m³`);
  const took = LP.levelFleet(LV.lvl.total * 0.5);
  LP.measureLevel();
  ok(Math.abs(took / LV.lvl.total - 0.5) < 0.01 && Math.abs(LP.progress.frac - 0.5) < 0.03, `a frota tirou metade: ${(LP.progress.frac * 100).toFixed(1)}% limpo`);
  LP.progress.done = false;
  LP.levelFleet(LV.lvl.total);
  LP.progress.t = 1;
  ok(LP.updateLevel(0.1) && LP.progress.done && LP.progress.frac >= LEVEL_DONE, 'nível limpo: avisa uma vez');
  ok(!LP.updateLevel(0.1), '… e não avisa de novo');

  // save do modo Níveis: chave própria (o do Infinito fica intocado) e buracos comprimidos
  mem.clear();
  replaceState({ lv: 2, money: 77, started: true });
  LV.setLevel(2);
  SF.snowState.gf = 0.2;
  SF.FINE.m.clear();
  const zz = LV.lvl.z0 + 5;
  SF.digAt(0, zz, 3, 1e9, 1e9); // um buraco limpo até o chão
  SF.digAt(6, zz, 2, 0.4, 1e9); // e uma pazada parcial ao lado
  const before = [[0, zz], [6, zz], [1.5, zz + 1], [12, zz + 9]].map(([x, z]) => SF.snowAt(x, z));
  P.save();
  ok(mem.has(LEVELS_KEY) && !mem.has(STORAGE_KEY), 'modo Níveis grava na chave dele, sem tocar no save do Infinito');
  const raw = mem.get(LEVELS_KEY);
  SF.FINE.m.clear();
  replaceState();
  P.load();
  const after = [[0, zz], [6, zz], [1.5, zz + 1], [12, zz + 9]].map(([x, z]) => SF.snowAt(x, z));
  ok(after.every((v, i) => Math.abs(v - before[i]) < 0.02), `buracos voltam iguais (${before.map((v) => v.toFixed(2))} → ${after.map((v) => v.toFixed(2))})`);
  eq([state.lv, state.money, +SF.snowState.gf.toFixed(3)], [2, 77, 0.2], 'nível, dinheiro e neve afinada pela frota voltam');
  ok(raw.length < 60000, `save do nível pequeno (${(raw.length / 1024).toFixed(1)} KB)`);

  // de volta ao Infinito para os próximos testes
  mode.id = 'infinito';
  LV.lvl.on = false;
  T.setTotalSnow(total0);
  SF.snowState.gf = 0;
  SF.FINE.m.clear();
  SF.COARSE.m.clear();
  replaceState();
}

console.log('\n=== multijogador ===');
{
  const { mode } = await import(G + 'config/mode.js');
  const { MULTI } = await import(G + 'config/levels.js');
  const LV = await import(G + 'world/level.js');
  const T = await import(G + 'world/terrain.js');
  const SF = await import(G + 'world/snowField.js');
  const S = await import(G + 'net/session.js');
  const { MULTI_KEY } = await import(G + 'config/constants.js');
  const total0 = T.TOTAL_SNOW;
  mode.id = 'multi';
  ok(S.SHARED.every((k) => !S.PERSONAL.includes(k)) && [...S.SHARED, ...S.PERSONAL].every((k) => k in freshState()), 'o que é da sala e o que é de cada jogador não se misturam (e existem no estado)');
  replaceState({ lv: 1 });
  ok(E.unlocked('veh', 11) && E.unlocked('fleet', 8) && E.unlocked('tool', 9), 'multijogador: tudo liberado na loja');
  near(E.incomeMult(), MULTI.mult, 'multijogador: dinheiro com o multiplicador da sala');
  const L = LV.setMultiMap();
  ok(L.theme === 'geleira' && L.W === 4000 && Math.abs(L.total / MULTI.vol - 1) < 0.02, `mapa da Geleira com a neve da sala (${L.total.toPrecision(3)} m³)`);
  // o mapa escavado vai inteiro para quem entra (comprimido) e volta igual
  SF.snowState.gf = 0.1;
  SF.FINE.m.clear();
  SF.COARSE.m.clear();
  const z = L.z0 + 400;
  SF.digAt(10, z, 3, 50, 1e9);
  SF.digAt(-200, z, 40, 1e6, 1e9);
  const pts = [[10, z], [11.5, z], [-200, z], [-180, z + 20], [500, z]],
    before = pts.map(([x, zz]) => SF.snowAt(x, zz));
  const w = JSON.parse(JSON.stringify(P.exportWorld()));
  SF.FINE.m.clear();
  SF.COARSE.m.clear();
  SF.snowState.gf = 0;
  P.importWorld(w);
  const after = pts.map(([x, zz]) => SF.snowAt(x, zz));
  ok(after.every((v, i) => Math.abs(v - before[i]) < 0.05), `quem entra recebe o mapa escavado igual (${JSON.stringify(w).length} bytes)`);
  // a mesma sequência de escavações dá o mesmo mapa (é assim que os jogadores ficam iguais)
  SF.snowState.noSlump = true;
  const seq = [[0, z, 2, 3, 1e9], [1, z, 2, 3, 1e9], [0.5, z + 1, 5, 40, 2], [300, z, 30, 9e5, 1e9]];
  const run = () => {
    SF.FINE.m.clear();
    SF.COARSE.m.clear();
    seq.forEach((d) => SF.digAt(...d));
    return pts.map(([x, zz]) => SF.snowAt(x, zz).toFixed(6)).join();
  };
  eq(run(), run(), 'mesmas escavações na mesma ordem = mesmo mapa');
  SF.snowState.noSlump = false;
  // quem entrou na sala de outro não grava o mapa por cima do dele
  mem.clear();
  S.net.role = 'client';
  P.save();
  ok(!mem.has(MULTI_KEY), 'quem entrou na sala de outro não grava o mapa');
  S.net.role = null;
  P.save();
  ok(mem.has(MULTI_KEY), 'o anfitrião grava a sala na chave do multijogador');
  // de volta
  mode.id = 'infinito';
  LV.lvl.on = false;
  T.setTotalSnow(total0);
  SF.snowState.gf = 0;
  SF.FINE.m.clear();
  SF.COARSE.m.clear();
  replaceState();
}

console.log('\n=== gelo, desabamento, camadas e áreas (2.5) ===');
{
  const SF = await import(G + 'world/snowField.js');
  const I = await import(G + 'world/ice.js');
  const A = await import(G + 'config/areas.js');
  const LV = await import(G + 'world/level.js');
  const { MAP_HALF } = await import(G + 'config/constants.js');
  replaceState();
  SF.FINE.m.clear();
  SF.COARSE.m.clear();
  SF.LOOSE_F.m.clear();
  // desabamento: cavar a base de uma parede funda derruba neve no buraco, sem criar nem sumir neve
  const x = 3000, z = 3000,
    region = () => { let t = 0; for (let j = -40; j <= 40; j++) for (let i = -40; i <= 40; i++) t += SF.snowAt(x + i, z + j); return t; };
  const t0 = region();
  let cols = 0;
  SF.collapseHooks.onCollapse = () => cols++;
  let got = 0, effort = 0;
  for (let k = 0; k < 1500; k++) {
    effort += 0.012;
    got += SF.digAt(x, z, 1, 0.012, 1e9);
  }
  SF.collapseHooks.onCollapse = null;
  ok(cols > 0, `cavar por baixo derruba a parede (${cols} desabamentos)`);
  near(t0 - region(), got, 'a neve que saiu da região é só a que foi coletada (o desabamento só muda a neve de lugar)', 1e-4);
  ok(got > effort * 1.2, `neve solta rende mais: ${got.toFixed(1)} m³ com esforço de ${effort.toFixed(1)} m³`);
  SF.FINE.m.clear();
  SF.LOOSE_F.m.clear();

  // gelo: bater na base derruba a coluna inteira; ponto fraco racha 3× mais rápido; o achado sai
  I.resetIce();
  const saved = {};
  I.bindIceSave(saved);
  I.streamIce(800, 800);
  const bl = [...I.ice.blocks.values()].find((b) => b.ny >= 3);
  ok(I.ice.blocks.size > 0 && bl, `formações de gelo aparecem no Infinito (${I.ice.blocks.size} perto)`);
  let fell = 0;
  I.iceHooks.onBreak = (b, v, f) => f && fell++;
  const base = [...Array(bl.n).keys()].find((v) => I.vCoords(bl, v)[1] === 0 && !bl.weak.has(v));
  const hp = I.vHp(bl, base);
  eq(I.hitVoxel(bl, base, hp * 0.5), 0, 'meio golpe não solta o pedaço');
  const broke = I.hitVoxel(bl, base, hp);
  eq([broke, fell], [bl.ny, bl.ny - 1], `quebrar a base solta a coluna toda (${bl.ny} pedaços, ${bl.ny - 1} caíram sem golpe)`);
  const weak = [...bl.weak][0];
  ok(weak !== undefined && I.hitVoxel(bl, weak, I.vHp(bl, weak) / 2.9) > 0, 'ponto fraco solta com um terço do dano');
  // o que quebrou fica salvo e volta igual
  const left = bl.left;
  I.resetIce();
  I.bindIceSave(saved);
  I.streamIce(800, 800);
  eq(I.ice.blocks.get(bl.key).left, left, 'formação mexida volta do save com os mesmos pedaços');
  I.iceHooks.onBreak = null;
  // achado: sai quando o miolo quebra
  const withItem = [...I.ice.blocks.values()].find((b) => b.item >= 0);
  if (withItem) {
    let item = 0;
    I.iceHooks.onItem = () => item++;
    I.hitVoxel(withItem, withItem.core, 1e9);
    eq(item, 1, 'quebrar o miolo libera o achado congelado');
    I.iceHooks.onItem = null;
  }
  I.resetIce();

  // camadas, regiões e áreas
  eq([A.LAYERS[A.layerAt(0)].n, A.LAYERS[A.layerAt(7)].n, A.LAYERS[A.layerAt(1000)].n], ['Neve fresca', 'Neve antiga', 'Gelo milenar'], 'camadas pela profundidade');
  const r1 = A.regionAt(5000, -7000, MAP_HALF), r2 = A.regionAt(5000, -7000, MAP_HALF);
  ok(r1.key === r2.key && r1.n === r2.n && / /.test(r1.n), `região com nome fixo (${r1.n})`);
  eq([A.regionAt(10, 10, MAP_HALF).n, A.regionAt(500, 0, MAP_HALF).n], ['Base', 'Arredores da base'], 'base e arredores');
  LV.setLevel(2);
  const zs = new Set();
  for (let k = 0; k < 400; k++) zs.add(LV.zoneAt(LV.lvl.x0 + ((k % 20) + 0.5) * (LV.lvl.W / 20), LV.lvl.z0 + (Math.floor(k / 20) + 0.5) * (LV.lvl.L / 20)));
  ok(zs.size === 4 && !zs.has(-1) && Object.values(A.ZONES).every((n) => n.length === 4), 'cada mapa tem 4 áreas com nome, cobrindo o campo');
  LV.lvl.on = false;
  replaceState();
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

console.log('\n=== curva do modo Níveis (simulador, perfil ativo) ===');
{
  const rows = JSON.parse(execFileSync(process.execPath, ['scripts/balance-levels.mjs', 'ativo', '--json'], { encoding: 'utf8', maxBuffer: 1 << 24 }));
  const min = rows.map((r) => r.t / 60);
  ok(rows.every((r) => r.done), 'os 10 níveis ficam limpos');
  ok(min[0] >= 3 && min[0] <= 9, `nível 1 é curto (${min[0].toFixed(1)} min)`);
  ok(min.every((m, i) => i === 0 || m > min[i - 1]), `cada nível demora mais que o anterior (${min.map((m) => m.toFixed(0)).join(', ')} min)`);
  ok(min[min.length - 1] <= 45, `nem o último passa de 45 min (${min[min.length - 1].toFixed(1)} min)`);
  ok(rows[0].veh === '—', 'nível 1 é limpo sem veículo');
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
