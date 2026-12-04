/**
 * Água que corre: a dos rios e lagos é fonte (nível 8, parada); a que escorre tem nível 7 a 1 (os ids
 * 241 a 247). A cada passo a água desce se puder; se não puder, espalha para os lados perdendo um nível;
 * a que fica sem nada alimentando (nenhum vizinho mais alto, nada em cima) vai baixando até sumir. Dois
 * vizinhos de fonte viram fonte também: uma cratera cavada na beira do rio enche até o nível do rio.
 *
 * As magias de água criam fontes que duram alguns segundos (`pour`). Só é atualizado o que está
 * "acordado" (perto de uma mudança), com limite por passo.
 */
import { AIR, PLANT, SOLID, FLOW0, WATER, isWater, waterLevel, VOXEL } from './materials.js';

const TICK = 0.12;
const BUDGET = 2500;
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1]
];

export function createWater(world, hooks = {}) {
  // voxel de 0,25 m: passos mais curtos (a água corre os mesmos metros por segundo)
  const S = Math.max(1, Math.round(0.5 / VOXEL));
  const TICK_S = TICK / S,
    BUDGET_S = BUDGET * S * S;
  let active = new Set();
  const temp = new Map(); // fonte passageira (magia): key → segundos restantes
  let acc = 0;
  const xyz = [0, 0, 0];
  const free = m => m === AIR || PLANT[m] === 1;

  function wakeAt(x, y, z) {
    active.add(world.key(x, y, z));
    for (const [dx, dz] of SIDES) active.add(world.key(x + dx, y, z + dz));
    active.add(world.key(x, y + 1, z));
    active.add(world.key(x, y - 1, z));
  }
  /** Mudou um voxel: acorda a água em volta (se houver). */
  function noteChange(key, old) {
    world.unkey(key, xyz);
    const x = xyz[0],
      y = xyz[1],
      z = xyz[2];
    if (isWater(old) || isWater(world.get(x, y, z)) || isWater(world.get(x, y + 1, z)) || SIDES.some(([dx, dz]) => isWater(world.get(x + dx, y, z + dz)))) wakeAt(x, y, z);
  }
  function setWater(x, y, z, m) {
    const cur = world.get(x, y, z);
    if (cur === m) return;
    if (PLANT[cur]) hooks.onPlant?.(x, y, z);
    world.set(x, y, z, m);
    wakeAt(x, y, z);
  }
  /** Despeja água (fonte passageira) num voxel livre, por `seconds`. */
  function pour(x, y, z, seconds = 3) {
    const cur = world.get(x, y, z);
    if (!free(cur) && !(isWater(cur) && cur !== WATER)) return false;
    world.set(x, y, z, WATER);
    temp.set(world.key(x, y, z), seconds);
    wakeAt(x, y, z);
    return true;
  }

  function update(x, y, z) {
    const m = world.get(x, y, z);
    if (!isWater(m)) return;
    const L = waterLevel(m);
    const below = world.get(x, y - 1, z);
    if (L < 8) {
      // apoio: água em cima ou um vizinho mais alto
      let support = isWater(world.get(x, y + 1, z));
      let sources = 0;
      for (const [dx, dz] of SIDES) {
        const n = world.get(x + dx, y, z + dz);
        if (isWater(n)) {
          const nl = waterLevel(n);
          if (nl > L) support = true;
          if (nl === 8) sources++;
        }
      }
      if (sources >= 2 && (SOLID[below] || below === WATER)) {
        setWater(x, y, z, WATER);
        return;
      }
      if (!support) {
        setWater(x, y, z, L > 1 ? FLOW0 + L - 1 : AIR);
        return;
      }
    }
    if (free(below)) {
      setWater(x, y - 1, z, FLOW0 + 7);
      return;
    }
    if (isWater(below) && waterLevel(below) < 7) {
      setWater(x, y - 1, z, FLOW0 + 7);
      return;
    }
    if (isWater(below) && L < 8) return; // escorrendo por cima de água: não espalha
    const next = L === 8 ? 7 : L - 1;
    if (next < 1) return;
    for (const [dx, dz] of SIDES) {
      const n = world.get(x + dx, y, z + dz);
      if (free(n)) setWater(x + dx, y, z + dz, FLOW0 + next);
      else if (isWater(n) && n !== WATER && waterLevel(n) < next) setWater(x + dx, y, z + dz, FLOW0 + next);
    }
  }

  function step(dt) {
    for (const [key, left] of temp) {
      const rest = left - dt;
      if (rest > 0) temp.set(key, rest);
      else {
        temp.delete(key);
        world.unkey(key, xyz);
        if (world.get(xyz[0], xyz[1], xyz[2]) === WATER) setWater(xyz[0], xyz[1], xyz[2], FLOW0 + 7);
      }
    }
    acc += dt;
    if (acc < TICK_S) return;
    acc = 0;
    if (!active.size) return;
    const list = active;
    active = new Set();
    let n = 0;
    for (const key of list) {
      if (n++ > BUDGET_S) {
        active.add(key); // sobrou: fica para o próximo passo
        continue;
      }
      world.unkey(key, xyz);
      update(xyz[0], xyz[1], xyz[2]);
    }
  }

  return { noteChange, pour, step, wakeAt, active: () => active.size, temp };
}
