/**
 * O que fica salvo no navegador: o nome, a cor do manto e as roupas/armaduras, as seis magias, a experiência de
 * cada escola, as missões concluídas, as escolhas da arena, as configurações e as estatísticas. Magia
 * ainda bloqueada (num save mexido) volta para a escolha padrão.
 *
 * O vilão (a campanha de Tenébrio) tem o seu próprio progresso em `vilao`: experiência, varinha (com as
 * Artes das Trevas) e missões. O melhor aluno que a Academia já teve começa Especialista em todas as
 * escolas, e cada missão da campanha tem um nível mínimo (`rank`): ele chega a Mestre no Capítulo V.
 */
import { createStore } from '../../shared/arcade/storage.js';
import { SCHOOL_IDS, SPELL_IDS, DEFAULT_LOADOUT, DARK_LOADOUT, SLOTS } from './config/spells.js';
import { MISSIONS, villainRank } from './config/story.js';
import { ARENAS } from './config/maps.js';
import { DIFFICULTY_IDS } from './config/creatures.js';
import { levelInfo, unlocked, xpForLevel } from './config/progression.js';
import { DEFAULT_OUTFIT, sanitizeOutfit } from './config/outfit.js';

export const SAVE_KEY = 'ruinaArcana';
export const SAVE_VERSION = 1;
export const MODES = ['ffa', 'times', 'duelo', 'exercitos'];

const perSchool = make => Object.fromEntries(SCHOOL_IDS.map(s => [s, make(s)]));
/** Nível com que o vilão começa em cada escola (Especialista: as magias de quatro graus). */
export const VILLAIN_START = 60;
/** A experiência mínima de Tenébrio: a do começo ou a da missão em que ele está (`rank`). */
const villainXp = (done = []) => xpForLevel(Math.max(VILLAIN_START, villainRank(done)));

export const freshProfile = () => ({
  name: '',
  robe: 0,
  outfit: { ...DEFAULT_OUTFIT },
  loadout: DEFAULT_LOADOUT.slice(),
  xp: perSchool(() => 0),
  story: { done: [], difficulty: 'normal' },
  vilao: { xp: perSchool(villainXp), loadout: DARK_LOADOUT.slice(), done: [] },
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
  // o vilão: experiência (no mínimo a do começo), varinha com as Artes das Trevas e as missões dele
  const v = saved.vilao || {};
  const vdone = Array.isArray(v.done) ? v.done.filter(id => MISSIONS.some(m => m.id === id)) : [];
  const vxp = perSchool(s => Math.max(villainXp(vdone), Math.floor(+v.xp?.[s] || 0)));
  const vopen = unlocked(levelsOf(vxp), false, true);
  const vlo = Array.isArray(v.loadout) ? v.loadout : [];
  out.vilao = {
    xp: vxp,
    loadout: Array.from({ length: SLOTS }, (_, i) => (SPELL_IDS.includes(vlo[i]) && vopen.includes(vlo[i]) ? vlo[i] : DARK_LOADOUT[i])),
    done: vdone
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
/**
 * O progresso de um lado da história: o aprendiz ('heroi', o perfil principal — arenas e multijogador
 * também) ou Tenébrio ('vilao'). Tem xp, loadout e as missões cumpridas (`done`).
 */
export function sideOf(side) {
  if (side === 'vilao') return profile.vilao;
  return {
    get xp() {
      return profile.xp;
    },
    get loadout() {
      return profile.loadout;
    },
    set loadout(lo) {
      profile.loadout = lo;
    },
    get done() {
      return profile.story.done;
    }
  };
}
export const myLevels = side => levelsOf(sideOf(side).xp);
/** As magias liberadas para um lado (o vilão também sabe as Artes das Trevas). */
export const myUnlocked = side => unlocked(myLevels(side), false, side === 'vilao');

/** Tenébrio nunca fica abaixo do nível da missão em que está (depois de cumprir uma, sobe para a próxima). */
export function raiseVillain() {
  const v = profile.vilao,
    min = villainXp(v.done);
  for (const s of SCHOOL_IDS) v.xp[s] = Math.max(v.xp[s] || 0, min);
}

/** Soma experiência numa escola. Devolve { from, to } (níveis) para avisar de subida. */
export function addXp(school, amount, side) {
  const xp = sideOf(side).xp;
  const before = levelInfo(xp[school] || 0).level;
  xp[school] = Math.floor((xp[school] || 0) + amount);
  const after = levelInfo(xp[school]).level;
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
