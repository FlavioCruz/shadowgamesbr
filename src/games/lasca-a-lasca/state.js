/**
 * O estado salvo do jogo (dinheiro, compras, carga, fábrica, ajudantes, árvores mexidas, onde o jogador
 * está) e o save no navegador. `meta` é o que fica de uma rodada para a outra (Sementes douradas,
 * conquistas, estatísticas e a meta atual): o reflorestamento recomeça todo o resto.
 * Números inválidos num save velho ou estragado voltam ao padrão.
 */
import { createStore } from '../../shared/arcade/storage.js';
import { TOOLS, BAGS, VEHICLES, SPAWN, HELPERS, HELPER_MAX, ACHIEVEMENTS } from './config.js';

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
  helpers: {}, // tipo de ajudante → quantos
  training: 0,
  stock: 0, // kg de madeira esperando a fábrica
  readyPalitos: 0, // palitos prontos (sem vendedor automático)
  readyValue: 0,
  trees: [], // árvores mexidas: [id, madeira, quando caiu]
  player: { x: SPAWN.x, z: SPAWN.z, yaw: SPAWN.yaw, pitch: 0 },
  reforested: 0, // sementes ganhas no reflorestamento que acabou de acontecer (o aviso aparece uma vez)
  savedAt: 0,
  meta: freshMeta()
});

/** O que nunca recomeça (só no "Recomeçar do zero"). */
export const freshMeta = () => ({
  seeds: 0,
  achievements: [], // ids das conquistas
  stats: { ripped: 0, deposited: 0, helperKg: 0, trees: 0, palitos: 0, earned: 0, golden: 0, reforests: 0, playSeconds: 0 },
  goal: { i: 0, base: 0, target: 0 } // a meta atual: índice, de onde o contador partiu e o alvo (metas sem fim)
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
  out.helpers = Object.fromEntries(
    HELPERS.map(h => [h.id, Math.min(HELPER_MAX, Math.floor(+saved?.helpers?.[h.id] || 0))]).filter(([, count]) => count > 0)
  );
  out.player = { ...base.player, ...(saved?.player || {}) };
  if (!Array.isArray(out.trees)) out.trees = [];
  out.meta = sanitizeMeta(saved?.meta);
  return out;
}

const finite = (value, fallback = 0) => (Number.isFinite(+value) && +value >= 0 ? +value : fallback);
function sanitizeMeta(saved) {
  const base = freshMeta(),
    known = new Set(ACHIEVEMENTS.map(a => a.id));
  return {
    seeds: Math.floor(finite(saved?.seeds)),
    achievements: [...new Set(Array.isArray(saved?.achievements) ? saved.achievements.filter(id => known.has(id)) : [])],
    stats: Object.fromEntries(Object.keys(base.stats).map(key => [key, finite(saved?.stats?.[key])])),
    goal: { i: Math.floor(finite(saved?.goal?.i)), base: finite(saved?.goal?.base), target: finite(saved?.goal?.target) }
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
