/**
 * Destruição do mundo: explosões que arrancam o que a força vence (com dano acumulado nos materiais
 * duros), lâminas que cortam ao longo de um plano, erosão da água forte, construção de voxels (muralha
 * conjurada) e a checagem de apoio: depois de cada mudança, o que ficou sem ligação com o chão (a
 * rocha-mãe, lá embaixo) se solta e vira um pedaço que cai (debris.js).
 *
 * Coordenadas em voxels (podem ser fracionárias). Quem chama converte de metros.
 */
import { AIR, BEDROCK, SOLID, HARD, CUT, WEAK, PLANT, LEAF, LOGS, MATERIALS, M, isWater } from '../config/materials.js';

const N6 = [
  [0, -1, 0],
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
  [0, 1, 0]
];
const SEARCH_LIMIT = 24000; // passou disso sem achar o chão: considera apoiado (grande demais para cair)
const MAX_BODY = 16000;
const LEAF_REACH = 6; // folha a mais que isso de um tronco não se segura

export function createDestruction(world, hooks = {}) {
  const damage = new Map(); // dano acumulado em voxels duros
  const seeds = new Set(); // vizinhos de voxels que sumiram (checar apoio)
  const shard = hooks.onRemoved || (() => {});

  /** Tira um voxel (vira ar, ou água se encostar em água). Devolve o material antigo ou 0. */
  function remove(x, y, z, cause = 'blast') {
    const m = world.get(x, y, z);
    if (!m || m === BEDROCK || isWater(m)) return 0;
    if (world.set(x, y, z, AIR) < 0) return 0;
    damage.delete(world.key(x, y, z));
    shard(x, y, z, m, cause);
    // planta em cima do voxel tirado cai junto
    const above = world.get(x, y + 1, z);
    if (PLANT[above]) world.set(x, y + 1, z, AIR);
    return m;
  }

  /**
   * Explosão em (cx, cy, cz), raio r (voxels), força `power` (compara com a dureza). O que não sai
   * acumula dano. Devolve a lista dos voxels arrancados [[x, y, z, m], …] (para estilhaços e fogo).
   */
  function explode(cx, cy, cz, r, power, opts = {}) {
    const out = [];
    const r2 = r * r;
    const x0 = Math.floor(cx - r),
      x1 = Math.ceil(cx + r),
      y0 = Math.floor(cy - r),
      y1 = Math.ceil(cy + r),
      z0 = Math.floor(cz - r),
      z1 = Math.ceil(cz + r);
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const dx = x + 0.5 - cx,
            dy = (y + 0.5 - cy) * (opts.flat ?? 1),
            dz = z + 0.5 - cz;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > r2) continue;
          const m = world.get(x, y, z);
          if (!m || m === BEDROCK || isWater(m)) continue;
          if (PLANT[m]) {
            remove(x, y, z, 'blast');
            continue;
          }
          // borda irregular: um pouco de ruído na força
          const k = 1 - d2 / r2;
          const jitter = 0.85 + 0.3 * (((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & 1023) / 1023;
          let force = power * (0.35 + 0.65 * k) * jitter;
          if (WEAK[m]) force *= 1.6;
          if (opts.only && !opts.only(m)) continue;
          const hard = HARD[m];
          if (force >= hard) {
            if (remove(x, y, z, opts.cause || 'blast')) out.push([x, y, z, m]);
          } else if (force > hard * 0.25) {
            const key = world.key(x, y, z);
            const acc = (damage.get(key) || 0) + force * 0.5;
            if (acc >= hard) {
              if (remove(x, y, z, opts.cause || 'blast')) out.push([x, y, z, m]);
            } else damage.set(key, acc);
          }
        }
    return out;
  }

  /**
   * Corte: uma lâmina varre o paralelogramo de `a` até `b` (centro da lâmina), com meia-largura no
   * vetor `half` (do centro até a ponta da lâmina). Tira o que tem resistência ao corte menor que
   * `power`; o que é duro demais segura a lâmina (devolve `blocked`). budget = quanto corte ela aguenta.
   */
  function cut(a, b, half, power, budget = Infinity) {
    const out = [];
    let blocked = null;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const hl = Math.hypot(half[0], half[1], half[2]);
    const steps = Math.max(1, Math.ceil(len / 0.4));
    const across = Math.max(1, Math.ceil(hl / 0.35));
    const seen = new Set();
    for (let s = 0; s <= steps && budget > 0; s++) {
      const t = s / steps;
      const px = a[0] + (b[0] - a[0]) * t,
        py = a[1] + (b[1] - a[1]) * t,
        pz = a[2] + (b[2] - a[2]) * t;
      for (let k = -across; k <= across; k++) {
        const u = k / across;
        const qx = px + half[0] * u,
          qy = py + half[1] * u,
          qz = pz + half[2] * u;
        const x = Math.floor(qx),
          y = Math.floor(qy),
          z = Math.floor(qz);
        const key = world.key(x, y, z);
        if (seen.has(key)) continue;
        seen.add(key);
        const m = world.get(x, y, z);
        if (!m || isWater(m) || m === BEDROCK) {
          if (m === BEDROCK && !blocked) blocked = [x, y, z];
          continue;
        }
        if (CUT[m] <= power) {
          if (remove(x, y, z, 'cut')) {
            out.push([x, y, z, m]);
            budget -= CUT[m];
          }
        } else if (!blocked && SOLID[m]) blocked = [x, y, z, m];
      }
    }
    return { removed: out, blocked, budget };
  }

  /** Erosão (água forte, terremoto): tira o que é mais mole que `power` numa esfera. */
  function erode(cx, cy, cz, r, power, cause = 'water') {
    return explode(cx, cy, cz, r, power, { cause, only: m => HARD[m] <= power * (WEAK[m] ? 2 : 1) });
  }

  /** Põe voxels de um material onde houver ar, água ou planta (muralha conjurada). */
  function build(list, m) {
    let n = 0;
    for (const [x, y, z] of list) {
      const cur = world.get(x, y, z);
      if (cur === AIR || PLANT[cur] || isWater(cur)) if (world.set(x, y, z, m) >= 0) n++;
    }
    return n;
  }

  /** Recebe as mudanças do mundo: o que deixou de ser sólido vira semente da checagem de apoio. */
  function noteChange(key, old) {
    if (!SOLID[old]) return;
    const [x, y, z] = world.unkey(key);
    if (SOLID[world.get(x, y, z)]) return;
    for (const [dx, dy, dz] of N6) {
      const nx = x + dx,
        ny = y + dy,
        nz = z + dz;
      if (SOLID[world.get(nx, ny, nz)] && world.get(nx, ny, nz) !== BEDROCK) seeds.add(world.key(nx, ny, nz));
    }
  }

  /**
   * Checa o apoio das sementes. Busca em profundidade que prefere descer (acha o chão rápido) e anda
   * só por material que segura peso (folha não segura: senão a copa de uma árvore seguraria a outra).
   * O que não chega na rocha-mãe sai do mundo e volta como lista de voxels soltos [{ voxels, min, max }],
   * com as folhas que ficaram sem tronco perto.
   */
  function checkSupport(maxSeeds = 400) {
    if (!seeds.size) return [];
    const loose = [];
    const anchored = new Set();
    const leafSeeds = [];
    const xyz = [0, 0, 0];
    let processed = 0;
    for (const seed of seeds) {
      seeds.delete(seed);
      if (++processed > maxSeeds) break;
      if (anchored.has(seed)) continue;
      world.unkey(seed, xyz);
      const sm = world.get(xyz[0], xyz[1], xyz[2]);
      if (!SOLID[sm]) continue;
      if (LEAF[sm]) {
        leafSeeds.push({ k: seed, owner: null });
        continue;
      }
      const seen = new Set([seed]);
      const stack = [seed];
      let found = false;
      while (stack.length) {
        const k = stack.pop();
        world.unkey(k, xyz);
        const x = xyz[0],
          y = xyz[1],
          z = xyz[2];
        if (y <= 0) {
          found = true;
          break;
        }
        // empilha "para cima" primeiro: o último (para baixo) sai antes
        for (let i = N6.length - 1; i >= 0; i--) {
          const nx = x + N6[i][0],
            ny = y + N6[i][1],
            nz = z + N6[i][2];
          const m = world.get(nx, ny, nz);
          const nk = world.key(nx, ny, nz);
          if (m === BEDROCK || anchored.has(nk)) {
            found = true;
            break;
          }
          if (!SOLID[m] || LEAF[m] || seen.has(nk)) continue;
          seen.add(nk);
          stack.push(nk);
        }
        if (found || seen.size > SEARCH_LIMIT) {
          found = true;
          break;
        }
      }
      if (found) {
        for (const k of seen) anchored.add(k);
        continue;
      }
      const group = { voxels: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
      for (const k of seen) {
        world.unkey(k, xyz);
        const m = world.get(xyz[0], xyz[1], xyz[2]);
        if (SOLID[m]) take(group, xyz[0], xyz[1], xyz[2], m);
      }
      if (group.voxels.length / 4 > MAX_BODY) continue;
      // as folhas encostadas vêm conferidas logo abaixo (já sem o tronco que saiu)
      for (let i = 0; i < group.voxels.length; i += 4) {
        world.set(group.voxels[i], group.voxels[i + 1], group.voxels[i + 2], AIR);
        clearPlant(group.voxels[i], group.voxels[i + 1] + 1, group.voxels[i + 2]);
      }
      for (let i = 0; i < group.voxels.length; i += 4)
        for (const [dx, dy, dz] of N6) {
          const x = group.voxels[i] + dx,
            y = group.voxels[i + 1] + dy,
            z = group.voxels[i + 2] + dz;
          if (LEAF[world.get(x, y, z)]) leafSeeds.push({ k: world.key(x, y, z), owner: group });
        }
      loose.push(group);
    }
    // folhas: junta as ligadas (por folha) às sementes; ficam as que estão a até LEAF_REACH passos
    // (por folha) de um tronco; o resto cai — junto com o tronco que saiu, se veio dele
    const leafDone = new Set();
    const PAD = 10;
    for (const { k: seed, owner } of leafSeeds) {
      if (leafDone.has(seed)) continue;
      // só olha uma caixa em volta (a copa de uma árvore cabe nela); a folha da borda da caixa conta
      // como presa (pode estar ligada a um tronco de fora)
      world.unkey(seed, xyz);
      const lo = owner ? [owner.min[0] - PAD, owner.min[1] - PAD, owner.min[2] - PAD] : [xyz[0] - PAD, xyz[1] - PAD, xyz[2] - PAD];
      const hi = owner ? [owner.max[0] + PAD, owner.max[1] + PAD, owner.max[2] + PAD] : [xyz[0] + PAD, xyz[1] + PAD, xyz[2] + PAD];
      const inBox = (x, y, z) => x >= lo[0] && y >= lo[1] && z >= lo[2] && x <= hi[0] && y <= hi[1] && z <= hi[2];
      const cand = [];
      const edgeHeld = [];
      const queue = [seed];
      leafDone.add(seed);
      while (queue.length) {
        const k = queue.pop();
        world.unkey(k, xyz);
        const x = xyz[0],
          y = xyz[1],
          z = xyz[2];
        if (!LEAF[world.get(x, y, z)]) continue;
        cand.push(k);
        for (const [dx, dy, dz] of N6) {
          if (!LEAF[world.get(x + dx, y + dy, z + dz)]) continue;
          if (!inBox(x + dx, y + dy, z + dz)) {
            edgeHeld.push(k);
            continue;
          }
          const nk = world.key(x + dx, y + dy, z + dz);
          if (leafDone.has(nk)) continue;
          leafDone.add(nk);
          queue.push(nk);
        }
      }
      if (!cand.length) continue;
      // busca em largura a partir das folhas que encostam num tronco
      const inCand = new Set(cand);
      const held = new Set(edgeHeld);
      let front = [...edgeHeld];
      for (const k of cand) {
        if (held.has(k)) continue;
        world.unkey(k, xyz);
        for (const [dx, dy, dz] of N6)
          if (LOGS[world.get(xyz[0] + dx, xyz[1] + dy, xyz[2] + dz)]) {
            held.add(k);
            front.push(k);
            break;
          }
      }
      for (let depth = 1; depth < LEAF_REACH && front.length; depth++) {
        const next = [];
        for (const k of front) {
          world.unkey(k, xyz);
          for (const [dx, dy, dz] of N6) {
            const nk = world.key(xyz[0] + dx, xyz[1] + dy, xyz[2] + dz);
            if (!inCand.has(nk) || held.has(nk)) continue;
            held.add(nk);
            next.push(nk);
          }
        }
        front = next;
      }
      const group = owner || { voxels: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
      let n = 0;
      for (const k of cand) {
        if (held.has(k)) continue;
        world.unkey(k, xyz);
        take(group, xyz[0], xyz[1], xyz[2], world.get(xyz[0], xyz[1], xyz[2]));
        world.set(xyz[0], xyz[1], xyz[2], AIR);
        n++;
      }
      if (n && !owner) loose.push(group);
    }
    return loose;
  }
  function take(group, x, y, z, m) {
    group.voxels.push(x, y, z, m);
    if (x < group.min[0]) group.min[0] = x;
    if (y < group.min[1]) group.min[1] = y;
    if (z < group.min[2]) group.min[2] = z;
    if (x > group.max[0]) group.max[0] = x;
    if (y > group.max[1]) group.max[1] = y;
    if (z > group.max[2]) group.max[2] = z;
  }
  function clearPlant(x, y, z) {
    if (PLANT[world.get(x, y, z)]) world.set(x, y, z, AIR);
  }

  /** Uma planta sem chão embaixo some (capim de cima de um bloco que caiu). */
  function plantCheck(x, y, z) {
    if (PLANT[world.get(x, y, z)] && !SOLID[world.get(x, y - 1, z)]) world.set(x, y, z, AIR);
  }

  return { remove, explode, cut, erode, build, noteChange, checkSupport, plantCheck, damage, seeds, pendingSeeds: () => seeds.size };
}

/** Densidade (massa por voxel, kg) para a física dos pedaços que caem. */
export const DENSITY = new Float32Array(256).fill(60);
for (const m of MATERIALS) {
  const k = m.key;
  DENSITY[m.id] = ['leaves', 'pine', 'autumn', 'bush', 'thatch', 'hay', 'clothRed', 'clothBlue', 'clothCream'].includes(k)
    ? 8
    : ['log', 'birch', 'planks', 'darkwood', 'char'].includes(k)
      ? 45
      : ['dirt', 'grass', 'sand', 'gravel', 'snow', 'burnt', 'path'].includes(k)
        ? 140
        : ['iron', 'gold'].includes(k)
          ? 400
          : 260;
}
void M;
