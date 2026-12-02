/**
 * O que fica salvo: o nível (a ordem de serviço atual), os créditos, o depósito do posto (kg de minério
 * refinado), a fila da refinaria, as peças prontas, o equipamento feito, a mochila (fragmentos), os
 * fragmentos soltos no chão, a potência do laser, as rochas mexidas, as crateras, onde o jogador está e as
 * estatísticas.
 * Números inválidos num save velho ou estragado voltam ao padrão.
 */
import { createStore } from '../../shared/arcade/storage.js';
import { ORES, RECIPES, SPAWN, LASER, PARTS } from './config.js';

export const SAVE_KEY = 'fratura';
export const SAVE_VERSION = 1;

export const freshState = () => ({
  started: false,
  level: 0, // a ordem de serviço atual (0 = a primeira)
  credits: 0,
  storage: {}, // minério → kg refinados no depósito
  refinery: [], // fila da refinaria: fragmentos { ore, kg, purity } esperando o refino
  parts: {}, // peça → quantas prontas
  crafted: [], // ids do equipamento feito
  bag: [], // fragmentos na mochila: { ore, kg, purity }
  loose: [], // fragmentos soltos no chão: { ore, kg, purity, x, z }
  power: LASER.startPower,
  rocks: [], // rochas mexidas: [id, geração, quando quebrou, quando volta, estourou, minério que sobrou]
  craters: [], // crateras das rochas que estouraram: [x, z, raio, fundura]
  player: { x: SPAWN.x, z: SPAWN.z, yaw: SPAWN.yaw, pitch: SPAWN.pitch },
  stats: { rocks: 0, bursts: 0, fragments: 0, kg: 0, refined: 0, crafted: 0, parts: 0, orders: 0, playSeconds: 0 },
  savedAt: 0
});

export const state = freshState();
const store = createStore(SAVE_KEY, SAVE_VERSION, freshState());

const finite = (value, fallback = 0) => (Number.isFinite(+value) && +value >= 0 ? +value : fallback);

/** Corrige o que veio do save. */
export function sanitize(saved) {
  const base = freshState(),
    known = new Set(RECIPES.map(r => r.id)),
    fragment = f => ({ ore: f.ore, kg: finite(f.kg), purity: Math.min(0.99, Math.max(0.05, finite(f.purity, 0.3))) }),
    validFragment = f => f && ORES[f.ore] && finite(f.kg) > 0;
  return {
    ...base,
    started: !!saved?.started,
    level: Math.floor(finite(saved?.level)),
    credits: finite(saved?.credits),
    refinery: (Array.isArray(saved?.refinery) ? saved.refinery : []).filter(validFragment).map(fragment),
    parts: Object.fromEntries(PARTS.map(p => [p.id, Math.floor(finite(saved?.parts?.[p.id]))]).filter(([, n]) => n > 0)),
    craters: (Array.isArray(saved?.craters) ? saved.craters : []).filter(c => Array.isArray(c) && c.length === 4 && c.every(Number.isFinite)),
    storage: Object.fromEntries(Object.keys(ORES).map(ore => [ore, finite(saved?.storage?.[ore])]).filter(([, kg]) => kg > 0)),
    crafted: [...new Set((Array.isArray(saved?.crafted) ? saved.crafted : []).filter(id => known.has(id)))],
    bag: (Array.isArray(saved?.bag) ? saved.bag : []).filter(validFragment).map(fragment),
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
