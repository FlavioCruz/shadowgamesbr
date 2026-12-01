/**
 * O cânion: uma fenda que sobe sem fim, feita de seções. Cada seção é gerada da semente e do número dela,
 * então sai sempre igual (dá para decorar o caminho, como nos cartuchos antigos).
 *
 * A cada SEGMENT unidades há uma borda com o canal livre: centro, largura e, às vezes, uma ilha no meio.
 * y cresce para baixo (como na tela) e o jogo avança para cima: a borda k fica em y = -k · SEGMENT.
 * Entre duas bordas as paredes são retas.
 */
import { clamp, lerp, createRng, randomBetween, randomInt, chance, pickWeighted } from '../../shared/arcade/math.js';
import { CANYON, SECTION_EDGES, GATE_EDGE, SEGMENT, VIEW, DEPOT, SPAWN, FOES } from './config.js';

const approach = (value, target, step) => value + clamp(target - value, -step, step);
/** Dificuldade da seção, de 0 (primeira) a 1. */
export const difficulty = section => clamp(section / CANYON.hardAt, 0, 1);
export const edgeY = k => -k * SEGMENT;
export const sectionOfEdge = k => Math.floor(k / SECTION_EDGES);

/** Gera as bordas e o que nasce numa seção. */
export function generateSection(index, seed = CANYON.seed) {
  const rng = createRng(seed * 7919 + index * 104729 + 1),
    level = difficulty(index);
  const edges = carveEdges(rng, level);
  return { edges, spawns: placeSpawns(rng, index, level, edges) };
}

function carveEdges(rng, level) {
  const narrowest = lerp(CANYON.narrowest[0], CANYON.narrowest[1], level),
    widest = lerp(CANYON.widest[0], CANYON.widest[1], level),
    steerFrom = SECTION_EDGES - CANYON.calmEndEdges - CANYON.steerEdges;
  const edges = [];
  let center = CANYON.center,
    width = CANYON.calmWidth,
    target = { center, width },
    hold = 0,
    island = { half: 0, target: 0, left: 0 };

  for (let k = 0; k < SECTION_EDGES; k++) {
    const calm = k < CANYON.calmStartEdges || k >= steerFrom;
    if (calm) target = { center: CANYON.center, width: CANYON.calmWidth };
    else if (--hold <= 0) {
      hold = randomInt(rng, 3, 7);
      target = randomChannel(rng, narrowest, widest);
    }
    if (island.left > 0 || island.half > 0) target.width = Math.max(target.width, CANYON.islandMinWidth);
    center = approach(center, target.center, CANYON.centerStep);
    width = approach(width, target.width, CANYON.widthStep);
    const room = VIEW.width / 2 - width / 2 - CANYON.wallMargin;
    center = clamp(center, CANYON.center - room, CANYON.center + room);
    if (k >= SECTION_EDGES - CANYON.calmEndEdges) [center, width] = [CANYON.center, CANYON.calmWidth];

    // a ilha precisa sumir antes da volta ao meio (a barreira e o lugar de renascer são um canal só)
    island = growIsland(rng, island, { width, level, canStart: k >= CANYON.firstIslandEdge && k < steerFrom - 8, mustEnd: k >= steerFrom - 4 });
    edges.push({ center, width, islandHalf: Math.min(island.half, Math.max(0, width / 2 - CANYON.minPassage)) });
  }
  return edges;
}

function randomChannel(rng, narrowest, widest) {
  const width = randomBetween(rng, narrowest, widest),
    room = VIEW.width / 2 - width / 2 - CANYON.wallMargin;
  return { width, center: CANYON.center + randomBetween(rng, -room, room) };
}

/** A ilha nasce pontuda, engorda até o tamanho escolhido, dura algumas bordas e afina de novo. */
function growIsland(rng, island, { width, level, canStart, mustEnd }) {
  const next = { ...island };
  if (mustEnd) next.left = 0;
  if (next.half === 0 && next.left === 0 && canStart && width >= CANYON.islandMinWidth && chance(rng, lerp(CANYON.islandChance[0], CANYON.islandChance[1], level))) {
    next.target = Math.min(width / 2 - CANYON.minPassage, randomBetween(rng, CANYON.islandHalf[0], CANYON.islandHalf[1]));
    next.left = randomInt(rng, 5, 10);
  }
  if (next.left > 0) {
    next.left--;
    next.half = approach(next.half, next.target, CANYON.islandStep);
  } else next.half = approach(next.half, 0, CANYON.islandStep);
  return next;
}

/** Inimigos, depósitos de combustível e a barreira pirata no fim da seção. */
function placeSpawns(rng, section, level, edges) {
  const spawns = [{ kind: 'gate', k: GATE_EDGE }],
    enemyChance = lerp(SPAWN.chance[0], SPAWN.chance[1], level);
  let nextDepot = CANYON.calmStartEdges + randomInt(rng, 2, 5);
  for (let k = CANYON.calmStartEdges + 2; k < GATE_EDGE - 3; k++) {
    if (k === nextDepot) {
      spawns.push({ kind: 'depot', k, x: spotInChannel(rng, edges[k], DEPOT.radius) });
      nextDepot += randomInt(rng, DEPOT.every[0], DEPOT.every[1] + Math.round(level * 3));
      continue;
    }
    if (!chance(rng, enemyChance)) continue;
    const kind = pickWeighted(rng, enemyWeights(section, level));
    if (kind === 'lamina') spawns.push({ kind, k, x: 0, dir: chance(rng, 0.5) ? 1 : -1 });
    else spawns.push({ kind, k, x: spotInChannel(rng, edges[k], FOES[kind].radius), dir: chance(rng, 0.5) ? 1 : -1 });
  }
  return spawns;
}

const enemyWeights = (section, level) => ({
  saqueador: 3,
  caveira: 2 + level * 2,
  lamina: section >= SPAWN.firstLaminaSection ? 1 + level * 3 : 0,
  ceifador: section >= SPAWN.firstCeifadorSection ? level * 3 : 0
});

/** Um x livre na borda (num dos lados da ilha, se houver), sem encostar na parede. */
function spotInChannel(rng, edge, radius) {
  const passages = passagesOf(edge).filter(([left, right]) => right - left > radius * 2 + 12),
    [left, right] = passages[Math.floor(rng() * passages.length)];
  return randomBetween(rng, left + radius + 6, right - radius - 6);
}

/** Os trechos livres de uma borda: [[esquerda, direita], …] (dois, quando há ilha). */
export function passagesOf({ center, width, islandHalf }) {
  const left = center - width / 2,
    right = center + width / 2;
  if (islandHalf < 1) return [[left, right]];
  return [
    [left, center - islandHalf],
    [center + islandHalf, right]
  ];
}

/** O cânion inteiro, com as seções geradas sob demanda. */
export function createCanyon(seed = CANYON.seed) {
  const sections = new Map();

  function section(index) {
    if (!sections.has(index)) {
      sections.set(index, generateSection(index, seed));
      for (const old of sections.keys()) if (Math.abs(old - index) > 3) sections.delete(old);
    }
    return sections.get(index);
  }
  /** Borda k (antes da primeira borda, o canal continua igual a ela). */
  function edge(k) {
    const index = Math.max(0, k),
      sectionIndex = sectionOfEdge(index);
    return section(sectionIndex).edges[index - sectionIndex * SECTION_EDGES];
  }

  /** O canal na altura y (paredes interpoladas entre as duas bordas vizinhas). */
  function channelAt(y) {
    const position = Math.max(0, -y / SEGMENT),
      k = Math.floor(position),
      t = position - k,
      a = edge(k),
      b = edge(k + 1);
    return { center: lerp(a.center, b.center, t), width: lerp(a.width, b.width, t), islandHalf: lerp(a.islandHalf, b.islandHalf, t) };
  }

  return {
    section,
    edge,
    channelAt,
    /** (x, y) está dentro de parede ou ilha? */
    isWall(x, y) {
      return !passagesOf(channelAt(y)).some(([left, right]) => x >= left && x <= right);
    },
    passagesAt: y => passagesOf(channelAt(y))
  };
}
