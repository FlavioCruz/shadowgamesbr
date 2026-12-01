/** Fórmulas de produção, preços e venda. Os números ficam em config/catalog.js. */
import { state } from './state.js';
import { TOOLS, VEHICLES, FLEET, WALKERS, HELPER_SPEED as HS, DECORATIONS, SLEDS, FOOT_UPGRADES as FU, UPGRADES as U, PRESTIGE, VEHICLE_UPGRADES as VU, VEHICLE_TOP_SPEED, PERKS, OFFLINE, VEH_INDEX } from '../config/catalog.js';
import { lvl } from '../world/level.js';
import { SNOWMAN_VOLUME } from '../config/constants.js';
import { isLevels, isMulti, isMapMode } from '../config/mode.js';
import { LEVEL_MULT, LEVELS, MULTI } from '../config/levels.js';

export const facRate = () => U.factoryBase * Math.pow(U.motor.mult, state.motor) * Math.pow(U.lines.mult, state.lines);
/* decorações: as 10 com nome e, depois delas, níveis ✦1, ✦2… sem fim */
const LAST_DECO = DECORATIONS.length - 1;
export const decoValue = d => (d <= LAST_DECO ? DECORATIONS[d].v : DECORATIONS[LAST_DECO].v * Math.pow(U.decoExtra.mult, d - LAST_DECO));
export const decoCost = d => (d <= LAST_DECO ? DECORATIONS[d].c : DECORATIONS[LAST_DECO].c * Math.pow(U.decoExtra.g, d - LAST_DECO));
export const decoName = d => (d <= LAST_DECO ? DECORATIONS[d].n : `${DECORATIONS[LAST_DECO].n} ✦${d - LAST_DECO}`);
export const mval = () => decoValue(state.deco);
/* ---------- ajudantes ---------- */
/** Nível da melhoria Velocidade do tipo i. */
export const hLevel = i => (state.hsp && state.hsp[i]) || 0;
/** Ritmo do tipo i: anda, cava e descarrega `pace` vezes mais rápido (melhoria Velocidade). */
export const hPace = i => Math.pow(HS.mult, Math.min(hLevel(i), HS.max));
export const hSpeed = i => FLEET[i].sp * hPace(i);
export const hDig = i => FLEET[i].dig * hPace(i);
/** Distância típica da fábrica até onde o tipo i cava (m): o meio do anel; nos níveis, o campo é perto. */
export function hDist(i) {
  const [a, b] = FLEET[i].ring,
    m = (a + b) / 2;
  return lvl.on ? Math.min(m, lvl.L * 0.5 + 10) : m;
}
/**
 * m³/s de UM ajudante do tipo i: uma viagem é cavar até encher a bolsa, ir e voltar da fábrica e
 * descarregar. (Estimativa: no jogo eles andam de verdade, então depende de onde há neve; serve para a
 * loja, para o ganho offline e para o simulador de balanceamento.) Estruturas: k × ritmo.
 */
export function hUnitRate(i) {
  const F = FLEET[i];
  if (i >= WALKERS) return F.k * hPace(i);
  return F.bag / ((F.bag / F.dig + (2 * hDist(i)) / F.sp + F.un) / hPace(i));
}
/** m³/s de um tipo de ajudante (todas as unidades). */
export const fleetRate = i => hUnitRate(i) * state.help[i];
export const helpRate = () => FLEET.reduce((a, h, i) => a + fleetRate(i), 0);
/** Só as estruturas da base: sugam o continente inteiro (os outros ajudantes cavam de verdade). */
export const baseRate = () => FLEET.reduce((a, h, i) => a + (i >= WALKERS ? fleetRate(i) : 0), 0);
/** Preço do próximo nível de Velocidade do tipo i (Infinity no máximo). */
export const helpSpeedCost = i => (hLevel(i) >= HS.max ? Infinity : Math.round(FLEET[i].c * HS.c0 * Math.pow(HS.g, hLevel(i))));
export const motorCost = () => Math.round(U.motor.c0 * Math.pow(U.motor.g, state.motor));
export const lineCost = () => Math.round(U.lines.c0 * Math.pow(U.lines.g, state.lines));
/** Preço do próximo ajudante do tipo i (Infinity quando já tem o máximo). */
export const helpCost = i => (state.help[i] >= FLEET[i].max ? Infinity : Math.round(FLEET[i].c * Math.pow(U.fleetGrowth, state.help[i])));
export const bootCost = () => Math.round(U.boots.c0 * Math.pow(U.boots.g, state.boots));
export const postoCost = () => Math.round(U.posto.c0 * Math.pow(U.posto.g, state.postos.length));
/* ---------- veículos com melhorias ---------- */
/** Nível da trilha `k` (0 motor, 1 caçamba, 2 ferramenta) do veículo `i`. */
export const vLevel = (i, k) => state.vup[i * 3 + k] || 0;
const vMult = (i, k) => Math.pow(VU[k].mult, vLevel(i, k));
/** Velocidade máxima do veículo i (m/s): o Motor não passa daqui. */
export const vTopSpeed = i => VEHICLES[i].sp * VEHICLE_TOP_SPEED;
export const vSpeed = i => Math.min(VEHICLES[i].sp * vMult(i, 0), vTopSpeed(i));
export const vCap = i => VEHICLES[i].cap * vMult(i, 1);
export const vRate = i => VEHICLES[i].rate * vMult(i, 2);
/** Preço do próximo nível da trilha `k` do veículo `i` (Infinity no máximo). */
export const vUpCost = (i, k) =>
  vLevel(i, k) >= VU[k].max ? Infinity : Math.round(VEHICLES[i].c * VU[k].c0 * Math.pow(VU[k].g, vLevel(i, k)));
/* ---------- a pé: ferramenta e trenó com as melhorias Força e Reforço ---------- */
export const fLevel = k => (state.fup && state.fup[k]) || 0;
export const toolRate = () => TOOLS[state.tool].rate * Math.pow(FU[0].mult, fLevel(0));
export const sledCap = () => SLEDS[state.sled].v * Math.pow(FU[1].mult, fLevel(1));
export const fUpCost = k => Math.round(FU[k].c0 * Math.pow(FU[k].g, fLevel(k)));
export const loadCap = () => (state.inV ? vCap(state.cur) : sledCap());
export const loadNow = () => (state.inV ? state.vc[state.cur] : state.bag);
/** Multiplicador de renda: Cristais de Gelo no Infinito; no modo Níveis, ×LEVEL_MULT por nível concluído. */
export const incomeMult = () =>
  isMulti() ? MULTI.mult : isLevels() ? Math.pow(LEVEL_MULT, Math.max(0, (state.lv || 1) - 1)) : 1 + (state.crystals || 0) * PRESTIGE.bonus;
/**
 * Cristais de Gelo vêm de TUDO o que já foi ganho, em todos os invernos (totalEarned):
 * possíveis = ⌊k · (total / min)^exp⌋ — com exp = 0,2: 10 com R$ 4M, 20 com R$ 128M, 30 com R$ 972M…
 * Um novo inverno dá só os que ainda faltam; cada cristal seguinte exige mais ganho total.
 */
export const crystalsFor = (total = state.totalEarned || 0) =>
  total < PRESTIGE.min ? 0 : Math.floor(PRESTIGE.k * Math.pow(total / PRESTIGE.min, PRESTIGE.exp) + 1e-9);
/** Quantos cristais um novo inverno daria agora (nunca negativo: cristais nunca são tirados). */
export const prestigeGain = (total = state.totalEarned || 0, owned = state.crystals || 0) =>
  Math.max(0, crystalsFor(total) - owned);
/** Ganho total necessário para ter `n` cristais possíveis. */
export const totalForCrystals = n => (n <= PRESTIGE.k ? PRESTIGE.min : PRESTIGE.min * Math.pow(n / PRESTIGE.k, 1 / PRESTIGE.exp));
/** Ganho total em que o próximo inverno passa a dar pelo menos 1 cristal (ou mais 1, se já dá). */
export const nextCrystalAt = () => totalForCrystals(Math.max(crystalsFor(), state.crystals || 0) + 1);
/* ---------- lembranças do inverno ---------- */
export const hasPerk = id => {
  const p = PERKS.find(x => x.id === id);
  return !!p && (state.crystals || 0) >= p.at;
};
/** Horas de ganho offline (8 h, 12 h ou 24 h com as lembranças). */
export const offlineHours = () => (hasPerk('offline24') ? 24 : hasPerk('offline12') ? 12 : OFFLINE.hours);
/** Aplica as lembranças no começo de um inverno (ou num save que acabou de ganhá-las). */
export function applyPerks() {
  if (isMapMode()) return; // nos modos de mapa tudo começa com as mãos
  if (hasPerk('auto')) state.auto = true;
  if (hasPerk('kit')) {
    state.tool = Math.max(state.tool, 2);
    state.sled = Math.max(state.sled, 2);
  }
  if (hasPerk('det')) state.det = true;
  if (hasPerk('tele')) state.tele = true;
  if (hasPerk('moto')) state.own[VEH_INDEX.moto] = true;
}
/**
 * Modo Níveis: o item i do tipo kind ('tool', 'sled', 'veh', 'fleet') já foi liberado no nível atual?
 * (No Infinito tudo está liberado.)
 */
export const unlocked = (kind, i) =>
  isMulti() ? i <= MULTI.unlock[kind] : !isLevels() || i <= LEVELS[Math.min(state.lv || 1, LEVELS.length) - 1].unlock[kind];
/** Em que nível o item é liberado. */
export const unlockLevel = (kind, i) => LEVELS.findIndex(L => i <= L.unlock[kind]) + 1;
/** Multijogador: compra pessoal já paga pelo anfitrião (free = não desconta de novo). */
export const payMode = { free: false };
/** Desconta o preço se houver dinheiro. */
export const pay = c => {
  if (payMode.free) return true;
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
/**
 * Quanto rende vender agora toda a neve do funil: neve crua, a metade do preço de um boneco SEM decoração
 * (com os cristais). Pagar pelo boneco decorado deixava a frota virar dinheiro sem passar pela fábrica e as
 * temporadas encolhiam até 3 min no simulador; assim a fábrica continua sendo o que multiplica a renda.
 */
export const hopperValue = (hop = state.hop) => (hop / SNOWMAN_VOLUME) * DECORATIONS[0].v * incomeMult() * U.hopperSale;
/** Vende toda a neve do funil. Devolve o volume e o valor (ou null se o funil estava vazio). */
export function sellHopper() {
  if (state.hop < 1e-3) return null;
  const sold = { vol: state.hop, value: hopperValue() };
  addIncome(sold.value);
  state.hop = 0;
  return sold;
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
  // o que a fábrica não deu conta fica no funil, esperando o jogador vender (botão Vender funil)
  return { mined, processed, hopLeft: state.hop + mined - processed };
}
