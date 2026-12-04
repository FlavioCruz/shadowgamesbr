/**
 * O que fica salvo no navegador: o jogo (dinheiro, prédios postos abaixo, equipes, ferramentas,
 * melhorias, Terras), as configurações e a hora em que você saiu (as equipes trabalham enquanto isso).
 */
import { createStore } from '../../shared/arcade/storage.js';
import { freshGame, sanitizeGame } from './core/economy.js';

export const SAVE_KEY = 'botaAbaixo';
export const SAVE_VERSION = 1;
export const freshProfile = () => ({
  game: freshGame(),
  settings: { volume: 0.8, muted: false, quality: '', shake: true },
  seen: 0, // quando o jogo foi visto pela última vez (ms)
  started: false
});
const store = createStore(SAVE_KEY, SAVE_VERSION, freshProfile());
export const profile = sanitize(store.get());
export function sanitize(saved) {
  const base = freshProfile();
  return {
    game: sanitizeGame(saved?.game),
    settings: { ...base.settings, ...(saved?.settings || {}) },
    seen: Number.isFinite(+saved?.seen) ? +saved.seen : 0,
    started: !!saved?.started
  };
}
export function save() {
  profile.seen = Date.now();
  store.update(profile);
}
/** Apaga tudo (Configurações → Apagar o progresso). */
export function wipe() {
  Object.assign(profile, freshProfile());
  save();
}
export const settingsStore = {
  get: () => profile.settings,
  update(changes) {
    Object.assign(profile.settings, changes);
    save();
    return profile.settings;
  }
};
