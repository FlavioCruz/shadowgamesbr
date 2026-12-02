/** Fórmulas de Lasca a Lasca: quanto se arranca, quanto cabe, quanto a fábrica faz e quanto custa. */
import { TOOLS, STRENGTH, BAGS, REINFORCE, VEHICLES, FACTORY, PALITOS, PALITO_EXTRA, PALITOS_PER_KG, OFFLINE, HELPERS, HELPER_MAX, HELPER_GROWTH, TRAINING, HELPER_SHARE, CREW, REFOREST, ACHIEVEMENT_BONUS, GOLDEN } from './config.js';

const growth = ({ c0, g }, level) => Math.round(c0 * Math.pow(g, level));

/* ---------- a pé ---------- */
export const ripRate = state => TOOLS[state.tool].rate * Math.pow(STRENGTH.mult, state.strength);
export const bagCapacity = state => BAGS[state.bag].cap * Math.pow(REINFORCE.mult, state.reinforce);
export const strengthCost = state => growth(STRENGTH, state.strength);
export const reinforceCost = state => growth(REINFORCE, state.reinforce);

/* ---------- fábrica ---------- */
export const factoryRate = state => FACTORY.base * Math.pow(FACTORY.machine.mult, state.machine) * Math.pow(FACTORY.lines.mult, state.lines);
export const machineCost = state => growth(FACTORY.machine, state.machine);
export const lineCost = state => growth(FACTORY.lines, state.lines);

const LAST = PALITOS.length - 1;
/** Preço de um palito do tipo `level` (depois do último tipo, ✦1, ✦2…). */
export const palitoPrice = level => (level <= LAST ? PALITOS[level].price : PALITOS[LAST].price * Math.pow(PALITO_EXTRA.mult, level - LAST));
export const palitoCost = level => (level <= LAST ? PALITOS[level].c : PALITOS[LAST].c * Math.pow(PALITO_EXTRA.g, level - LAST));
export const palitoName = level => (level <= LAST ? PALITOS[level].n : `${PALITOS[LAST].n} ✦${level - LAST}`);
/** Quanto a renda é multiplicada para sempre: as Sementes douradas e as conquistas. */
export const incomeMultiplier = state => (1 + REFOREST.perSeed * state.meta.seeds) * (1 + ACHIEVEMENT_BONUS * state.meta.achievements.length);
/** Quanto vale 1 kg de madeira já virada palito, e vendida crua. */
export const valuePerKg = state => PALITOS_PER_KG * palitoPrice(state.palito) * incomeMultiplier(state);
export const rawValuePerKg = state => PALITOS_PER_KG * palitoPrice(0) * FACTORY.rawSale * incomeMultiplier(state);
/** O máximo que a fábrica rende por segundo (se não faltar madeira). */
export const factoryIncome = state => factoryRate(state) * valuePerKg(state);

/* ---------- ajudantes ---------- */
export const helperById = id => HELPERS.find(h => h.id === id);
export const helpersOf = (state, id) => state.helpers[id] || 0;
export const helperCount = state => HELPERS.reduce((sum, h) => sum + helpersOf(state, h.id), 0);
/** Preço do próximo ajudante do tipo (cada um a mais custa HELPER_GROWTH vezes o anterior); Infinity no máximo. */
export const helperCost = (state, helper) => (helpersOf(state, helper.id) >= HELPER_MAX ? Infinity : Math.round(helper.c * Math.pow(HELPER_GROWTH, helpersOf(state, helper.id))));
export const trainingCost = state => growth(TRAINING, state.training);
/** O Treino deixa os ajudantes mais rápidos para cortar e para andar; a Força e o Reforço valem para eles pela metade. */
export const trainingMult = state => Math.pow(TRAINING.mult, state.training);
export const helperRate = (state, helper) => helper.rate * trainingMult(state) * Math.pow(STRENGTH.mult, state.strength * HELPER_SHARE.strength);
export const helperBag = (state, helper) => helper.bag * Math.pow(REINFORCE.mult, state.reinforce * HELPER_SHARE.reinforce);
export const helperSpeed = (state, helper) => helper.speed * trainingMult(state);
/** kg/s que um ajudante entrega no funil, indo e voltando CREW.distance m (a conta do jogo fechado). */
export function helperSupply(state, helper) {
  const bag = helperBag(state, helper);
  return bag / (bag / helperRate(state, helper) + (2 * CREW.distance) / helperSpeed(state, helper) + CREW.unload);
}
export const crewSupply = state => HELPERS.reduce((sum, h) => sum + helpersOf(state, h.id) * helperSupply(state, h), 0);

/* ---------- reflorestamento e árvores douradas ---------- */
/** Sementes douradas que o reflorestamento daria agora (raiz cúbica do que se ganhou nesta rodada). */
export const seedsFor = earned => Math.floor(Math.cbrt(Math.max(0, earned) / REFOREST.unit));
/** Quanto precisa ter ganho na rodada para a próxima semente. */
export const nextSeedAt = earned => REFOREST.unit * Math.pow(seedsFor(earned) + 1, 3);
/** O prêmio de uma árvore dourada: GOLDEN.seconds da fábrica rendendo no máximo (pelo menos GOLDEN.min). */
export const goldenPrize = state => Math.max(GOLDEN.min * incomeMultiplier(state), factoryIncome(state) * GOLDEN.seconds);

/* ---------- veículos: a Força acelera a garra e o Reforço aumenta a caçamba (como a pé) ---------- */
export const vehicleById = id => VEHICLES.find(v => v.id === id);
export const vehicleCapacity = (state, vehicle) => vehicle.cap * Math.pow(REINFORCE.mult, state.reinforce);
export const vehiclePullTime = (state, vehicle) => vehicle.pull / Math.pow(STRENGTH.mult, state.strength);

/**
 * Um passo da fábrica: transforma madeira do estoque em palitos. Com o vendedor automático o dinheiro
 * entra na hora; sem ele, os palitos ficam prontos esperando a venda. Devolve os kg processados.
 */
export function runFactory(state, seconds) {
  const kg = Math.min(state.stock, factoryRate(state) * seconds);
  state.stock -= kg;
  state.meta.stats.palitos += kg * PALITOS_PER_KG;
  const value = kg * valuePerKg(state);
  if (state.auto) earn(state, value);
  else {
    state.readyPalitos += kg * PALITOS_PER_KG;
    state.readyValue += value;
  }
  return kg;
}

export function earn(state, value) {
  state.money += value;
  state.earned += value;
  state.meta.stats.earned += value;
}

/** Vende os palitos prontos (sem vendedor automático). */
export function sellPalitos(state) {
  const value = state.readyValue;
  earn(state, value);
  state.readyPalitos = state.readyValue = 0;
  return value;
}

/** Vende todo o estoque de madeira crua, pela metade do preço do palito simples. */
export function sellRawWood(state) {
  const value = state.stock * rawValuePerKg(state);
  earn(state, value);
  state.stock = 0;
  return value;
}

/** Paga se der; devolve se pagou. */
export function pay(state, cost) {
  if (!(cost <= state.money)) return false;
  state.money -= cost;
  return true;
}

/**
 * Ganhos com o jogo fechado (até OFFLINE.hours): os ajudantes continuam levando madeira ao funil e a
 * fábrica continua processando o estoque.
 */
export function offlineProgress(state, seconds) {
  const capped = Math.min(seconds, OFFLINE.hours * 3600),
    before = state.money + state.readyValue,
    brought = crewSupply(state) * capped;
  state.stock += brought;
  state.meta.stats.helperKg += brought;
  const kg = runFactory(state, capped);
  return { seconds: capped, kg, brought, value: state.money + state.readyValue - before };
}
