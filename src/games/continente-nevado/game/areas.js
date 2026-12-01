/**
 * Marcos: região nova descoberta (Infinito), camada nova alcançada (todos os modos) e área do mapa limpa
 * (modos de mapa). Cada marco mostra um letreiro e paga um prêmio em segundos da renda atual.
 */
import { MAP_HALF } from '../config/constants.js';
import { LAYERS, layerAt, regionAt, ZONES } from '../config/areas.js';
import { lvl, zoneAt } from '../world/level.js';
import { dugAt } from '../world/snowField.js';
import { state, player, ride } from './state.js';
import { earnings, addIncome, incomeMult } from './economy.js';
import { progress } from './levelProgress.js';
import { isClient, netAct } from '../net/session.js';
import { money } from '../core/format.js';
import { banner } from '../ui/banner.js';
import { sfx } from '../ui/sound.js';

/** Onde o jogador está agora (para o painel). */
export const here = { region: null, zone: -1, layer: 0, depth: 0 };
function prize(secs, min) {
  const v = Math.max(min * incomeMult(), earnings.rate * secs);
  // no multijogador o caixa é do anfitrião
  if (isClient()) netAct('bonus', v);
  else addIncome(v);
  return v;
}
let t = 0;
export function updateAreas(dt) {
  if ((t += dt) < 0.4) return;
  t = 0;
  const x = state.inV ? ride.x : player.x,
    z = state.inV ? ride.z : player.z;
  if (!lvl.on) {
    const r = regionAt(x, z, MAP_HALF);
    here.region = r;
    if (r.key !== 'base' && !state.areas.includes(r.key)) {
      state.areas.push(r.key);
      if (state.areas.length > 500) state.areas.shift();
      const v = prize(45, 40);
      banner('Nova região', r.n, `Descoberta! +${money(v)} · ${state.areas.length} região${state.areas.length > 1 ? 'ões' : ''} conhecida${state.areas.length > 1 ? 's' : ''}`);
      sfx.unlock();
    }
  } else here.zone = zoneAt(x, z);
}
/** Chamado ao cavar com sucesso: a camada no ponto cavado. */
export function noteDig(x, z) {
  here.depth = Math.max(0, dugAt(x, z));
  const i = layerAt(here.depth);
  here.layer = i;
  if (i > 0 && !(state.layersSeen & (1 << i))) {
    state.layersSeen |= 1 << i;
    const L = LAYERS[i],
      v = prize(L.secs, 20 * i);
    banner('Nova camada', L.n, `${L.d} m abaixo da superfície · +${money(v)}`);
    sfx.chest();
  }
}
/** Modos de mapa: avisa quando uma área do mapa fica limpa. */
export function checkZones() {
  if (!lvl.on || !progress.zoneTot) return;
  const names = ZONES[lvl.theme] || [];
  for (let k = 0; k < 4; k++) {
    if (state.zonesDone.includes(k) || !(progress.zoneTot[k] > 0)) continue;
    if (progress.zoneRem[k] / progress.zoneTot[k] > 0.01) continue;
    state.zonesDone.push(k);
    // todos veem o letreiro; o prêmio é pago uma vez (pelo anfitrião, no multijogador)
    const v = isClient() ? 0 : prize(30, 15);
    banner('Área limpa', names[k] || 'Área ' + (k + 1), `${state.zonesDone.length} de 4 áreas${v ? ` · +${money(v)}` : ''}`);
    sfx.unlock();
  }
}
export const zonePct = k => (progress.zoneTot && progress.zoneTot[k] > 0 ? Math.max(0, Math.min(1, 1 - progress.zoneRem[k] / progress.zoneTot[k])) : 0);
export const zoneName = k => (ZONES[lvl.theme] || [])[k] || '';
