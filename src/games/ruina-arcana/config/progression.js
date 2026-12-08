/**
 * O nível das escolas (0 a 100): sobe com a experiência ganha usando as magias de cada uma (dano,
 * destruição, cura, abates) e com as recompensas das missões. O grau (Novato a Mestre) libera as
 * magias; o nível deixa cada magia da escola mais forte. O título do bruxo vem da soma dos níveis.
 */
import { SCHOOL_IDS, SPELLS, TIERS, spellLevel } from './spells.js';
import { localize } from '../i18n.js';

export const MAX_LEVEL = 100;
export const xpToNext = level => 40 + level * 7;

/** Nível e progresso a partir da experiência total da escola. */
export function levelInfo(xp) {
  let level = 0,
    rest = Math.max(0, xp);
  while (level < MAX_LEVEL && rest >= xpToNext(level)) {
    rest -= xpToNext(level);
    level++;
  }
  return { level, into: rest, need: level >= MAX_LEVEL ? 0 : xpToNext(level), max: level >= MAX_LEVEL };
}
export const xpForLevel = level => {
  let s = 0;
  for (let l = 0; l < level; l++) s += xpToNext(l);
  return s;
};

/** Grau atual de uma escola pelo nível. */
export const tierOf = level => TIERS.reduce((t, x, i) => (level >= x.level ? i : t), 0);

/**
 * As magias liberadas com estes níveis (todas no campo livre). As das trevas só com `dark` (o vilão; no
 * campo livre vêm junto).
 */
export const unlocked = (levels, all = false, dark = all) => SPELLS.filter(s => (dark || !s.dark) && (all || (levels[s.school] ?? 0) >= spellLevel(s))).map(s => s.id);

export const TITLES = [
  { from: 0, n: 'Aprendiz' },
  { from: 40, n: 'Iniciado' },
  { from: 100, n: 'Bruxo' },
  { from: 180, n: 'Feiticeiro' },
  { from: 260, n: 'Mago' },
  { from: 340, n: 'Grão-Mago' },
  { from: 430, n: 'Arquimago' }
];
localize(TITLES);
export const titleFor = total => TITLES.reduce((t, x) => (total >= x.from ? x : t), TITLES[0]);
export const totalLevel = levels => SCHOOL_IDS.reduce((s, id) => s + (levels[id] ?? 0), 0);

/* experiência */
export const XP = {
  kill: 30, // vai para a escola da magia que derrubou
  win: 220, // dividida entre as escolas usadas
  match: 80,
  arenaScale: 1, // contra bots e multijogador
  sandbox: 0 // campo livre não dá experiência
};
