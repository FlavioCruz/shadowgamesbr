/**
 * O que fica salvo no navegador: o nome, a classe escolhida, a experiência (XP) de cada classe, os três
 * kits de cada classe e qual está em uso, a pintura, as missões concluídas, as escolhas das partidas
 * contra bots, as configurações e as estatísticas. Itens ainda bloqueados (num save mexido) voltam ao
 * kit padrão.
 */
import { createStore } from '../../shared/arcade/storage.js';
import { CLASS_IDS } from './config/classes.js';
import { MISSIONS } from './config/story.js';
import { ARENAS } from './config/maps.js';
import { DIFFICULTY_IDS } from './config/enemies.js';
import { defaultKit, sanitizeKit, levelInfo, KITS_PER_CLASS, paintAllowed } from './config/progression.js';

export const SAVE_KEY = 'brigadaSombra';
export const SAVE_VERSION = 1;

const perClass = make => Object.fromEntries(CLASS_IDS.map(c => [c, make(c)]));

export const freshProfile = () => ({
  name: '',
  cls: 'assalto',
  xp: perClass(() => 0),
  kits: perClass(c => Array.from({ length: KITS_PER_CLASS }, () => defaultKit(c))),
  kitSel: perClass(() => 0),
  paint: perClass(() => 0),
  story: { done: [], best: {}, difficulty: 'normal' },
  skirmish: { map: 'simulador', mode: 'dm', bots: 5, difficulty: 'soldado', limit: 15, time: 480 },
  settings: { volume: 0.8, muted: false, shake: true, damageNumbers: true },
  stats: { kills: 0, deaths: 0, matches: 0, wins: 0, missions: 0, heads: 0, playSeconds: 0 }
});

const store = createStore(SAVE_KEY, SAVE_VERSION, freshProfile());
export const profile = sanitize(store.get());

export function sanitize(saved) {
  const base = freshProfile(),
    out = { ...base, ...saved };
  out.name = String(saved.name || '').slice(0, 16);
  out.cls = CLASS_IDS.includes(saved.cls) ? saved.cls : 'assalto';
  out.xp = perClass(c => Math.max(0, Math.floor(+saved.xp?.[c] || 0)));
  out.kits = perClass(c => {
    const level = levelInfo(out.xp[c]).level,
      list = Array.isArray(saved.kits?.[c]) ? saved.kits[c] : [];
    return Array.from({ length: KITS_PER_CLASS }, (_, i) => sanitizeKit(c, level, list[i]));
  });
  out.kitSel = perClass(c => {
    const i = Math.floor(+saved.kitSel?.[c] || 0);
    return i >= 0 && i < KITS_PER_CLASS ? i : 0;
  });
  out.paint = perClass(c => {
    const i = Math.floor(+saved.paint?.[c] || 0);
    return paintAllowed(c, levelInfo(out.xp[c]).level, i) ? i : 0;
  });
  const ids = new Set(MISSIONS.map(m => m.id));
  out.story = {
    done: (saved.story?.done || []).filter(id => ids.has(id)),
    best: { ...(saved.story?.best || {}) },
    difficulty: ['facil', 'normal', 'dificil'].includes(saved.story?.difficulty) ? saved.story.difficulty : 'normal'
  };
  const sk = { ...base.skirmish, ...(saved.skirmish || {}) };
  if (!ARENAS.some(a => a.id === sk.map)) sk.map = base.skirmish.map;
  if (!['dm', 'tdm'].includes(sk.mode)) sk.mode = 'dm';
  if (!DIFFICULTY_IDS.includes(sk.difficulty)) sk.difficulty = 'soldado';
  sk.bots = Math.max(1, Math.min(9, Math.floor(+sk.bots) || 5));
  sk.limit = Math.max(5, Math.min(60, Math.floor(+sk.limit) || 15));
  sk.time = Math.max(120, Math.min(1200, Math.floor(+sk.time) || 480));
  out.skirmish = sk;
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

/** Nível, XP e kit atuais de uma classe. */
export const classLevel = cls => levelInfo(profile.xp[cls]).level;
export const currentKit = cls => profile.kits[cls][profile.kitSel[cls]];

/** Soma XP numa classe; devolve os níveis ganhos ([] se nenhum). */
export function addXp(cls, amount) {
  const before = classLevel(cls);
  profile.xp[cls] += Math.max(0, Math.round(amount));
  const after = classLevel(cls),
    gained = [];
  for (let l = before + 1; l <= after; l++) gained.push(l);
  save();
  return gained;
}
