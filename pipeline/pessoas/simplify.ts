/**
 * Simplificação de malhas por colapso de meia-aresta com o erro quadrático (Garland e Heckbert): um vértice cai
 * sobre um vizinho que já existe, por isso as coordenadas de textura, as normais e os pesos do esqueleto ficam
 * exatos. Os vértices de costura (o mesmo ponto com uv diferentes) e de borda não saem (podem receber outros);
 * um colapso que vire um triângulo do avesso é recusado.
 */

class Heap {
  private items: { cost: number; a: number; b: number; v: number }[] = [];
  push(cost: number, a: number, b: number, v: number): void {
    this.items.push({ cost, a, b, v });
    let i = this.items.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.items[p].cost <= this.items[i].cost) break;
      [this.items[p], this.items[i]] = [this.items[i], this.items[p]];
      i = p;
    }
  }
  pop(): { cost: number; a: number; b: number; v: number } | undefined {
    const it = this.items;
    if (!it.length) return undefined;
    const top = it[0];
    const last = it.pop()!;
    if (it.length) {
      it[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1,
          r = l + 1;
        let m = i;
        if (l < it.length && it[l].cost < it[m].cost) m = l;
        if (r < it.length && it[r].cost < it[m].cost) m = r;
        if (m === i) break;
        [it[m], it[i]] = [it[i], it[m]];
        i = m;
      }
    }
    return top;
  }
}

/** Devolve os índices simplificados (os vértices não mudam; os que deixam de ser usados ficam por usar). */
/** `borders`: os vértices de borda podem cair, mas só ao longo da própria borda (o cabelo, feito de faixas). */
export function simplify(P: Float32Array, uv: Float32Array, index: Uint32Array, targetTris: number, borders = false, uvCheck = true): Uint32Array {
  const n = P.length / 3;
  // soldar por posição: as costuras
  const key = new Map<string, number>();
  const weld = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const k = `${P[i * 3].toFixed(5)},${P[i * 3 + 1].toFixed(5)},${P[i * 3 + 2].toFixed(5)}`;
    let w = key.get(k);
    if (w === undefined) key.set(k, (w = i));
    weld[i] = w;
  }
  const locked = new Uint8Array(n);
  const firstUv = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    const w = weld[i];
    const f = firstUv.get(w);
    if (f === undefined) firstUv.set(w, i);
    else if (Math.abs(uv[f * 2] - uv[i * 2]) > 1e-6 || Math.abs(uv[f * 2 + 1] - uv[i * 2 + 1]) > 1e-6) (locked[i] = 1), (locked[f] = 1);
  }
  const tris = Array.from(index);
  const nt = tris.length / 3;
  // bordas (na malha soldada): aresta usada por um triângulo só
  const edgeUse = new Map<string, number>();
  const ek = (a: number, b: number) => (weld[a] < weld[b] ? `${weld[a]}_${weld[b]}` : `${weld[b]}_${weld[a]}`);
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) edgeUse.set(ek(tris[t * 3 + k], tris[t * 3 + ((k + 1) % 3)]), (edgeUse.get(ek(tris[t * 3 + k], tris[t * 3 + ((k + 1) % 3)])) ?? 0) + 1);
  const border = new Uint8Array(n);
  for (let t = 0; t < nt; t++)
    for (let k = 0; k < 3; k++) {
      const a = tris[t * 3 + k],
        b = tris[t * 3 + ((k + 1) % 3)];
      if (edgeUse.get(ek(a, b)) === 1) {
        border[a] = border[b] = 1;
        if (!borders) (locked[a] = 1), (locked[b] = 1);
      }
    }
  // a mesma decisão para todos os vértices do mesmo ponto
  const lockW = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (locked[i]) lockW[weld[i]] = 1;
  for (let i = 0; i < n; i++) locked[i] = lockW[weld[i]];

  // quádricas por vértice (dos planos dos triângulos à volta, pesados pela área)
  const Q = new Float64Array(n * 10);
  const addQ = (v: number, a: number, b: number, c: number, d: number, w: number) => {
    const q = v * 10;
    Q[q] += a * a * w;
    Q[q + 1] += a * b * w;
    Q[q + 2] += a * c * w;
    Q[q + 3] += a * d * w;
    Q[q + 4] += b * b * w;
    Q[q + 5] += b * c * w;
    Q[q + 6] += b * d * w;
    Q[q + 7] += c * c * w;
    Q[q + 8] += c * d * w;
    Q[q + 9] += d * d * w;
  };
  const normal = (a: number, b: number, c: number): [number, number, number, number] => {
    const ux = P[b * 3] - P[a * 3],
      uy = P[b * 3 + 1] - P[a * 3 + 1],
      uz = P[b * 3 + 2] - P[a * 3 + 2];
    const vx = P[c * 3] - P[a * 3],
      vy = P[c * 3 + 1] - P[a * 3 + 1],
      vz = P[c * 3 + 2] - P[a * 3 + 2];
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    return [nx, ny, nz, Math.hypot(nx, ny, nz)];
  };
  for (let t = 0; t < nt; t++) {
    const [a, b, c] = [tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]];
    const [nx, ny, nz, l] = normal(a, b, c);
    if (l < 1e-12) continue;
    const A = nx / l,
      B = ny / l,
      C = nz / l,
      D = -(A * P[a * 3] + B * P[a * 3 + 1] + C * P[a * 3 + 2]);
    for (const v of [a, b, c]) addQ(weld[v], A, B, C, D, l / 2);
  }
  const uvArea = (a: number, b: number, c: number): number => (uv[b * 2] - uv[a * 2]) * (uv[c * 2 + 1] - uv[a * 2 + 1]) - (uv[c * 2] - uv[a * 2]) * (uv[b * 2 + 1] - uv[a * 2 + 1]);
  const cost = (a: number, b: number): number => {
    // o erro de pôr o ponto de a (soldado) na posição de b
    const qa = weld[a] * 10,
      qb = weld[b] * 10;
    const x = P[b * 3],
      y = P[b * 3 + 1],
      z = P[b * 3 + 2];
    const q = (i: number) => Q[qa + i] + Q[qb + i];
    return q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9);
  };
  // os triângulos de cada vértice
  const around: number[][] = Array.from({ length: n }, () => []);
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) around[tris[t * 3 + k]].push(t);
  const alive = new Uint8Array(nt).fill(1);
  let live = nt;
  const version = new Int32Array(n);
  const heap = new Heap();
  const pushEdges = (a: number) => {
    if (locked[a]) return;
    for (const t of around[a]) {
      if (!alive[t]) continue;
      for (let k = 0; k < 3; k++) {
        const b = tris[t * 3 + k];
        if (b !== a && weld[b] !== weld[a]) heap.push(cost(a, b), a, b, version[a]);
      }
    }
  };
  for (let a = 0; a < n; a++) pushEdges(a);
  const why = { stale: 0, locked: 0, border: 0, notShared: 0, flip: 0, uv: 0, ok: 0 };
  while (live > targetTris) {
    const e = heap.pop();
    if (!e) break;
    const { a, b } = e;
    if (e.v !== version[a]) {
      why.stale++;
      continue;
    }
    if (locked[a]) {
      why.locked++;
      continue;
    }
    // um vértice de borda só cai ao longo da borda (sobre o vizinho de borda com quem partilha uma aresta de borda)
    if (border[a] && (!border[b] || (edgeUse.get(ek(a, b)) ?? 0) !== 1)) {
      why.border++;
      continue;
    }
    // ainda vizinhos?
    let shared = false;
    for (const t of around[a]) if (alive[t] && (tris[t * 3] === b || tris[t * 3 + 1] === b || tris[t * 3 + 2] === b)) shared = true;
    if (!shared) {
      why.notShared++;
      continue;
    }
    // nenhum triângulo do avesso
    let ok = true;
    for (const t of around[a]) {
      if (!alive[t]) continue;
      const v = [tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]];
      if (v.includes(b)) continue;
      const before = normal(v[0], v[1], v[2]);
      const w = v.map(x => (x === a ? b : x));
      const after = normal(w[0], w[1], w[2]);
      if (after[3] < 1e-12 || (before[0] * after[0] + before[1] * after[1] + before[2] * after[2]) / (before[3] * after[3] + 1e-30) < 0.3) {
        ok = false;
        why.flip++;
        break;
      }
      // nem dobrado na textura (o triângulo passava a cobrir o fundo da textura, entre as peças)
      if (uvCheck && (Math.sign(uvArea(v[0], v[1], v[2])) !== Math.sign(uvArea(w[0], w[1], w[2])) || Math.abs(uvArea(w[0], w[1], w[2])) > Math.abs(uvArea(v[0], v[1], v[2])) * 3 + 1e-7)) {
        ok = false;
        why.uv++;
        break;
      }
    }
    if (!ok) continue;
    // colapsar a → b
    for (const t of around[a]) {
      if (!alive[t]) continue;
      const v = [tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]];
      if (v.includes(b)) {
        alive[t] = 0;
        live--;
        continue;
      }
      for (let k = 0; k < 3; k++) if (tris[t * 3 + k] === a) tris[t * 3 + k] = b;
      around[b].push(t);
    }
    around[a] = [];
    for (let i = 0; i < 10; i++) Q[weld[b] * 10 + i] += Q[weld[a] * 10 + i];
    version[a]++;
    version[b]++;
    pushEdges(b);
    // os vizinhos de b mudaram de custo
    const nb = new Set<number>();
    for (const t of around[b]) if (alive[t]) for (let k = 0; k < 3; k++) nb.add(tris[t * 3 + k]);
    for (const v of nb) if (v !== b) (version[v]++, pushEdges(v));
  }
  if (process.env.PESSOAS_DEBUG) {
    let lk = 0,
      bd = 0;
    for (let i = 0; i < n; i++) (lk += locked[i]), (bd += border[i]);
    console.log(`    simplificar: ${nt} → ${live} (alvo ${targetTris}); presos ${lk}/${n}, borda ${bd}; recusas ${JSON.stringify(why)}`);
  }
  const out: number[] = [];
  for (let t = 0; t < nt; t++) if (alive[t]) out.push(tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]);
  return Uint32Array.from(out);
}
