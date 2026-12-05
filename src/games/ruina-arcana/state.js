/**
 * O que fica salvo no navegador: o nome, a cor do manto e as roupas/armaduras, as seis magias, a experiência de
 * cada escola, as missões concluídas, as escolhas da arena, as configurações e as estatísticas. Magia
 * ainda bloqueada (num save mexido) volta para a escolha padrão.
 */
import { createStore } from '../../shared/arcade/storage.js';
import { SCHOOL_IDS, SPELL_IDS, DEFAULT_LOADOUT, SLOTS } from './config/spells.js';
import { MISSIONS } from './config/story.js';
import { ARENAS } from './config/maps.js';
import { DIFFICULTY_IDS } from './config/creatures.js';
import { levelInfo, unlocked } from './config/progression.js';
import { DEFAULT_OUTFIT, sanitizeOutfit } from './config/outfit.js';

export const SAVE_KEY = 'ruinaArcana';
export const SAVE_VERSION = 1;
export const MODES = ['ffa', 'times', 'duelo', 'exercitos'];

const perSchool = make => Object.fromEntries(SCHOOL_IDS.map(s => [s, make(s)]));

export const freshProfile = () => ({
  name: '',
  robe: 0,
  outfit: { ...DEFAULT_OUTFIT },
  loadout: DEFAULT_LOADOUT.slice(),
  xp: perSchool(() => 0),
  story: { done: [], difficulty: 'normal' },
  arena: { map: 'vale', mode: 'ffa', bots: 5, difficulty: 'normal', minutes: 8 },
  sandbox: { map: 'vale' },
  settings: { volume: 0.8, muted: false, quality: '', detail: '', cutscenes: 'cinema', sens: 1, invert: false, fov: 75, firstPerson: false, shake: true, numbers: true },
  stats: { kills: 0, deaths: 0, matches: 0, wins: 0, missions: 0, destroyed: 0, playSeconds: 0 }
});

const store = createStore(SAVE_KEY, SAVE_VERSION, freshProfile());
export const profile = sanitize(store.get());

export function sanitize(saved) {
  const base = freshProfile(),
    out = { ...base, ...saved };
  out.name = String(saved.name || '').slice(0, 16);
  out.robe = Math.max(0, Math.min(7, Math.floor(+saved.robe || 0)));
  out.outfit = sanitizeOutfit(saved.outfit);
  out.xp = perSchool(s => Math.max(0, Math.floor(+saved.xp?.[s] || 0)));
  const open = unlocked(levelsOf(out.xp));
  const lo = Array.isArray(saved.loadout) ? saved.loadout : [];
  out.loadout = Array.from({ length: SLOTS }, (_, i) => (SPELL_IDS.includes(lo[i]) && open.includes(lo[i]) ? lo[i] : DEFAULT_LOADOUT[i]));
  out.story = {
    done: Array.isArray(saved.story?.done) ? saved.story.done.filter(id => MISSIONS.some(m => m.id === id)) : [],
    difficulty: DIFFICULTY_IDS.includes(saved.story?.difficulty) ? saved.story.difficulty : 'normal'
  };
  const ar = saved.arena || {};
  out.arena = {
    map: ARENAS.some(a => a.id === ar.map) ? ar.map : 'vale',
    mode: MODES.includes(ar.mode) ? ar.mode : 'ffa',
    bots: Math.max(1, Math.min(9, Math.floor(+ar.bots || 5))),
    difficulty: DIFFICULTY_IDS.includes(ar.difficulty) ? ar.difficulty : 'normal',
    minutes: [5, 8, 12].includes(+ar.minutes) ? +ar.minutes : 8
  };
  out.sandbox = { map: ARENAS.some(a => a.id === saved.sandbox?.map) ? saved.sandbox.map : 'vale' };
  out.settings = { ...base.settings, ...(saved.settings || {}) };
  if (!['', 'extremo', 'ultra', 'fino', 'normal'].includes(out.settings.detail)) out.settings.detail = '';
  if (!['cinema', 'texto'].includes(out.settings.cutscenes)) out.settings.cutscenes = 'cinema';
  out.stats = { ...base.stats, ...(saved.stats || {}) };
  return out;
}

export function save() {
  store.update(profile);
}

/** Nível de cada escola a partir da experiência. */
export function levelsOf(xp) {
  return perSchool(s => levelInfo(xp[s] || 0).level);
}
export const myLevels = () => levelsOf(profile.xp);

/** Soma experiência numa escola. Devolve { from, to } (níveis) para avisar de subida. */
export function addXp(school, amount) {
  const before = levelInfo(profile.xp[school] || 0).level;
  profile.xp[school] = Math.floor((profile.xp[school] || 0) + amount);
  const after = levelInfo(profile.xp[school]).level;
  return { from: before, to: after };
}

/** As configurações no formato que o sintetizador de som usa (get/update). */
export const settingsStore = {
  get: () => profile.settings,
  update(changes) {
    Object.assign(profile.settings, changes);
    save();
    return profile.settings;
  }
};
