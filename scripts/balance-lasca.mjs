// Simulador de balanceamento do Lasca a Lasca: um jogador ativo que compra sempre o item que se paga mais
// rápido. Usa os números e fórmulas do próprio jogo (config.js, economy.js e as conquistas e metas de
// game/progress.js); o que é modelo é só o jeito de jogar: arrancar até encher a carga, ir até o funil e
// voltar (ou, de veículo, arrancar árvores inteiras), com os ajudantes indo e voltando CREW.distance m.
// O que passa da capacidade da fábrica é vendido como madeira crua.
// Uso: node scripts/balance-lasca.mjs [minutos] [--json]
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { TOOLS, BAGS, VEHICLES, PLAYER, FACTORY, GOLDEN, HELPERS } from '../src/games/lasca-a-lasca/config.js';
import * as E from '../src/games/lasca-a-lasca/economy.js';
import { freshState } from '../src/games/lasca-a-lasca/state.js';
import { shopItems, buy, BUY_TABS } from '../src/games/lasca-a-lasca/game/shopItems.js';
import { checkAchievements, checkGoal } from '../src/games/lasca-a-lasca/game/progress.js';

const WALK_DISTANCE = 45; // m da árvore até o funil (a clareira tem 22 m; as árvores perto acabam)
const DRIVE_DISTANCE = 120; // de veículo vai buscar mais longe
const UNLOAD = 2; // s parado no funil
const AVERAGE_TREE = 690; // kg (média da floresta)
const ACTIVITY = 0.85; // fração do tempo jogando de verdade

/** kg/s que o jogador leva ao funil, a pé ou com o melhor veículo. */
export function playerSupply(state) {
  const bag = E.bagCapacity(state),
    rate = E.ripRate(state),
    onFoot = bag / (bag / rate + (2 * WALK_DISTANCE) / PLAYER.run + UNLOAD);
  const byVehicle = VEHICLES.filter(v => state.vehicles[v.id]).map(v => {
    const capacity = E.vehicleCapacity(state, v),
      treesPerTrip = Math.max(1, capacity / AVERAGE_TREE),
      pullTime = (treesPerTrip / Math.min(v.many, treesPerTrip)) * E.vehiclePullTime(state, v);
    return (treesPerTrip * AVERAGE_TREE) / (pullTime + (2 * DRIVE_DISTANCE) / v.speed + UNLOAD);
  });
  return Math.max(onFoot, ...byVehicle) * ACTIVITY;
}
/** kg/s que chegam ao funil: o jogador e os ajudantes. */
export const supply = state => playerSupply(state) + E.crewSupply(state);

/** R$/s com esse fornecimento: a fábrica faz palitos; o excesso é vendido cru. */
export function incomeRate(state) {
  const kg = supply(state),
    factory = E.factoryRate(state);
  return Math.min(kg, factory) * E.valuePerKg(state) + Math.max(0, kg - factory) * E.rawValuePerKg(state);
}

/** Tudo o que dá para comprar: [{ key, cost }]. */
const candidates = state =>
  BUY_TABS.flatMap(tab => shopItems(tab, state).filter(item => item.status === 'buy').map(item => ({ key: item.key, cost: item.cost, title: item.title })));

/** Joga `minutes` minutos e devolve a lista de compras com o minuto de cada uma. */
export function simulate(minutes = 180) {
  const state = freshState(),
    log = [],
    step = 1;
  state.auto = false;
  for (let t = 0; t < minutes * 60; t += step) {
    // o que aconteceu neste segundo (para as conquistas e metas)
    const { stats } = state.meta, // (a avaliação das compras troca o objeto)
      mine = playerSupply(state) * step,
      crew = E.crewSupply(state) * step;
    stats.ripped += mine;
    stats.deposited += mine;
    stats.helperKg += crew;
    stats.trees += (mine + crew) / AVERAGE_TREE;
    stats.golden += ((mine + crew) / AVERAGE_TREE) * GOLDEN.chance;
    stats.palitos += Math.min(mine + crew, E.factoryRate(state) * step) * 1e4;
    const income = incomeRate(state);
    E.earn(state, income * step);
    if (t % 5 === 0) {
      checkAchievements(state);
      checkGoal(state, income);
    }
    // (sem a venda à mão no modelo, o vendedor automático não aumenta a renda: compra quando sobra)
    if (!state.auto && state.money >= FACTORY.autoSeller * 2) buy(state, 'auto');
    // compra o que se paga mais rápido (espera + tempo para se pagar), se já der
    let best = null;
    for (const option of candidates(state)) {
      const snapshot = JSON.stringify(state),
        before = incomeRate(state);
      state.money = Infinity;
      buy(state, option.key);
      const gain = incomeRate(state) - before;
      Object.assign(state, JSON.parse(snapshot));
      const score = gain > 0 ? option.cost / gain + Math.max(0, option.cost - state.money) / Math.max(1e-9, before) : Infinity;
      if (!best || score < best.score) best = { ...option, score };
    }
    if (best && best.score < Infinity && best.cost <= state.money && buy(state, best.key).ok) log.push({ minute: t / 60, key: best.key, title: best.title, income: incomeRate(state) });
  }
  return { log, state, income: incomeRate(state) };
}

/** Minuto em que algo foi comprado pela primeira vez (Infinity se não foi). */
export const minuteOf = (log, key) => log.find(entry => entry.key === key)?.minute ?? Infinity;

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain) {
  const minutes = +process.argv[2] || 180,
    result = simulate(minutes);
  if (process.argv.includes('--json')) console.log(JSON.stringify(result.log));
  else {
    const milestones = [
      ...TOOLS.map((t, i) => [`tool:${i}`, t.n]),
      ...BAGS.map((b, i) => [`bag:${i}`, b.n]),
      ...VEHICLES.map(v => [`vehicle:${v.id}`, v.n]),
      ...HELPERS.map(h => [`helper:${h.id}`, `ajudante: ${h.n}`]),
      ['auto', 'Vendedor automático']
    ];
    for (const [key, name] of milestones) {
      const minute = minuteOf(result.log, key);
      if (isFinite(minute)) console.log(`${String(Math.floor(minute)).padStart(4)}:${String(Math.round((minute % 1) * 60)).padStart(2, '0')}  ${name}`);
    }
    console.log(`compras: ${result.log.length} · renda final: R$ ${result.income.toFixed(0)}/s · fábrica ${(E.factoryRate(result.state)).toFixed(2)} kg/s · palito ${E.palitoName(result.state.palito)}`);
    console.log(`ajudantes ${E.helperCount(result.state)} (${E.crewSupply(result.state).toFixed(1)} kg/s, o jogador ${playerSupply(result.state).toFixed(1)} kg/s) · conquistas ${result.state.meta.achievements.length} · metas cumpridas ${result.state.meta.goal.i} · sementes se reflorestar agora: ${E.seedsFor(result.state.earned)}`);
  }
}
