/**
 * O que fica salvo no navegador: o nome, as configurações, as estatísticas, a campanha (missões feitas,
 * ouro, navios da frota, o navio escolhido, melhorias do estaleiro, dificuldade) e as últimas escolhas da
 * batalha rápida e do multijogador.
 */
import { createStore } from '../../shared/arcade/storage.js';
import { SHIPS, UPGRADES, DIFFICULTY } from './config/ships.js';
import { MISSIONS, SEAS } from './config/missions.js';

export const SAVE_KEY = 'bordada';
export const SAVE_VERSION = 1;

export const freshProfile = () => ({
  name: '',
  campaign: { done: [], gold: 0, owned: ['chalupa'], ship: 'chalupa', upgrades: {}, difficulty: 'normal' },
  quick: { sea: 'arquipelago', ship: 'fragata', allies: 1, enemies: 3, difficulty: 'normal' },
  multi: { sea: 'arquipelago', ship: 'fragata', bots: 2 },
  settings: { volume: 0.8, muted: false, quality: '', sens: 1, invert: false, shake: true },
  stats: { sunk: 0, captured: 0, battles: 0, wins: 0, shots: 0 },
  seenHelp: false
});

const shipOk = id => SHIPS.some(s => s.id === id);
const diffOk = id => (DIFFICULTY.some(d => d.id === id) ? id : 'normal');
const store = createStore(SAVE_KEY, SAVE_VERSION, freshProfile());
export const profile = sanitize(store.get());

export function sanitize(saved) {
  const base = freshProfile(),
    out = { ...base, ...saved };
  out.name = String(saved.name || '').slice(0, 16);
  const c = saved.campaign || {};
  const owned = Array.isArray(c.owned) ? c.owned.filter(shipOk) : [];
  if (!owned.includes('chalupa')) owned.unshift('chalupa');
  out.campaign = {
    done: Array.isArray(c.done) ? c.done.filter(id => MISSIONS.some(m => m.id === id)) : [],
    gold: Math.max(0, Math.floor(+c.gold || 0)),
    owned: [...new Set(owned)],
    ship: owned.includes(c.ship) ? c.ship : 'chalupa',
    upgrades: Object.fromEntries(UPGRADES.map(u => [u.id, Math.max(0, Math.min(u.cost.length, Math.floor(+c.upgrades?.[u.id] || 0)))])),
    difficulty: diffOk(c.difficulty)
  };
  const q = saved.quick || {};
  out.quick = {
    sea: SEAS.some(s => s.id === q.sea) ? q.sea : 'arquipelago',
    ship: shipOk(q.ship) ? q.ship : 'fragata',
    allies: Math.max(0, Math.min(3, Math.floor(+q.allies || 0))),
    enemies: Math.max(1, Math.min(6, Math.floor(+q.enemies || 3))),
    difficulty: diffOk(q.difficulty)
  };
  const mu = saved.multi || {};
  out.multi = { sea: SEAS.some(s => s.id === mu.sea) ? mu.sea : 'arquipelago', ship: shipOk(mu.ship) ? mu.ship : 'fragata', bots: Math.max(0, Math.min(4, Math.floor(+mu.bots || 0))) };
  out.settings = { ...base.settings, ...(saved.settings || {}) };
  out.stats = { ...base.stats, ...(saved.stats || {}) };
  return out;
}
export function save() {
  store.update(profile);
}
export const settingsStore = {
  get: () => profile.settings,
  update(changes) {
    Object.assign(profile.settings, changes);
    save();
    return profile.settings;
  }
};
