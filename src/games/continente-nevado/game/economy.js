/** Fórmulas de produção, preços e venda. Os números ficam em config/catalog.js. */
import { state } from './state.js';
import { VEHICLES, FLEET, DECORATIONS, SLEDS, UPGRADES as U, PRESTIGE, VEHICLE_UPGRADES as VU } from '../config/catalog.js';

export const facRate = () => U.factoryBase * Math.pow(U.motor.mult, state.motor) * Math.pow(U.lines.mult, state.lines);
export const mval = () => DECORATIONS[state.deco].v;
export const helpRate = () => FLEET.reduce((a, h, i) => a + h.k * state.help[i], 0);
export const motorCost = () => Math.round(U.motor.c0 * Math.pow(U.motor.g, state.motor));
export const lineCost = () => Math.round(U.lines.c0 * Math.pow(U.lines.g, state.lines));
export const helpCost = i => Math.round(FLEET[i].c * Math.pow(U.fleetGrowth, state.help[i]));
export const bootCost = () => Math.round(U.boots.c0 * Math.pow(U.boots.g, state.boots));
export const postoCost = () => Math.round(U.posto.c0 * Math.pow(U.posto.g, state.postos.length));
/* ---------- veículos com melhorias ---------- */
/** Nível da trilha `k` (0 motor, 1 caçamba, 2 ferramenta) do veículo `i`. */
export const vLevel = (i, k) => state.vup[i * 3 + k] || 0;
const vMult = (i, k) => Math.pow(VU[k].mult, vLevel(i, k));
export const vSpeed = i => VEHICLES[i].sp * vMult(i, 0);
export const vCap = i => VEHICLES[i].cap * vMult(i, 1);
export const vRate = i => VEHICLES[i].rate * vMult(i, 2);
/** Preço do próximo nível da trilha `k` do veículo `i` (Infinity no máximo). */
export const vUpCost = (i, k) =>
  vLevel(i, k) >= VU[k].max ? Infinity : Math.round(VEHICLES[i].c * VU[k].c0 * Math.pow(VU[k].g, vLevel(i, k)));
export const loadCap = () => (state.inV ? vCap(state.cur) : SLEDS[state.sled].v);
export const loadNow = () => (state.inV ? state.vc[state.cur] : state.bag);
/** Multiplicador de renda dos Cristais de Gelo (prestígio). */
export const incomeMult = () => 1 + (state.crystals || 0) * PRESTIGE.bonus;
/**
 * Cristais de Gelo vêm de TUDO o que já foi ganho, em todos os invernos (totalEarned):
 * possíveis = ⌊k · √(total / min)⌋ — 10 com R$ 4M, 20 com R$ 16M, 30 com R$ 36M…
 * Um novo inverno dá só os que ainda faltam; cada cristal seguinte exige mais ganho total.
 */
export const crystalsFor = (total = state.totalEarned || 0) =>
  total < PRESTIGE.min ? 0 : Math.floor(PRESTIGE.k * Math.sqrt(total / PRESTIGE.min));
/** Quantos cristais um novo inverno daria agora (nunca negativo: cristais nunca são tirados). */
export const prestigeGain = (total = state.totalEarned || 0, owned = state.crystals || 0) =>
  Math.max(0, crystalsFor(total) - owned);
/** Ganho total necessário para ter `n` cristais possíveis. */
export const totalForCrystals = n => (n <= PRESTIGE.k ? PRESTIGE.min : PRESTIGE.min * Math.pow(n / PRESTIGE.k, 2));
/** Ganho total em que o próximo inverno passa a dar pelo menos 1 cristal (ou mais 1, se já dá). */
export const nextCrystalAt = () => totalForCrystals(Math.max(crystalsFor(), state.crystals || 0) + 1);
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
