/**
 * A etapa: um relevo de morros (mapa de alturas) e uma estrada de terra que o atravessa, gerada da
 * semente. A estrada é uma curva suave (Catmull-Rom fechada nos circuitos, aberta nas especiais) que o
 * terreno acompanha: em volta dela o chão é aplainado e inclinado como uma pista de rali. Ao longo dela:
 * trechos de lama, cascalho, uma travessia de riacho (água rasa), saltos nas cristas e os portões de
 * controle. Fora dela: grama, pedras e árvores (que batem).
 *
 * Tudo em metros; y para cima. Sem desenho (os testes rodam no Node).
 */
import { makeRng, makeNoise2, clamp, smoothstep, lerp } from '../../../shared/voxel/noise.js';

export const SURF = { terra: 0, lama: 1, cascalho: 2, grama: 3, agua: 4, asfalto: 5 };
/**
 * Como cada piso segura o pneu (o carro lê daqui). grip = atrito de pico; slide = quanto sobra dele com o
 * pneu escorregando (piso solto: a terra rola embaixo do pneu e a derrapagem se mantém); lat = rigidez de
 * curva (piso solto deforma antes de segurar); drag = resistência ao rolar; sink = quanto o pneu afunda
 * (m, com o peso do carro); bump = trepidação (pedrinhas, costelas da terra).
 */
export const GRIP = [
  { grip: 1.0, slide: 0.86, lat: 0.78, drag: 0.02, sink: 0, bump: 0.012, dust: 0xb08a5a }, // terra
  { grip: 0.55, slide: 0.78, lat: 0.5, drag: 0.2, sink: 0.11, bump: 0, dust: 0x4a3420 }, // lama
  { grip: 0.8, slide: 0.84, lat: 0.62, drag: 0.05, sink: 0.02, bump: 0.03, dust: 0x9a9088 }, // cascalho
  { grip: 0.72, slide: 0.78, lat: 0.6, drag: 0.1, sink: 0.01, bump: 0.02, dust: 0x5a8a3a }, // grama
  { grip: 0.6, slide: 0.75, lat: 0.5, drag: 0.5, sink: 0.04, bump: 0, dust: 0x9ac8ff }, // água
  { grip: 1.15, slide: 0.75, lat: 1.0, drag: 0.01, sink: 0, bump: 0, dust: 0x888888 } // asfalto
];
/** A lama guarda os sulcos: uma grade de 25 cm em cada trecho de lama. */
export const RUT_CELL = 0.25;

export function generateStage(spec) {
  const rng = makeRng(spec.seed);
  const nA = makeNoise2(spec.seed * 5 + 1),
    nB = makeNoise2(spec.seed * 9 + 3);
  const SIZE = spec.size ?? 900; // lado do mapa em metros
  const half = SIZE / 2;
  // 1) o traçado: pontos num círculo deformado (circuito) ou um caminho (especial)
  const pts = [];
  const n = spec.points ?? 14;
  if (spec.loop !== false) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = half * (0.48 + 0.3 * nA(Math.cos(a) * 1.3 + 7, Math.sin(a) * 1.3 - 2)) * (0.85 + rng() * 0.25);
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  } else {
    // especial: serpenteia por dentro do mapa (vira para o meio quando chega perto da borda)
    let x = -half * 0.78,
      z = (rng() - 0.5) * half * 0.8,
      dir = (rng() - 0.5) * 0.6;
    const L = (SIZE * 1.5) / n,
      lim = half * 0.8;
    for (let i = 0; i < n; i++) {
      pts.push([x, z]);
      dir += (rng() - 0.5) * 1.2;
      let nx = x + Math.cos(dir) * L,
        nz = z + Math.sin(dir) * L;
      for (let k = 0; k < 8 && (Math.abs(nx) > lim || Math.abs(nz) > lim); k++) {
        const toC = Math.atan2(-z, -x);
        let d = toC - dir;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        dir += d * 0.5;
        nx = x + Math.cos(dir) * L;
        nz = z + Math.sin(dir) * L;
      }
      x = clamp(nx, -lim, lim);
      z = clamp(nz, -lim, lim);
    }
  }
  const loop = spec.loop !== false;
  // 2) a curva: amostras a cada ~2 m
  const cat = (p0, p1, p2, p3, t) => {
    const t2 = t * t,
      t3 = t2 * t;
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
  const raw = [];
  const segs = loop ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const g = k => pts[loop ? (k + n) % n : clamp(k, 0, n - 1)];
    const p0 = g(i - 1),
      p1 = g(i),
      p2 = g(i + 1),
      p3 = g(i + 2);
    const steps = 40;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      raw.push([cat(p0[0], p1[0], p2[0], p3[0], t), cat(p0[1], p1[1], p2[1], p3[1], t)]);
    }
  }
  if (!loop) raw.push(pts[n - 1].slice());
  // reamostra a cada 2 m
  const path = [raw[0]];
  let acc = 0;
  for (let i = 1; i < raw.length + (loop ? 1 : 0); i++) {
    const a = raw[(i - 1) % raw.length],
      b = raw[i % raw.length];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    acc += d;
    while (acc >= 2) {
      acc -= 2;
      const k = 1 - acc / d;
      path.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    }
  }
  const N = path.length;
  // 3) relevo natural
  const hills = spec.hills ?? 26;
  const natural = (x, z) => nA.fbm(x / 260, z / 260, 4) * hills + nB.fbm(x / 70, z / 70, 3) * hills * 0.18;
  // altura da estrada: o relevo suavizado ao longo do traçado (sem degraus)
  const roadH = path.map(([x, z]) => natural(x, z));
  for (let pass = 0; pass < 6; pass++)
    for (let i = 0; i < N; i++) {
      const a = roadH[loop ? (i - 1 + N) % N : Math.max(0, i - 1)],
        b = roadH[loop ? (i + 1) % N : Math.min(N - 1, i + 1)];
      roadH[i] = (a + roadH[i] * 2 + b) / 4;
    }
  // 4) o que tem em cada trecho da estrada: lama, cascalho, riacho, salto
  const kind = new Uint8Array(N).fill(SURF.terra);
  const jumps = [];
  const features = spec.features ?? { lama: 3, cascalho: 2, riacho: 1, saltos: 3 };
  const free = i => {
    for (let k = -25; k <= 25; k++) if (kind[(i + k + N) % N] !== SURF.terra) return false;
    return !jumps.some(j => Math.abs(j.i - i) < 40);
  };
  const place = (count, len, fn) => {
    for (let c = 0, tries = 0; c < count && tries < 200; tries++) {
      const i = 30 + Math.floor(rng() * (N - 60));
      if (!free(i)) continue;
      fn(i, len);
      c++;
    }
  };
  const muds = [];
  place(features.lama, 18, (i, len) => {
    for (let k = 0; k < len; k++) kind[(i + k) % N] = SURF.lama;
    muds.push({ i0: i, len });
  });
  place(features.cascalho, 40, (i, len) => {
    for (let k = 0; k < len; k++) kind[(i + k) % N] = SURF.cascalho;
  });
  const fords = [];
  place(features.riacho, 8, (i, len) => {
    for (let k = 0; k < len; k++) kind[(i + k) % N] = SURF.agua;
    fords.push({ i, len });
    // o riacho fica num vale: a estrada desce
    for (let k = -20; k < len + 20; k++) {
      const j = (i + k + N) % N;
      const t = k < 0 ? smoothstep(-20, 0, k) : k >= len ? 1 - smoothstep(len, len + 20, k) : 1;
      roadH[j] -= 2.2 * t;
    }
  });
  // saltos: uma rampa curta numa reta
  // saltos: uma lombada curta e alta — rápido, o carro decola na crista
  place(features.saltos, 1, i => {
    const len = 10;
    for (let k = 0; k <= len; k++) roadH[(i + k) % N] += 1.8 * Math.sin((k / len) * Math.PI);
    jumps.push({ i, len });
  });
  // 5) direção, normal e curvatura de cada ponto do traçado
  const dir = [],
    side = [],
    curv = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = path[loop ? (i - 1 + N) % N : Math.max(0, i - 1)],
      b = path[loop ? (i + 1) % N : Math.min(N - 1, i + 1)];
    let dx = b[0] - a[0],
      dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    dir.push([dx, dz]);
    side.push([-dz, dx]);
  }
  for (let i = 0; i < N; i++) {
    const a = dir[loop ? (i - 3 + N) % N : Math.max(0, i - 3)],
      b = dir[loop ? (i + 3) % N : Math.min(N - 1, i + 3)];
    curv[i] = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) / 12; // rad por metro
  }
  // 6) grade de busca: qual ponto da estrada está perto de cada célula (para o terreno e o carro)
  const CELL = 8;
  const GN = Math.ceil(SIZE / CELL) + 2;
  const grid = Array.from({ length: GN * GN }, () => []);
  const cellOf = (x, z) => clamp(Math.floor((x + half) / CELL), 0, GN - 1) + GN * clamp(Math.floor((z + half) / CELL), 0, GN - 1);
  for (let i = 0; i < N; i++) {
    const [x, z] = path[i];
    const cx = Math.floor((x + half) / CELL),
      cz = Math.floor((z + half) / CELL);
    for (let dz = -3; dz <= 3; dz++)
      for (let dx = -3; dx <= 3; dx++) {
        const gx = cx + dx,
          gz = cz + dz;
        if (gx < 0 || gz < 0 || gx >= GN || gz >= GN) continue;
        grid[gx + GN * gz].push(i);
      }
  }
  const W = spec.width ?? 9; // largura da estrada
  // a lama de cada trecho: profundidade (m) em cada célula, ao longo (linhas) e de lado (colunas)
  const HE = W * 0.5 + 1.5;
  const secOf = new Int16Array(N).fill(-1);
  muds.forEach((m, k) => {
    m.rows = Math.round((m.len * 2) / RUT_CELL) + 1;
    m.cols = Math.round((HE * 2) / RUT_CELL) + 1;
    m.depth = new Float32Array(m.rows * m.cols);
    m.half = HE;
    m.ver = 0;
    // a lama nunca é lisa: poças e calombos
    for (let r = 0; r < m.rows; r++)
      for (let c = 0; c < m.cols; c++) m.depth[r * m.cols + c] = (nB(r * 0.11 + k * 31, c * 0.23) * 0.5 + 0.5) * 0.05;
    for (let j = 0; j < m.len; j++) secOf[(m.i0 + j) % N] = k;
  });
  /** Onde (linha, coluna fracionárias) um ponto perto da estrada cai na grade de lama, ou null. */
  function rutCell(near) {
    const k = secOf[near.j];
    if (k < 0) return null;
    const m = muds[k];
    const si = (loop ? (near.j - m.i0 + N) % N : near.j - m.i0) + near.u;
    const r = (si * 2) / RUT_CELL,
      c = (near.d + HE) / RUT_CELL;
    if (r < 0 || c < 0 || r > m.rows - 1 || c > m.cols - 1) return null;
    return { m, r, c };
  }
  /** Quanto a lama está afundada neste ponto (m; negativo = a borda que o pneu empurrou para cima). */
  function rutAt(near) {
    const q = rutCell(near);
    if (!q) return 0;
    const { m, r, c } = q;
    const r0 = Math.min(m.rows - 2, Math.floor(r)),
      c0 = Math.min(m.cols - 2, Math.floor(c));
    const fr = r - r0,
      fc = c - c0,
      d = m.depth,
      C = m.cols;
    const a = d[r0 * C + c0] + (d[r0 * C + c0 + 1] - d[r0 * C + c0]) * fc,
      b = d[(r0 + 1) * C + c0] + (d[(r0 + 1) * C + c0 + 1] - d[(r0 + 1) * C + c0]) * fc;
    return a + (b - a) * fr;
  }
  /**
   * Um pneu passando na lama: afunda a faixa embaixo dele até `depth` (m) e empurra a lama para os lados
   * (a borda do sulco). Os próximos pneus caem no sulco e são guiados por ele.
   */
  function dig(near, depth, dt) {
    const q = rutCell(near);
    if (!q) return;
    const { m } = q;
    const r = Math.round(q.r),
      c = Math.round(q.c);
    const C = m.cols,
      d = m.depth;
    let changed = false;
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr,
          cc = c + dc;
        if (rr < 0 || cc < 0 || rr >= m.rows || cc >= C) continue;
        const want = depth * (dc ? 0.75 : 1);
        const i = rr * C + cc;
        if (d[i] < want) {
          d[i] += (want - d[i]) * Math.min(1, dt * 30);
          changed = true;
        }
      }
    if (changed)
      for (const dc of [-3, 3]) {
        const cc = c + dc;
        if (cc < 0 || cc >= C) continue;
        for (let dr = -1; dr <= 1; dr++) {
          const rr = r + dr;
          if (rr < 0 || rr >= m.rows) continue;
          const i = rr * C + cc;
          d[i] = Math.max(-0.06, d[i] - depth * dt * 2);
        }
      }
    if (changed) m.ver++;
  }
  /** O ponto da estrada mais perto de (x, z): { i, d (distância com sinal: + à esquerda), t (posição ao longo) }. */
  function nearest(x, z, hint = -1) {
    let best = -1,
      bd = Infinity;
    const list = hint >= 0 ? null : grid[cellOf(x, z)];
    const scan = i => {
      const [px, pz] = path[i];
      const d = (x - px) ** 2 + (z - pz) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    };
    if (list && list.length) for (const i of list) scan(i);
    else if (hint >= 0) for (let k = -12; k <= 12; k++) scan(loop ? (hint + k + N) % N : clamp(hint + k, 0, N - 1));
    if (best < 0) for (let i = 0; i < N; i += 4) scan(i);
    // projeta no segmento vizinho mais perto: posição contínua ao longo da estrada (sem degraus)
    let j = best,
      u = 0,
      bestSeg = Infinity;
    for (const a of [best - 1, best]) {
      const ia = loop ? (a + N) % N : a,
        ib = loop ? (a + 1) % N : a + 1;
      if (ia < 0 || ib >= N) continue;
      const [ax, az] = path[ia],
        [bx, bz] = path[ib];
      const vx = bx - ax,
        vz = bz - az,
        l2 = vx * vx + vz * vz || 1;
      const t = clamp(((x - ax) * vx + (z - az) * vz) / l2, 0, 1);
      const d2 = (x - ax - vx * t) ** 2 + (z - az - vz * t) ** 2;
      if (d2 < bestSeg) {
        bestSeg = d2;
        j = ia;
        u = t;
      }
    }
    const j2 = loop ? (j + 1) % N : Math.min(N - 1, j + 1);
    const px = path[j][0] + (path[j2][0] - path[j][0]) * u,
      pz = path[j][1] + (path[j2][1] - path[j][1]) * u;
    const [sx, sz] = side[j];
    return { i: best, j, j2, u, d: (x - px) * sx + (z - pz) * sz, dist: Math.sqrt(bd) };
  }
  /** Altura do chão em (x, z): o relevo, puxado para a estrada perto dela. */
  function height(x, z, hint = -1) {
    const h0 = natural(x, z);
    const near = nearest(x, z, hint);
    const off = Math.abs(near.d);
    const k = 1 - smoothstep(W * 0.5, W * 0.5 + 16, off);
    if (k <= 0) return h0;
    // a estrada: um pouco abaulada e inclinada nas curvas
    const cv = curv[near.j] + (curv[near.j2] - curv[near.j]) * near.u;
    const bank = clamp(cv * 60, -0.08, 0.08) * near.d;
    const rh = roadH[near.j] + (roadH[near.j2] - roadH[near.j]) * near.u;
    const road = rh + bank - (off > W * 0.5 ? (off - W * 0.5) * 0.04 : 0);
    return lerp(h0, road, k) - (secOf[near.j] >= 0 ? rutAt(near) : 0);
  }
  /** O piso em (x, z). */
  function surface(x, z, hint = -1) {
    const near = nearest(x, z, hint);
    if (Math.abs(near.d) > W * 0.5 + 0.6) return kind[near.i] === SURF.agua && Math.abs(near.d) < W * 0.5 + 6 ? SURF.agua : SURF.grama;
    return kind[near.i];
  }
  // 7) portões de controle (a cada ~120 m) e a largada
  const gates = [];
  const every = Math.max(30, Math.round(120 / 2));
  for (let i = every; i < N - (loop ? 0 : 10); i += every) gates.push(i);
  if (!loop) gates.push(N - 6);
  // 8) árvores e pedras fora da estrada
  const props = [];
  for (let t = 0; t < (spec.trees ?? 900); t++) {
    const x = (rng() - 0.5) * SIZE * 0.96,
      z = (rng() - 0.5) * SIZE * 0.96;
    const near = nearest(x, z);
    if (Math.abs(near.d) < W * 0.5 + 5) continue;
    const forest = nB(x / 120 + 3, z / 120 - 5) * 0.5 + 0.5;
    if (rng() > forest * (spec.forest ?? 0.9)) continue;
    const rock = rng() < 0.15;
    props.push({ x, z, y: height(x, z), r: rock ? 0.9 + rng() * 1.2 : 0.45, kind: rock ? 'pedra' : rng() < 0.35 ? 'pinheiro' : 'arvore', s: 0.8 + rng() * 0.6 });
  }
  // grade das árvores e pedras (para bater)
  const PC = 16,
    PN = Math.ceil(SIZE / PC) + 1;
  const pgrid = Array.from({ length: PN * PN }, () => []);
  for (const pr of props) pgrid[clamp(Math.floor((pr.x + half) / PC), 0, PN - 1) + PN * clamp(Math.floor((pr.z + half) / PC), 0, PN - 1)].push(pr);
  const none = [];
  function nearProps(x, z) {
    const cx = Math.floor((x + half) / PC),
      cz = Math.floor((z + half) / PC);
    if (cx < 0 || cz < 0 || cx >= PN || cz >= PN) return none;
    const out = [];
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const gx = cx + dx,
          gz = cz + dz;
        if (gx < 0 || gz < 0 || gx >= PN || gz >= PN) continue;
        for (const pr of pgrid[gx + PN * gz]) out.push(pr);
      }
    return out;
  }
  const length = N * 2;
  return { spec, size: SIZE, path, N, loop, roadH, kind, jumps, fords, muds, dir, side, curv, width: W, gates, props, length, nearest, height, surface, natural, nearProps, rutAt, dig };
}
