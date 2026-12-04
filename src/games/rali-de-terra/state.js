/**
 * O que fica salvo no navegador: o nome, as configurações, o campeonato em andamento (etapa e pontos de
 * cada piloto), as últimas escolhas e o recorde de cada etapa (com o fantasma: o percurso gravado).
 */
import { createStore } from '../../shared/arcade/storage.js';
import { STAGES, CAR_INFO, DIFFICULTY } from './config/stages.js';

export const SAVE_KEY = 'raliDeTerra';
export const SAVE_VERSION = 1;
export const freshProfile = () => ({
  name: '',
  car: 'hatch',
  difficulty: 'normal',
  quick: { stage: 'vale', rivals: 5 },
  champ: null, // { stage (índice), points: { nome: pontos }, car, difficulty }
  best: {}, // etapa → { time, car, ghost }
  settings: { volume: 0.8, music: 0.5, muted: false, quality: '', camera: 0 },
  stats: { races: 0, wins: 0, titles: 0 }
});
const stageOk = id => STAGES.some(s => s.id === id);
const store = createStore(SAVE_KEY, SAVE_VERSION, freshProfile());
export const profile = sanitize(store.get());
export function sanitize(saved) {
  const base = freshProfile();
  const out = { ...base, ...saved };
  out.name = String(saved.name || '').slice(0, 16);
  out.car = CAR_INFO.some(c => c.id === saved.car) ? saved.car : 'hatch';
  out.difficulty = DIFFICULTY.some(d => d.id === saved.difficulty) ? saved.difficulty : 'normal';
  out.quick = { stage: stageOk(saved.quick?.stage) ? saved.quick.stage : 'vale', rivals: Math.max(0, Math.min(7, Math.floor(+saved.quick?.rivals || 5))) };
  const c = saved.champ;
  out.champ = c && Number.isInteger(c.stage) && c.stage >= 0 && c.stage < STAGES.length && c.points && typeof c.points === 'object' ? { stage: c.stage, points: c.points, car: CAR_INFO.some(x => x.id === c.car) ? c.car : 'hatch', difficulty: c.difficulty || 'normal' } : null;
  out.best = Object.fromEntries(Object.entries(saved.best || {}).filter(([k, v]) => stageOk(k) && v && Number.isFinite(v.time) && Array.isArray(v.ghost)));
  out.settings = { ...base.settings, ...(saved.settings || {}) };
  for (const k of ['volume', 'music']) out.settings[k] = Number.isFinite(+out.settings[k]) ? Math.max(0, Math.min(1, +out.settings[k])) : base.settings[k];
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
