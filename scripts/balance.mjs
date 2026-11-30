// Simulador de balanceamento do Continente Nevado.
// Usa os PRÓPRIOS arquivos do jogo (catálogo, fórmulas de economia e estado), então os números
// medidos aqui são os do jogo. O que é modelo (não vem do jogo) é o comportamento do jogador:
//   - a pé: cava com a ferramenta até encher o trenó e anda até a fábrica ou um posto (ida e volta);
//   - de veículo: o mesmo, com a taxa, a carga e a velocidade do veículo;
//   - a frota manda neve direto para o funil; a fábrica é o gargalo (facRate);
//   - o robô compra sempre o item com melhor retorno (tempo de espera + tempo para se pagar).
//
// Uso: node scripts/balance.mjs [ativo|meio|idle] [minutos]
import { TOOLS, SLEDS, VEHICLES, FLEET, DECORATIONS, UPGRADES as U, VEHICLE_UPGRADES as VU } from '../src/games/continente-nevado/config/catalog.js';
import { SNOWMAN_VOLUME } from '../src/games/continente-nevado/config/constants.js';
import { state, replaceState } from '../src/games/continente-nevado/game/state.js';
import * as E from '../src/games/continente-nevado/game/economy.js';

const PROFILES = {
  // fração do tempo cavando de verdade (o resto é olhar a loja, explorar, distrair-se)
  ativo: { activity: 0.85 },
  meio: { activity: 0.45 },
  idle: { activity: 0.1 },
};
const profileName = process.argv[2] || 'ativo';
const P = PROFILES[profileName];
const MINUTES = +(process.argv[3] || 45);

/* ---------- modelo do jogador ativo ---------- */
const DIG_DIST = 90; // m da fábrica até neve boa (ver profundidade por distância no README do balanceamento)
const POSTO_DIST = 10; // com um posto construído onde se cava
function manualSupply(s = state) {
  let best = 0;
  const D = s.tele ? 0 : s.postos.length ? POSTO_DIST : DIG_DIST;
  // a pé
  {
    const r = TOOLS[s.tool].rate, cap = SLEDS[s.sled].v;
    const v = 0.5 * 8 + 0.5 * 8 / (1 + 1.1 * Math.pow(0.7, s.boots));
    best = cap / (cap / r + (2 * D) / v + 2);
  }
  // veículos que já tem
  VEHICLES.forEach((V, i) => {
    if (!s.own[i]) return;
    const v = E.vSpeed(i) * 1.4 * 0.8,
      cap = E.vCap(i),
      rate = E.vRate(i);
    const sup = cap / (cap / rate + (2 * Math.max(D, V.len)) / v + 3);
    if (sup > best) best = sup;
  });
  return best * P.activity;
}
const mult = () => (E.incomeMult ? E.incomeMult() : 1);
function incomeRate() {
  const supply = manualSupply() + E.helpRate();
  return (Math.min(supply, E.facRate()) / SNOWMAN_VOLUME) * E.mval() * mult();
}

/* ---------- o que dá para comprar ---------- */
function candidates() {
  const c = [];
  const add = (k, cost, apply, util = false) => cost != null && isFinite(cost) && c.push({ k, cost, apply, util });
  if (TOOLS[state.tool + 1]) add('Ferramenta: ' + TOOLS[state.tool + 1].n, TOOLS[state.tool + 1].c, () => state.tool++);
  if (SLEDS[state.sled + 1]) add('Trenó: ' + SLEDS[state.sled + 1].n, SLEDS[state.sled + 1].c, () => state.sled++);
  if (state.boots < U.boots.max) add('Botas ' + (state.boots + 1), E.bootCost(), () => state.boots++);
  VEHICLES.forEach((V, i) => !state.own[i] && add('Veículo: ' + V.n, V.c, () => (state.own[i] = true)));
  // melhorias dos veículos que já tem
  VEHICLES.forEach((V, i) => state.own[i] && VU.forEach((u, k) => E.vLevel(i, k) < u.max && add(`${u.n} ${V.n} ${E.vLevel(i, k) + 1}`, E.vUpCost(i, k), () => state.vup[i * 3 + k]++)));
  FLEET.forEach((F, i) => add('Frota: ' + F.n + ' #' + (state.help[i] + 1), E.helpCost(i), () => state.help[i]++));
  if (DECORATIONS[state.deco + 1]) add('Decoração: ' + DECORATIONS[state.deco + 1].n, DECORATIONS[state.deco + 1].c, () => state.deco++);
  if (state.motor < U.motor.max) add('Motor ' + (state.motor + 1), E.motorCost(), () => state.motor++);
  if (state.lines < U.lines.max) add('Linha ' + (state.lines + 2), E.lineCost(), () => state.lines++);
  if (!state.auto) add('Vendedor automático', U.auto, () => (state.auto = true), true);
  if (state.postos.length < U.posto.max) add('Posto #' + (state.postos.length + 1), E.postoCost(), () => state.postos.push({ x: 0, z: 0 }), state.postos.length > 0);
  if (!state.det) add('Detector de baús', U.det, () => (state.det = true), true);
  if (!state.tele) add('Teletransporte', U.tele, () => (state.tele = true));
  return c;
}
function gainOf(...items) {
  const snap = JSON.stringify(state);
  const before = incomeRate();
  items.forEach((it) => it.apply());
  const after = incomeRate();
  replaceState(JSON.parse(snap));
  return after - before;
}
// Quando fornecimento e fábrica travam juntos, nenhum item sozinho aumenta a renda.
// Um jogador compraria os dois: o robô avalia também o par (melhor de cada lado).
const supplyNow = () => manualSupply() + E.helpRate();
function sideGain(it) {
  const snap = JSON.stringify(state);
  const s0 = supplyNow(), f0 = E.facRate();
  it.apply();
  const ds = supplyNow() - s0, df = E.facRate() - f0;
  replaceState(JSON.parse(snap));
  return { ds: ds / s0, df: df / f0 };
}
// Pacote balanceado: compra um item de um lado (fábrica ou fornecimento) e completa com os
// itens de melhor custo-benefício do outro lado até os dois se igualarem (máx. 25 compras).
function bundles(list) {
  const out = [];
  const sides = list.filter((it) => !it.util).map((it) => ({ it, ...sideGain(it) }));
  const seeds = [
    ...sides.filter((x) => x.df > 1e-9).sort((a, b) => b.df / b.it.cost - a.df / a.it.cost).slice(0, 2),
    ...sides.filter((x) => x.ds > 1e-9).sort((a, b) => b.ds / b.it.cost - a.ds / a.it.cost).slice(0, 2),
  ];
  for (const seed of seeds) {
    const snap = JSON.stringify(state);
    const items = [], keys = [];
    let cost = 0;
    const take = (it) => { items.push(it); cost += it.cost; keys.push(it.k); it.apply(); };
    take(seed.it);
    const wantSupply = seed.df > 1e-9; // semente na fábrica -> completa com fornecimento
    for (let n = 0; n < 25; n++) {
      const sup = supplyNow(), fac = E.facRate();
      if (wantSupply ? sup >= fac : fac >= sup) break;
      let best = null;
      for (const it of candidates()) {
        if (it.util) continue;
        const g = sideGain(it), d = wantSupply ? g.ds : g.df;
        if (d > 1e-9 && (!best || d / it.cost > best.r)) best = { it, r: d / it.cost };
      }
      if (!best) break;
      take(best.it);
    }
    replaceState(JSON.parse(snap));
    // reaplica na ordem usando os mesmos rótulos (as funções apply fecham sobre o estado atual)
    out.push({ k: keys.join(' + '), cost, keys, items: null });
  }
  return out;
}
// Reconstrói os itens de um pacote no estado atual, um por vez (os preços sobem a cada compra).
function* bundleSteps(keys) {
  for (const k of keys) {
    const it = candidates().find((c) => c.k === k);
    if (!it) return;
    yield it;
  }
}
function bundleGain(keys) {
  const snap = JSON.stringify(state);
  const before = incomeRate();
  for (const it of bundleSteps(keys)) it.apply();
  const after = incomeRate();
  replaceState(JSON.parse(snap));
  return after - before;
}

/* ---------- simulação ---------- */
// CRYSTALS=10 simula a 2ª temporada: começa com os cristais e com o ganho total que os gerou
const START_CRYSTALS = +(process.env.CRYSTALS || 0);
replaceState({ crystals: START_CRYSTALS, totalEarned: START_CRYSTALS ? E.totalForCrystals(START_CRYSTALS) : 0 });
// 1ª temporada: quando o novo inverno libera; nas seguintes: quando ele já dobra os cristais
const prestigeTarget = Math.max(1, START_CRYSTALS);
const DT = 0.5;
const log = [];
let t = 0, hop = 0;
const prestigeAt = [];
while (t < MINUTES * 60) {
  // escolhe o próximo alvo
  const inc = Math.max(incomeRate(), 1e-9);
  let best = null, bestScore = Infinity;
  const cands = candidates();
  for (const it of [...cands, ...bundles(cands)]) {
    if (it.util) {
      // utilidades sem efeito no modelo: compra quando custa até 40 s de renda
      if (it.cost <= inc * 40 && state.money >= it.cost) { best = it; bestScore = -1; break; }
      continue;
    }
    // pacote: vale pelo ganho do conjunto, mas o robô compra só o primeiro item e reavalia
    const g = it.keys ? bundleGain(it.keys) : gainOf(it);
    if (g <= 1e-12) continue;
    const first = it.keys ? cands.find((c) => c.k === it.keys[0]) : it;
    if (!first) continue;
    const score = Math.max(0, first.cost - state.money) / inc + it.cost / g;
    if (score < bestScore) { bestScore = score; best = first; }
  }
  // impaciência: se o melhor alvo exige esperar mais de 40 s, compra antes o que sai em até 40 s
  // e se paga em até 10 min (é o que um jogador de verdade faz enquanto espera)
  if (best && (best.cost - state.money) / inc > 40) {
    let quick = null, qs = Infinity;
    for (const it of cands) {
      if (it.util || it.cost > state.money + inc * 40) continue;
      const g = gainOf(it);
      if (g <= 1e-12 || it.cost / g > 600) continue;
      const sc = Math.max(0, it.cost - state.money) / inc + it.cost / g;
      if (sc < qs) { qs = sc; quick = it; }
    }
    if (quick) best = quick;
  }
  // avança o tempo até poder comprar
  while (best && state.money < best.cost && t < MINUTES * 60) {
    const supply = manualSupply() + E.helpRate();
    hop += supply * DT;
    const use = Math.min(hop, E.facRate() * DT);
    hop -= use;
    const v = (use / SNOWMAN_VOLUME) * E.mval() * mult();
    state.money += v;
    state.earned += v;
    state.totalEarned += v;
    t += DT;
    if (!prestigeAt.length && E.prestigeGain() >= prestigeTarget) prestigeAt.push(t);
  }
  if (!best || t >= MINUTES * 60) break;
  state.money -= best.cost;
  best.apply();
  log.push({ t, k: best.k, inc: incomeRate() });
}

/* ---------- relatório ---------- */
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const fmt = (n) => (n < 1000 ? n.toFixed(n < 10 ? 2 : 0) : n.toExponential(2));
if (process.argv.includes('--summary')) {
  const fam = (k) => k.replace(/ #[0-9]+$/, '').replace(/^(Motor|Linha|Botas) [0-9]+$/, '$1');
  const seen = new Set(); let pn = 0, maxN = 0, nN = 0, pa = 0, maxA = 0, nA = 0;
  for (const e of log) {
    if (e.t > 900) break;
    nA++; maxA = Math.max(maxA, e.t - pa); pa = e.t;
    const f = fam(e.k); if (!seen.has(f)) { seen.add(f); nN++; maxN = Math.max(maxN, e.t - pn); pn = e.t; }
  }
  const inc = (m) => { const e = [...log].reverse().find((x) => x.t <= m * 60); return e ? fmt(e.inc) : '0'; };
  console.log(`${profileName.padEnd(6)} 15min: ${String(nA).padStart(4)} compras (maior pausa ${mmss(maxA)}), ${String(nN).padStart(3)} novidades (maior pausa ${mmss(maxN)}) · renda 5/15/30/45 min: ${inc(5)} / ${inc(15)} / ${inc(30)} / ${inc(45)} · prestígio: ${prestigeAt.length ? mmss(prestigeAt[0]) : '—'}`);
  process.exit(0);
}
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ profile: profileName, log, earned: state.earned, prestigeAt: prestigeAt[0] ?? null }));
  process.exit(0);
}
console.log(`perfil: ${profileName} (atividade ${P.activity}) · ${MINUTES} min`);
let prev = 0;
const gaps15 = [];
for (const e of log) {
  const gap = e.t - prev;
  if (e.t <= 15 * 60) gaps15.push(gap);
  console.log(`${mmss(e.t).padStart(6)}  +${mmss(gap).padStart(5)}  ${e.k.padEnd(36)} renda ${fmt(e.inc)}/s`);
  prev = e.t;
}
const family = (k) => k.replace(/ #d+$/, '').replace(/^(Motor|Linha|Botas) d+$/, '$1').replace(/^Posto$/, 'Posto');
const seen = new Set(), news = [];
for (const e of log) { const fam = family(e.k); if (!seen.has(fam)) { seen.add(fam); news.push(e); } }
let pn = 0; const newsGaps = news.filter((e) => e.t <= 900).map((e) => { const g = e.t - pn; pn = e.t; return g; });
console.log(`
novidades (itens/níveis novos) nos primeiros 15 min: ${newsGaps.length} · maior intervalo entre novidades: ${mmss(Math.max(...newsGaps))}`);
const in15 = log.filter((e) => e.t <= 900).length;
const maxGap = Math.max(...gaps15);
console.log(`\ncompras nos primeiros 15 min: ${in15} · maior intervalo: ${mmss(maxGap)} · intervalo médio: ${mmss(900 / Math.max(1, in15))}`);
console.log(`ganho total: ${fmt(state.earned)}`);
if (E.prestigeGain) console.log(`primeiro prestígio disponível: ${prestigeAt.length ? mmss(prestigeAt[0]) : 'não alcançado'}`);
