// O que o jogador pode comprar e quanto ele coleta à mão, para o simulador.
// Fica separado do motor para acompanhar as mudanças do catálogo sem mexer no robô.
import { TOOLS, SLEDS, VEHICLES, FLEET, DECORATIONS, UPGRADES as U, VEHICLE_UPGRADES as VU, FOOT_UPGRADES as FU } from '../../src/games/continente-nevado/config/catalog.js';
import * as E from '../../src/games/continente-nevado/game/economy.js';

const DIG_DIST = 90; // m da fábrica até neve boa
const POSTO_DIST = 10; // com um posto construído onde se cava

/** m³/s que o jogador coleta (a pé ou no melhor veículo), já multiplicado pela fração de tempo ativo. */
export function manualSupply(s, activity, digDist = DIG_DIST) {
  let best = 0;
  const D = s.tele ? 0 : s.postos.length ? Math.min(POSTO_DIST, digDist) : digDist;
  {
    const r = E.toolRate(), cap = E.sledCap();
    const v = 0.5 * 8 + (0.5 * 8) / (1 + 1.1 * Math.pow(0.7, s.boots));
    best = cap / (cap / r + (2 * D) / v + 2);
  }
  VEHICLES.forEach((V, i) => {
    if (!s.own[i]) return;
    const v = E.vSpeed(i) * 1.4 * 0.8, cap = E.vCap(i), rate = E.vRate(i);
    const sup = cap / (cap / rate + (2 * Math.max(D, V.len)) / v + 3);
    if (sup > best) best = sup;
  });
  return best * activity;
}

/** Tudo o que dá para comprar agora: { k: rótulo, cost, apply(), util: sem efeito na renda }. */
export function candidates(state) {
  const c = [];
  const add = (k, cost, apply, util = false) => cost != null && isFinite(cost) && c.push({ k, cost, apply, util });
  // (no modo Níveis, só o que o nível já liberou)
  if (TOOLS[state.tool + 1] && E.unlocked('tool', state.tool + 1)) add('Ferramenta: ' + TOOLS[state.tool + 1].n, TOOLS[state.tool + 1].c, () => state.tool++);
  if (SLEDS[state.sled + 1] && E.unlocked('sled', state.sled + 1)) add('Trenó: ' + SLEDS[state.sled + 1].n, SLEDS[state.sled + 1].c, () => state.sled++);
  FU.forEach((u, k) => add(`${u.n} ${E.fLevel(k) + 1}`, E.fUpCost(k), () => { state.fup = [...(state.fup || [0, 0])]; state.fup[k]++; }));
  if (state.boots < U.boots.max) add('Botas ' + (state.boots + 1), E.bootCost(), () => state.boots++);
  VEHICLES.forEach((V, i) => !state.own[i] && E.unlocked('veh', i) && add('Veículo: ' + V.n, V.c, () => (state.own[i] = true)));
  VEHICLES.forEach((V, i) => state.own[i] && VU.forEach((u, k) => E.vLevel(i, k) < u.max && add(`${u.n} ${V.n} ${E.vLevel(i, k) + 1}`, E.vUpCost(i, k), () => state.vup[i * 3 + k]++)));
  FLEET.forEach((F, i) => E.unlocked('fleet', i) && add('Frota: ' + F.n + ' #' + (state.help[i] + 1), E.helpCost(i), () => state.help[i]++));
  // ajudantes: até o limite de cada tipo, e a Velocidade (para todo o tipo) depois do primeiro
  FLEET.forEach((F, i) => E.unlocked('fleet', i) && state.help[i] > 0 && add('Velocidade: ' + F.n + ' ' + (E.hLevel(i) + 1), E.helpSpeedCost(i), () => { state.hsp = [...(state.hsp || Array(FLEET.length).fill(0))]; state.hsp[i]++; }));
  add('Decoração: ' + E.decoName(state.deco + 1), E.decoCost(state.deco + 1), () => state.deco++);
  if (state.motor < U.motor.max) add('Motor ' + (state.motor + 1), E.motorCost(), () => state.motor++);
  if (state.lines < U.lines.max) add('Linha ' + (state.lines + 2), E.lineCost(), () => state.lines++);
  if (!state.auto) add('Vendedor automático', U.auto, () => (state.auto = true), true);
  if (state.postos.length < U.posto.max) add('Posto #' + (state.postos.length + 1), E.postoCost(), () => state.postos.push({ x: 0, z: 0 }), state.postos.length > 0);
  if (!state.det) add('Detector de baús', U.det, () => (state.det = true), true);
  if (!state.tele) add('Teletransporte', U.tele, () => (state.tele = true));
  return c;
}

/** Que linhas de melhoria chegaram ao máximo (para mostrar onde a progressão trava). */
export function maxedLines(state) {
  const out = [];
  if (state.motor >= U.motor.max) out.push('motor');
  if (state.lines >= U.lines.max) out.push('linhas');

  if (!TOOLS[state.tool + 1]) out.push('ferramentas');
  if (!SLEDS[state.sled + 1]) out.push('trenós');
  if (VEHICLES.every((v, i) => state.own[i])) out.push('veículos');
  const vupMax = VEHICLES.filter((v, i) => state.own[i] && VU.every((u, k) => E.vLevel(i, k) >= u.max)).length;
  if (vupMax) out.push(`${vupMax} veículo(s) no máx.`);
  return out;
}
