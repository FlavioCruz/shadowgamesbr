/**
 * As rochas do mapa: posição, tipo (arenito perto do posto, obsidiana longe), tamanho, forma e o minério
 * dentro (2 ou 3 tipos, cada um com a sua massa e pureza). Geradas da semente: sempre o mesmo mapa. Rocha
 * quebrada some e, depois de um tempo, aparece outra no lugar (geração seguinte: outro minério); rocha que
 * estourou some de vez (e deixa uma cratera). O save guarda só as mexidas.
 */
import { createRng, pickWeighted, randomBetween } from '../../../shared/arcade/math.js';
import { WORLD, ROCKS, BASE } from '../config.js';
import { heightAt } from './terrain.js';

const SHAPES = 6; // formas diferentes por tipo de rocha (render/rockView.js)
const SPACING = 7; // m mínimos entre rochas
const GRID = 24;

/** O tipo de rocha sorteado a essa distância do posto. */
function kindAt(rng, d) {
  const weights = {};
  for (const band of WORLD.bands) if (d >= band.from && d <= band.to) weights[band.kind] = band.weight;
  return pickWeighted(rng, Object.keys(weights).length ? weights : { arenito: 1 });
}

/** O minério dentro de uma rocha (sempre o mesmo para o mesmo id e geração). */
export function rollContent(rock) {
  const def = ROCKS[rock.kind],
    rng = createRng(rock.id * 7919 + rock.gen * 104729 + WORLD.seed),
    kinds = Object.keys(def.ores),
    count = Math.min(kinds.length, rng() < 0.45 ? 3 : 2),
    chosen = [];
  const weights = { ...def.ores };
  for (let i = 0; i < count; i++) {
    const ore = pickWeighted(rng, weights);
    delete weights[ore];
    chosen.push(ore);
  }
  const total = randomBetween(rng, def.yield[0], def.yield[1]) * rock.size,
    shares = chosen.map(() => 0.4 + rng()),
    sum = shares.reduce((a, b) => a + b, 0);
  return chosen.map((ore, i) => ({ ore, kg: (total * shares[i]) / sum, purity: randomBetween(rng, def.purity[0], def.purity[1]) })).sort((a, b) => b.kg - a.kg);
}

/** Gera as rochas (puro): espalhadas com espaço entre elas, fora do posto e das bordas. */
export function generateRocks(seed = WORLD.seed) {
  const rng = createRng(seed),
    rocks = [];
  let tries = 0;
  while (rocks.length < WORLD.rocks && tries++ < WORLD.rocks * 40) {
    const angle = rng() * Math.PI * 2,
      d = Math.pow(rng(), 0.8) * (WORLD.radius - 30), // mais rochas perto do posto do que longe
      x = BASE.x + Math.cos(angle) * d,
      z = BASE.z + Math.sin(angle) * d;
    if (d < WORLD.minFromBase || rocks.some(r => (r.x - x) ** 2 + (r.z - z) ** 2 < SPACING * SPACING)) continue;
    const kind = kindAt(rng, d),
      def = ROCKS[kind];
    rocks.push({
      id: rocks.length,
      kind,
      x,
      z,
      size: randomBetween(rng, def.size[0], def.size[1]),
      yaw: rng() * Math.PI * 2,
      shape: Math.floor(rng() * SHAPES),
      phase: rng() * Math.PI * 2,
      gen: 0,
      minedAt: 0,
      kept: 1, // fração do minério que sobrou (a sobrecarga queima o resto)
      gone: false // estourou: não volta mais
    });
  }
  // as três primeiras perto de onde se começa: dá para minerar sem andar muito
  const starters = [
    [0.3, 17.5, 'arenito'], // bem na frente de quem começa, ao alcance do laser
    [-4.5, 21, 'hematita'], // ferro (os parafusos da primeira ordem)
    [4.5, 22.5, 'malaquita'] // cobre (os fios da segunda)
  ];
  starters.forEach(([x, z, kind], i) => Object.assign(rocks[i], { x, z, kind, size: 0.95 + i * 0.12 }));
  for (const rock of rocks) rock.content = rollContent(rock);
  return rocks;
}

export const SHAPE_COUNT = SHAPES;
/** Centro da rocha (meio enterrada no chão). */
export const rockCenter = rock => ({ x: rock.x, y: heightAt(rock.x, rock.z) + rock.size * 0.45, z: rock.z });

export function createRockField(seed = WORLD.seed) {
  const rocks = generateRocks(seed),
    grid = new Map(),
    key = (x, z) => `${Math.floor(x / GRID)},${Math.floor(z / GRID)}`;
  for (const rock of rocks) {
    const k = key(rock.x, rock.z);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(rock);
  }
  let version = 0; // muda quando uma rocha some ou volta (o desenho refaz as listas)

  /** Rochas a até `radius` m de (x, z) (inclusive as quebradas). */
  function near(x, z, radius) {
    const found = [],
      span = Math.ceil(radius / GRID),
      ci = Math.floor(x / GRID),
      cj = Math.floor(z / GRID);
    for (let i = ci - span; i <= ci + span; i++)
      for (let j = cj - span; j <= cj + span; j++) for (const rock of grid.get(`${i},${j}`) || []) if ((rock.x - x) ** 2 + (rock.z - z) ** 2 <= radius * radius) found.push(rock);
    return found;
  }

  /** A rocha (inteira) que o raio acerta primeiro, até maxDistance: { rock, distance, point }. */
  function pick(origin, direction, maxDistance) {
    let best = null;
    for (const rock of near(origin.x, origin.z, maxDistance + 3)) {
      if (rock.minedAt) continue;
      const c = rockCenter(rock),
        hit = raySphere(origin, direction, c, rock.size * 0.95);
      if (hit !== null && hit <= maxDistance && (!best || hit < best.distance)) best = { rock, distance: hit };
    }
    if (best) best.point = { x: origin.x + direction.x * best.distance, y: origin.y + direction.y * best.distance, z: origin.z + direction.z * best.distance };
    return best;
  }

  /** A rocha quebrou: some até a próxima aparecer (respawn em s). */
  function mine(rock, now, respawn = WORLD.respawn[0]) {
    rock.minedAt = now;
    rock.respawnAt = now + respawn * 1000;
    version++;
  }
  /** A rocha estourou: some de vez. */
  function destroy(rock, now) {
    rock.minedAt = now;
    rock.respawnAt = Infinity;
    rock.gone = true;
    version++;
  }
  /** Rochas quebradas cujo tempo passou voltam (geração seguinte: outro minério). */
  function regrow(now) {
    for (const rock of rocks)
      if (rock.minedAt && !rock.gone && now >= rock.respawnAt) {
        rock.minedAt = 0;
        rock.gen++;
        rock.kept = 1;
        rock.content = rollContent(rock);
        version++;
      }
  }

  return {
    rocks,
    near,
    pick,
    mine,
    destroy,
    regrow,
    get version() {
      return version;
    },
    /** Só as mexidas: [id, geração, quando quebrou, quando volta, estourou, minério que sobrou] (para o save). */
    exportChanges: () =>
      rocks.filter(r => r.gen || r.minedAt || r.kept < 1).map(r => [r.id, r.gen, r.minedAt, r.gone ? 0 : r.respawnAt || 0, r.gone ? 1 : 0, Math.round(r.kept * 1000) / 1000]),
    importChanges(list) {
      for (const [id, gen, minedAt, respawnAt, gone = 0, kept = 1] of Array.isArray(list) ? list : []) {
        const rock = rocks[id];
        if (!rock) continue;
        rock.gen = Math.max(0, Math.floor(+gen || 0));
        rock.minedAt = +minedAt || 0;
        rock.gone = !!gone;
        rock.respawnAt = rock.gone ? Infinity : +respawnAt || 0;
        rock.kept = Math.min(1, Math.max(0, Number.isFinite(+kept) ? +kept : 1));
        rock.content = rollContent(rock);
      }
      version++;
    }
  };
}

/** Distância ao longo do raio (direção de comprimento 1) até a esfera, ou null. */
export function raySphere(origin, direction, center, radius) {
  const ox = origin.x - center.x,
    oy = origin.y - center.y,
    oz = origin.z - center.z,
    b = ox * direction.x + oy * direction.y + oz * direction.z,
    c = ox * ox + oy * oy + oz * oz - radius * radius,
    disc = b * b - c;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  let t = -b - root;
  if (t < 0) t = -b + root;
  return t >= 0 ? t : null;
}
