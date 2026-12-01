/**
 * O estado salvo do jogo (dinheiro, compras, carga, fábrica, árvores mexidas, onde o jogador está) e o
 * save no navegador. Números inválidos num save velho ou estragado voltam ao padrão.
 */
import { createStore } from '../../shared/arcade/storage.js';
import { TOOLS, BAGS, VEHICLES, SPAWN } from './config.js';

export const SAVE_KEY = 'lascaALasca';
export const SAVE_VERSION = 1;

export const freshState = () => ({
  started: false,
  money: 0,
  earned: 0,
  tool: 0,
  strength: 0,
  bag: 0,
  reinforce: 0,
  carried: 0, // kg na carga a pé
  vehicles: {}, // id → { load: kg } dos veículos comprados
  driving: null, // id do veículo em uso
  machine: 0,
  lines: 0,
  palito: 0,
  auto: false,
  stock: 0, // kg de madeira esperando a fábrica
  readyPalitos: 0, // palitos prontos (sem vendedor automático)
  readyValue: 0,
  trees: [], // árvores mexidas: [id, madeira, quando caiu]
  player: { x: SPAWN.x, z: SPAWN.z, yaw: SPAWN.yaw, pitch: 0 },
  savedAt: 0
});

export const state = freshState();
const store = createStore(SAVE_KEY, SAVE_VERSION, freshState());

/** Corrige o que veio do save: números fora do lugar voltam ao padrão, listas ao tamanho certo. */
export function sanitize(saved) {
  const base = freshState(),
    out = { ...base, ...saved };
  for (const [key, value] of Object.entries(base))
    if (typeof value === 'number') out[key] = Number.isFinite(out[key]) && out[key] >= 0 ? out[key] : value;
  out.tool = Math.min(Math.floor(out.tool), TOOLS.length - 1);
  out.bag = Math.min(Math.floor(out.bag), BAGS.length - 1);
  out.vehicles = Object.fromEntries(
    Object.entries(saved?.vehicles || {})
      .filter(([id]) => VEHICLES.some(v => v.id === id))
      .map(([id, v]) => [id, { load: Math.max(0, +v?.load || 0) }])
  );
  if (!out.vehicles[out.driving]) out.driving = null;
  out.player = { ...base.player, ...(saved?.player || {}) };
  if (!Array.isArray(out.trees)) out.trees = [];
  return out;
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
