/** Fórmulas de produção, preços e venda. */
import { state } from './state.js';
import { VEHICLES, FLEET, DECORATIONS, SLEDS } from '../config/catalog.js';

export const facRate = () => 0.04 * Math.pow(1.35, state.motor) * Math.pow(4, state.lines);
export const mval = () => DECORATIONS[state.deco].v;
export const helpRate = () => FLEET.reduce((a, h, i) => a + h.k * state.help[i], 0);
export const motorCost = () => Math.round(25 * Math.pow(1.9, state.motor));
export const lineCost = () => Math.round(400 * Math.pow(6, state.lines));
export const helpCost = i => Math.round(FLEET[i].c * Math.pow(1.15, state.help[i]));
export const bootCost = () => Math.round(60 * Math.pow(3, state.boots));
export const postoCost = () => Math.round(300 * Math.pow(2.5, state.postos.length));
export const loadCap = () => (state.inV ? VEHICLES[state.cur].cap : SLEDS[state.sled].v);
export const loadNow = () => (state.inV ? state.vc[state.cur] : state.bag);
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
