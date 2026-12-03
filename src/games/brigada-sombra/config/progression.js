/**
 * Especialização: cada classe sobe do nível 1 ao 50 com a experiência (XP) ganha jogando com ela. Os
 * níveis liberam armas melhores, equipamentos, vantagens, degraus da habilidade e pinturas, sempre na
 * mesma ordem para todas as classes (SCHEDULE); as armas principais são as da classe.
 */
import { CLASSES, CLASS_IDS, PAINTS } from './classes.js';
import { SECONDARIES, EQUIPMENT, PERK_IDS } from './weapons.js';

export const MAX_LEVEL = 50;
/** XP para ir do nível `level` ao seguinte. Total até o 50: ~125 mil. */
export const xpToNext = level => 300 + 90 * level;

/** Nível, XP dentro do nível e quanto falta, para um total de XP. */
export function levelInfo(xp) {
  let level = 1,
    rest = Math.max(0, Math.floor(+xp || 0));
  while (level < MAX_LEVEL && rest >= xpToNext(level)) {
    rest -= xpToNext(level);
    level++;
  }
  return { level, into: level >= MAX_LEVEL ? 0 : rest, need: level >= MAX_LEVEL ? 0 : xpToNext(level), max: level >= MAX_LEVEL };
}
/** XP total para chegar ao nível. */
export const xpForLevel = level => {
  let sum = 0;
  for (let l = 1; l < Math.min(level, MAX_LEVEL); l++) sum += xpToNext(l);
  return sum;
};

/** [nível, tipo, índice na lista do tipo]. */
export const SCHEDULE = [
  [1, 'primary', 0],
  [1, 'secondary', 0],
  [1, 'equipment', 0],
  [2, 'perk', 0],
  [4, 'primary', 1],
  [6, 'equipment', 1],
  [8, 'secondary', 1],
  [10, 'ability', 1],
  [12, 'perk', 1],
  [14, 'primary', 2],
  [16, 'equipment', 2],
  [18, 'secondary', 2],
  [20, 'paint', 1],
  [22, 'perk', 2],
  [24, 'primary', 3],
  [26, 'equipment', 3],
  [28, 'secondary', 3],
  [30, 'ability', 2],
  [32, 'perk', 3],
  [34, 'primary', 4],
  [36, 'equipment', 4],
  [38, 'secondary', 4],
  [40, 'paint', 2],
  [42, 'perk', 4],
  [44, 'ability', 3],
  [46, 'paint', 3],
  [50, 'primary', 5],
  [50, 'paint', 4]
];

/** O item de uma linha do cronograma, para a classe: { level, type, id }. */
function itemOf(cls, [level, type, index]) {
  const id =
    type === 'primary'
      ? CLASSES[cls].primaries[index]
      : type === 'secondary'
        ? SECONDARIES[index]
        : type === 'equipment'
          ? EQUIPMENT[index]
          : type === 'perk'
            ? PERK_IDS[index]
            : index; // ability (degrau) e paint (índice da pintura)
  return { level, type, id };
}
/** Tudo o que a classe libera, nível por nível. */
export const unlockList = cls => SCHEDULE.map(row => itemOf(cls, row));

/** O que a classe tem liberado no nível: listas por tipo, o degrau da habilidade e as pinturas. */
export function unlockedAt(cls, level) {
  const out = { primary: [], secondary: [], equipment: [], perk: [], paint: [0], ability: 0 };
  for (const item of unlockList(cls)) {
    if (item.level > level) continue;
    if (item.type === 'ability') out.ability = Math.max(out.ability, item.id);
    else out[item.type].push(item.id);
  }
  return out;
}
/** Os próximos desbloqueios depois do nível (para mostrar "falta pouco"). */
export const nextUnlocks = (cls, level, count = 3) => unlockList(cls).filter(item => item.level > level).slice(0, count);

/** Kit inicial: as primeiras armas, sem vantagem. */
export const defaultKit = cls => ({ p: CLASSES[cls].primaries[0], s: SECONDARIES[0], e: EQUIPMENT[0], k: null });
export const KITS_PER_CLASS = 3;

/** Corrige um kit (de um save velho ou com item ainda bloqueado) para o nível da classe. */
export function sanitizeKit(cls, level, kit) {
  const open = unlockedAt(cls, level),
    base = defaultKit(cls),
    pick = (id, list, fallback) => (list.includes(id) ? id : fallback);
  return {
    p: pick(kit?.p, open.primary, base.p),
    s: pick(kit?.s, open.secondary, base.s),
    e: pick(kit?.e, open.equipment, base.e),
    k: kit?.k && open.perk.includes(kit.k) ? kit.k : null
  };
}
export const paintAllowed = (cls, level, index) => unlockedAt(cls, level).paint.includes(index) && !!PAINTS[index];

/* ---------- XP ganho ---------- */
export const XP = {
  kill: 100,
  assist: 40,
  headshot: 20,
  matchEnd: 200,
  win: 300,
  missionFirst: 900,
  mission: 350,
  enemy: 25, // cada inimigo da história
  boss: 400
};
export { CLASS_IDS };
