/** Fórmulas de produção, preços e venda. Os números ficam em config/catalog.js. */
import { state } from './state.js';
import { VEHICLES, FLEET, DECORATIONS, SLEDS, UPGRADES as U, PRESTIGE } from '../config/catalog.js';

export const facRate = () => U.factoryBase * Math.pow(U.motor.mult, state.motor) * Math.pow(U.lines.mult, state.lines);
export const mval = () => DECORATIONS[state.deco].v;
export const helpRate = () => FLEET.reduce((a, h, i) => a + h.k * state.help[i], 0);
export const motorCost = () => Math.round(U.motor.c0 * Math.pow(U.motor.g, state.motor));
export const lineCost = () => Math.round(U.lines.c0 * Math.pow(U.lines.g, state.lines));
export const helpCost = i => Math.round(FLEET[i].c * Math.pow(U.fleetGrowth, state.help[i]));
export const bootCost = () => Math.round(U.boots.c0 * Math.pow(U.boots.g, state.boots));
export const postoCost = () => Math.round(U.posto.c0 * Math.pow(U.posto.g, state.postos.length));
export const loadCap = () => (state.inV ? VEHICLES[state.cur].cap : SLEDS[state.sled].v);
export const loadNow = () => (state.inV ? state.vc[state.cur] : state.bag);
/** Multiplicador de renda dos Cristais de Gelo (prestígio). */
export const incomeMult = () => 1 + (state.crystals || 0) * PRESTIGE.bonus;
/** Quantos cristais um novo inverno daria agora. */
export const prestigeGain = (earned = state.earned) =>
  earned < PRESTIGE.min ? 0 : Math.floor(PRESTIGE.k * Math.sqrt(earned / PRESTIGE.min));
/** Desconta o preço se houver dinheiro. */
export const pay = c => {
  if (state.money < c) return false;
  state.money -= c;
  return true;
};
/** Renda média por segundo, para a interface e para o valor dos baús. */
export const earnings = { acc: 0, rate: 0, t: 0 };
export function addIncome(v) {
  state.money += v;
  earnings.acc += v;
  state.earned += v;
  state.totalEarned = (state.totalEarned || 0) + v;
}
/** Vende os bonecos prontos. Devolve quantos e por quanto (ou null se não havia). */
export function sellStock() {
  if (state.men < 1) return null;
  const sold = { count: state.men, value: state.stock };
  addIncome(state.stock);
  state.men = 0;
  state.stock = 0;
  return sold;
}
export function trackEarnings(dt) {
  if ((earnings.t += dt) >= 1) {
    earnings.rate = earnings.rate + (earnings.acc / earnings.t - earnings.rate) * 0.35;
    earnings.acc = 0;
    earnings.t = 0;
  }
}
/**
 * Produção sem ninguém olhando (frota → funil → fábrica) durante `seconds`.
 * É a mesma conta de runFactory em simulation.js, feita de uma vez: com taxas constantes,
 * o funil recebe helpRate·t e a fábrica processa no máximo facRate·t.
 * Devolve o que aconteceu, sem alterar o estado.
 */
export function idleProduction(seconds, snowLeft = Infinity) {
  const mined = Math.min(helpRate() * seconds, Math.max(0, snowLeft));
  const processed = Math.min(state.hop + mined, facRate() * seconds);
  return { mined, processed, hopLeft: state.hop + mined - processed };
}
