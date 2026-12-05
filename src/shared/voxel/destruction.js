/**
 * Destruição do mundo: explosões que arrancam o que a força vence (com dano acumulado nos materiais
 * duros), lâminas que cortam ao longo de um plano, erosão da água forte, construção de voxels (muralha
 * conjurada) e a checagem de apoio: depois de cada mudança, o que ficou sem ligação com o chão (a
 * rocha-mãe, lá embaixo) se solta e vira um pedaço que cai (debris.js).
 *
 * Coordenadas em voxels (podem ser fracionárias). Quem chama converte de metros.
 */
import { AIR, BEDROCK, SOLID, HARD, CUT, WEAK, PLANT, LEAF, LOGS, MATERIALS, M, isWater, VOXEL } from './materials.js';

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
  // limites em voxels, na escala do mundo (voxel de 0,25 m: 8× mais voxels no mesmo volume). Abaixo de
  // 0,25 m o volume cresce só com a área (S² · 2): a busca de apoio não trava o quadro, e o que é grande
  // demais (castelo inteiro) fica de pé em vez de virar um pedaço de um milhão de voxels
  const S = Math.max(1, Math.round(0.5 / VOXEL));
  const VOL = S * S * Math.min(S, 2);
  const SEARCH_LIMIT_S = SEARCH_LIMIT * VOL,
    MAX_BODY_S = MAX_BODY * VOL,
    LEAF_REACH_S = LEAF_REACH * S;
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
  function checkSupport(maxSeeds = 400 * S * S) {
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
        if (found || seen.size > SEARCH_LIMIT_S) {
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
      if (group.voxels.length / 4 > MAX_BODY_S) {
        // grande demais para cair: fica de pé (e não é procurado de novo a partir de cada semente vizinha)
        for (const k of seen) anchored.add(k);
        continue;
      }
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
    // (por folha) de um tronco; o resto cai — junto com o tronco que saiu, se veio dele.
    // Cada busca só olha uma caixa em volta (a copa de uma árvore cabe nela) e marca as folhas num
    // array da caixa (com voxel fino uma copa tem dezenas de milhares de folhas: Set seria lento).
    const PAD = 10 * S;
    const floods = [];
    const cand = [],
      stack = [];
    let front = [],
      next = [];
    for (const { k: seed, owner } of leafSeeds) {
      world.unkey(seed, xyz);
      const sx = xyz[0],
        sy = xyz[1],
        sz = xyz[2];
      if (!LEAF[world.get(sx, sy, sz)]) continue;
      let done = false;
      for (const f of floods) {
        const i = f.idx(sx, sy, sz);
        if (i >= 0 && f.mark[i]) {
          done = true;
          break;
        }
      }
      if (done) continue;
      const lx = (owner ? owner.min[0] : sx) - PAD,
        ly = (owner ? owner.min[1] : sy) - PAD,
        lz = (owner ? owner.min[2] : sz) - PAD;
      const bw = (owner ? owner.max[0] : sx) + PAD - lx + 1,
        bh = (owner ? owner.max[1] : sy) + PAD - ly + 1,
        bd = (owner ? owner.max[2] : sz) + PAD - lz + 1;
      const mark = new Uint8Array(bw * bh * bd); // 1 folha da busca, 2 presa
      const idx = (x, y, z) => {
        const a = x - lx,
          b = y - ly,
          c = z - lz;
        return a < 0 || b < 0 || c < 0 || a >= bw || b >= bh || c >= bd ? -1 : a + bw * (c + bd * b);
      };
      floods.push({ idx, mark });
      // junta as folhas ligadas; a folha da borda da caixa conta como presa (pode estar ligada a um
      // tronco de fora)
      cand.length = 0;
      stack.length = 0;
      front.length = 0;
      mark[idx(sx, sy, sz)] = 1;
      stack.push(sx, sy, sz);
      while (stack.length) {
        const z = stack.pop(),
          y = stack.pop(),
          x = stack.pop();
        cand.push(x, y, z);
        let edge = false,
          log = false;
        for (const [dx, dy, dz] of N6) {
          const m = world.get(x + dx, y + dy, z + dz);
          if (LOGS[m]) log = true;
          if (!LEAF[m]) continue;
          const i = idx(x + dx, y + dy, z + dz);
          if (i < 0) {
            edge = true;
            continue;
          }
          if (mark[i]) continue;
          mark[i] = 1;
          stack.push(x + dx, y + dy, z + dz);
        }
        if (edge || log) front.push(x, y, z);
      }
      // busca em largura a partir das folhas que encostam num tronco (ou na borda da caixa)
      for (let i = 0; i < front.length; i += 3) mark[idx(front[i], front[i + 1], front[i + 2])] = 2;
      for (let depth = 1; depth < LEAF_REACH_S && front.length; depth++) {
        next.length = 0;
        for (let i = 0; i < front.length; i += 3)
          for (const [dx, dy, dz] of N6) {
            const x = front[i] + dx,
              y = front[i + 1] + dy,
              z = front[i + 2] + dz;
            const j = idx(x, y, z);
            if (j < 0 || mark[j] !== 1) continue;
            mark[j] = 2;
            next.push(x, y, z);
          }
        [front, next] = [next, front];
      }
      const group = owner || { voxels: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
      let n = 0;
      for (let i = 0; i < cand.length; i += 3) {
        const x = cand[i],
          y = cand[i + 1],
          z = cand[i + 2];
        if (mark[idx(x, y, z)] === 2) continue;
        take(group, x, y, z, world.get(x, y, z));
        world.set(x, y, z, AIR);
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
