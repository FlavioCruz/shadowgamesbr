/** Fórmulas de Lasca a Lasca: quanto se arranca, quanto cabe, quanto a fábrica faz e quanto custa. */
import { TOOLS, STRENGTH, BAGS, REINFORCE, VEHICLES, FACTORY, PALITOS, PALITO_EXTRA, PALITOS_PER_KG, OFFLINE } from './config.js';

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
/** Quanto vale 1 kg de madeira já virada palito, e vendida crua. */
export const valuePerKg = state => PALITOS_PER_KG * palitoPrice(state.palito);
export const rawValuePerKg = () => PALITOS_PER_KG * palitoPrice(0) * FACTORY.rawSale;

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
  const value = state.stock * rawValuePerKg();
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

/** Ganhos com o jogo fechado: a fábrica continua processando o estoque (até OFFLINE.hours). */
export function offlineProgress(state, seconds) {
  const capped = Math.min(seconds, OFFLINE.hours * 3600),
    before = state.money + state.readyValue,
    kg = runFactory(state, capped);
  return { seconds: capped, kg, value: state.money + state.readyValue - before };
}
