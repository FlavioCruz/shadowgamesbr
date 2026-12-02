/**
 * A floresta: cada árvore com posição, espécie, tamanho, madeira (kg) e, se foi derrubada, quando caiu.
 * Árvore derrubada vira toco, depois muda, e cresce de novo até adulta (REGROW): a floresta não acaba.
 * Gerada da semente (sempre a mesma floresta); o save guarda só as árvores mexidas. Umas poucas são
 * douradas (GOLDEN): derrubar uma dá um prêmio.
 */
import { createRng, pickWeighted, randomBetween } from '../../../shared/arcade/math.js';
import { fbm } from '../../../shared/noise.js';
import { WORLD, SPECIES, REGROW, STARTERS, GOLDEN } from '../config.js';

const GRID = 16; // m por célula do índice espacial
const DENSITY_SCALE = 90; // tamanho das manchas mais e menos densas
const MIN_GROWTH_TO_CUT = 1; // só árvore adulta pode ser cortada

const cellKey = (x, z) => `${Math.floor(x / GRID)},${Math.floor(z / GRID)}`;

/** Número de 0 a 1 que só depende do id (as douradas não mexem no sorteio do resto da floresta). */
function hash01(n) {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Árvore dourada: rara, sempre a mesma, nunca uma das três do começo. */
export const isGolden = (id, seed = WORLD.seed) => id >= STARTERS.length && hash01(id * 31 + seed) < GOLDEN.chance;

/** Gera as árvores (puro): uma por célula da grade, pulando a clareira e as manchas ralas. */
export function generateTrees(seed = WORLD.seed) {
  const rng = createRng(seed),
    trees = [],
    weights = Object.fromEntries(Object.entries(SPECIES).map(([id, s]) => [id, s.weight]));
  const add = (x, z, kind, scale) => {
    const species = SPECIES[kind],
      maxWood = Math.round(species.wood * scale ** 3);
    const id = trees.length;
    trees.push({ id, x, z, kind, scale, yaw: rng() * Math.PI * 2, r: species.r * scale, maxWood, wood: maxWood, felledAt: 0, golden: isGolden(id, seed) });
  };
  for (const [x, z, kind] of STARTERS) add(x, z, kind, 1);
  const cells = Math.ceil(WORLD.radius / WORLD.cell);
  for (let i = -cells; i <= cells; i++)
    for (let j = -cells; j <= cells; j++) {
      const x = (i + randomBetween(rng, 0.15, 0.85)) * WORLD.cell,
        z = (j + randomBetween(rng, 0.15, 0.85)) * WORLD.cell,
        d = Math.hypot(x, z),
        density = 0.55 + 0.45 * fbm(x / DENSITY_SCALE + seed, z / DENSITY_SCALE, 2),
        roll = rng(),
        kind = pickWeighted(rng, weights),
        scale = randomBetween(rng, 0.8, 1.25);
      if (d < WORLD.clearing || d > WORLD.radius - 15 || roll > density) continue;
      add(x, z, kind, scale);
    }
  return trees;
}

/** Quanto a árvore cresceu: 0 = toco, entre 0 e 1 = muda crescendo, 1 = adulta. */
export function growthOf(tree, now) {
  if (!tree.felledAt) return 1;
  const seconds = (now - tree.felledAt) / 1000;
  if (seconds < REGROW.stump) return 0;
  return Math.min(1, (seconds - REGROW.stump) / REGROW.grow);
}

export function createForest(seed = WORLD.seed) {
  const trees = generateTrees(seed),
    grid = new Map();
  for (const tree of trees) {
    const key = cellKey(tree.x, tree.z);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(tree);
  }
  let version = 0; // muda quando uma árvore começa a ser cortada, cai ou cresce de novo (o desenho refaz as listas)

  /** Árvores a até `radius` m de (x, z). */
  function near(x, z, radius) {
    const found = [],
      span = Math.ceil(radius / GRID),
      ci = Math.floor(x / GRID),
      cj = Math.floor(z / GRID);
    for (let i = ci - span; i <= ci + span; i++)
      for (let j = cj - span; j <= cj + span; j++)
        for (const tree of grid.get(`${i},${j}`) || []) if ((tree.x - x) ** 2 + (tree.z - z) ** 2 <= radius * radius) found.push(tree);
    return found;
  }

  /**
   * O tronco de árvore adulta que o raio (origem, direção normalizada) acerta primeiro, até `maxDistance`.
   * groundAt(x, z) dá a altura do chão (o tronco vai do chão até a copa).
   */
  function pick(origin, direction, maxDistance, groundAt, now) {
    let best = null;
    for (const tree of near(origin.x, origin.z, maxDistance + 3)) {
      if (growthOf(tree, now) < MIN_GROWTH_TO_CUT) continue;
      const hit = rayTrunk(origin, direction, tree, groundAt(tree.x, tree.z));
      if (hit !== null && hit <= maxDistance && (!best || hit < best.distance)) best = { tree, distance: hit };
    }
    return best;
  }

  /** Tira até `kg` de madeira da árvore; devolve quanto tirou. Se acabou, ela cai (vira toco). */
  function take(tree, kg, now) {
    const taken = Math.min(kg, tree.wood),
      untouched = tree.wood === tree.maxWood;
    tree.wood -= taken;
    if (tree.wood <= 1e-9) fell(tree, now);
    if (untouched || tree.felledAt) version++;
    return taken;
  }
  /** A árvore inteira de uma vez (veículos); devolve a madeira dela. */
  function uproot(tree, now) {
    const wood = tree.wood;
    fell(tree, now);
    version++;
    return wood;
  }
  function fell(tree, now) {
    tree.wood = 0;
    tree.felledAt = now;
  }

  /** Árvores que terminaram de crescer voltam a ser adultas com a madeira cheia. */
  function regrow(now) {
    for (const tree of trees)
      if (tree.felledAt && growthOf(tree, now) >= 1) {
        tree.felledAt = 0;
        tree.wood = tree.maxWood;
        version++;
      }
  }

  return {
    trees,
    near,
    pick,
    take,
    uproot,
    regrow,
    get version() {
      return version;
    },
    /** Só as árvores mexidas: [id, madeira, quando caiu] (para o save). */
    exportChanges: () => trees.filter(t => t.felledAt || t.wood < t.maxWood).map(t => [t.id, Math.round(t.wood * 1000) / 1000, t.felledAt]),
    importChanges(list) {
      for (const [id, wood, felledAt] of Array.isArray(list) ? list : []) {
        const tree = trees[id];
        if (!tree) continue;
        tree.wood = Math.max(0, Math.min(tree.maxWood, +wood || 0));
        tree.felledAt = +felledAt || 0;
      }
      version++;
    }
  };
}

/** Distância ao longo do raio até o tronco (cilindro vertical do chão até a copa), ou null. */
export function rayTrunk(origin, direction, tree, ground) {
  const reach = tree.r * 1.3, // um pouco mais largo que o tronco: mirar fica fácil
    px = origin.x - tree.x,
    pz = origin.z - tree.z,
    a = direction.x ** 2 + direction.z ** 2,
    b = 2 * (px * direction.x + pz * direction.z),
    c = px * px + pz * pz - reach * reach;
  if (a < 1e-9) return null;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  let t = (-b - root) / (2 * a);
  if (t < 0) t = (-b + root) / (2 * a); // começando dentro do tronco
  if (t < 0) return null;
  const y = origin.y + direction.y * t,
    top = ground + SPECIES[tree.kind].height * tree.scale * 0.85;
  return y >= ground - 0.2 && y <= top ? t : null;
}
