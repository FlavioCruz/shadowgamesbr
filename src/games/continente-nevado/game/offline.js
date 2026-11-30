/**
 * Ganhos enquanto o jogo esteve fechado (ou a aba ficou em segundo plano).
 * A frota continua mandando neve para o funil e a fábrica continua moldando bonecos, com as
 * mesmas taxas do jogo aberto, até o limite de OFFLINE.hours. Escavar à mão não conta.
 */
import { OFFLINE } from '../config/catalog.js';
import { SNOWMAN_VOLUME } from '../config/constants.js';
import { TOTAL_SNOW } from '../world/terrain.js';
import { snowState } from '../world/snowField.js';
import { state } from './state.js';
import { idleProduction, mval, incomeMult, offlineHours } from './economy.js';
import { lvl } from '../world/level.js';
import { measureLevel, levelFleet, progress } from './levelProgress.js';

/**
 * Aplica `seconds` de produção ausente. Devolve um resumo para a tela de boas-vindas,
 * ou null se o tempo foi curto demais ou não havia nada produzindo.
 */
export function applyOffline(seconds) {
  if (!(seconds > 0)) return null;
  const cap = offlineHours() * 3600,
    used = Math.min(seconds, cap);
  if (used < OFFLINE.minSeconds) return null;
  if (lvl.on) measureLevel();
  const r = idleProduction(used, lvl.on ? progress.rem : TOTAL_SNOW - state.remH - state.remP);
  if (r.mined <= 0 && r.processed <= 0) return null;
  state.remH += r.mined;
  state.hop = r.hopLeft;
  if (lvl.on) {
    levelFleet(r.mined);
    measureLevel();
  } else snowState.gf = state.remH / TOTAL_SNOW;
  const made = r.processed / SNOWMAN_VOLUME,
    value = made * mval() * incomeMult();
  if (state.auto) {
    // entra direto no dinheiro (sem passar pela média de renda do HUD, que ficaria distorcida)
    state.money += value;
    state.earned += value;
    state.totalEarned += value;
  } else {
    state.men += made;
    state.stock += value;
  }
  return { seconds, used, capped: seconds > cap, mined: r.mined, made, value, auto: state.auto, hop: state.hop };
}
