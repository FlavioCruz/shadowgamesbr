/**
 * O que fica salvo no navegador: as estrelas de cada fase, as configurações e quantos prédios já foram
 * abaixo. A próxima fase abre com pelo menos uma estrela na anterior.
 */
import { createStore } from '../../shared/arcade/storage.js';
import { LEVELS } from './config/levels.js';

export const SAVE_KEY = 'implosao';
export const SAVE_VERSION = 1;
export const freshProfile = () => ({
  stars: {},
  settings: { volume: 0.8, muted: false, quality: '', shake: true },
  stats: { demolished: 0 }
});
const store = createStore(SAVE_KEY, SAVE_VERSION, freshProfile());
export const profile = sanitize(store.get());
export function sanitize(saved) {
  const base = freshProfile();
  const stars = {};
  for (const l of LEVELS) {
    const s = Math.floor(+saved.stars?.[l.id] || 0);
    if (s > 0) stars[l.id] = Math.min(3, s);
  }
  return { ...base, stars, settings: { ...base.settings, ...(saved.settings || {}) }, stats: { ...base.stats, ...(saved.stats || {}) } };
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
