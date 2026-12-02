/**
 * O que fica salvo: o depósito do posto (kg de minério refinado), as receitas feitas, a mochila
 * (fragmentos), os fragmentos soltos no chão, a potência do laser, as rochas mexidas, onde o jogador
 * está e as estatísticas.
 * Números inválidos num save velho ou estragado voltam ao padrão.
 */
import { createStore } from '../../shared/arcade/storage.js';
import { ORES, RECIPES, SPAWN, LASER } from './config.js';

export const SAVE_KEY = 'fratura';
export const SAVE_VERSION = 1;

export const freshState = () => ({
  started: false,
  storage: {}, // minério → kg refinados no depósito
  crafted: [], // ids das receitas feitas
  bag: [], // fragmentos na mochila: { ore, kg, purity }
  loose: [], // fragmentos soltos no chão: { ore, kg, purity, x, z }
  power: LASER.startPower,
  rocks: [], // rochas mexidas: [id, geração, quando quebrou, quando volta]
  player: { x: SPAWN.x, z: SPAWN.z, yaw: SPAWN.yaw, pitch: SPAWN.pitch },
  stats: { rocks: 0, bursts: 0, fragments: 0, kg: 0, refined: 0, crafted: 0, playSeconds: 0 },
  savedAt: 0
});

export const state = freshState();
const store = createStore(SAVE_KEY, SAVE_VERSION, freshState());

const finite = (value, fallback = 0) => (Number.isFinite(+value) && +value >= 0 ? +value : fallback);

/** Corrige o que veio do save. */
export function sanitize(saved) {
  const base = freshState(),
    known = new Set(RECIPES.map(r => r.id));
  return {
    ...base,
    started: !!saved?.started,
    storage: Object.fromEntries(Object.keys(ORES).map(ore => [ore, finite(saved?.storage?.[ore])]).filter(([, kg]) => kg > 0)),
    crafted: [...new Set((Array.isArray(saved?.crafted) ? saved.crafted : []).filter(id => known.has(id)))],
    bag: (Array.isArray(saved?.bag) ? saved.bag : [])
      .filter(f => f && ORES[f.ore] && finite(f.kg) > 0)
      .map(f => ({ ore: f.ore, kg: finite(f.kg), purity: Math.min(0.99, Math.max(0.05, finite(f.purity, 0.3))) })),
    loose: (Array.isArray(saved?.loose) ? saved.loose : [])
      .filter(f => f && ORES[f.ore] && finite(f.kg) > 0 && Number.isFinite(f.x) && Number.isFinite(f.z))
      .map(f => ({ ore: f.ore, kg: finite(f.kg), purity: Math.min(0.99, Math.max(0.05, finite(f.purity, 0.3))), x: f.x, z: f.z })),
    power: Math.min(1, finite(saved?.power, LASER.startPower)),
    rocks: Array.isArray(saved?.rocks) ? saved.rocks : [],
    player: { ...base.player, ...Object.fromEntries(Object.entries(saved?.player || {}).filter(([, v]) => Number.isFinite(v))) },
    stats: Object.fromEntries(Object.keys(base.stats).map(key => [key, finite(saved?.stats?.[key])])),
    savedAt: finite(saved?.savedAt)
  };
}

export function loadState() {
  Object.assign(state, sanitize(store.get()));
  return state;
}
export function saveState(extra = {}) {
  Object.assign(state, extra, { savedAt: Date.now() });
  store.update(JSON.parse(JSON.stringify(state)));
}
export function resetState() {
  Object.assign(state, freshState());
  store.update(freshState());
}
