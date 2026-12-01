/**
 * O que foi escavado no mundo. A neve natural vem de terrain.js; aqui guardamos só as
 * diferenças (metros removidos, ou negativos quando a neve desliza e se acumula),
 * em pedaços de 64×64 células criados sob demanda.
 */
import { lerp } from '../core/math.js';
import { groundAt, snowBaseAt } from './terrain.js';
import { lvl, bankAt } from './level.js';

const CK = (cx, cz) => (cx + 3e5) * 6e5 + (cz + 3e5);
function Layer(res) {
  this.res = res;
  this.m = new Map();
  this.lk = NaN;
  this.la = null;
}
Layer.prototype.arr = function (cx, cz, make) {
  const k = CK(cx, cz);
  if (k === this.lk && (this.la || !make)) return this.la;
  let a = this.m.get(k) || null;
  if (!a && make) {
    a = new Float32Array(4096);
    this.m.set(k, a);
  }
  this.lk = k;
  this.la = a;
  return a;
};
Layer.prototype.get = function (ix, iz) {
  const cx = Math.floor(ix / 64),
    cz = Math.floor(iz / 64),
    a = this.arr(cx, cz, false);
  return a ? a[(iz - cz * 64) * 64 + ix - cx * 64] : 0;
};
Layer.prototype.add = function (ix, iz, v) {
  const cx = Math.floor(ix / 64),
    cz = Math.floor(iz / 64);
  this.arr(cx, cz, true)[(iz - cz * 64) * 64 + ix - cx * 64] += v;
};
Layer.prototype.sample = function (x, z) {
  if (!this.m.size) return 0;
  const fx = x / this.res,
    fz = z / this.res,
    ix = Math.floor(fx),
    iz = Math.floor(fz),
    tx = fx - ix,
    tz = fz - iz;
  const a = this.get(ix, iz),
    b = this.get(ix + 1, iz),
    c = this.get(ix, iz + 1),
    d = this.get(ix + 1, iz + 1);
  return lerp(lerp(a, b, tx), lerp(c, d, tx), tz);
};
export const FINE = new Layer(1),
  COARSE = new Layer(4);
/** gf: fração da neve do continente já removida pela frota automática. */
export const snowState = { gf: 0 };
export const dugAt = (x, z) => FINE.sample(x, z) + COARSE.sample(x, z);
/** Neve que se pode escavar (a do barranco do modo Níveis fica de fora). */
export const looseSnowAt = (x, z) => Math.max(0, snowBaseAt(x, z) * (1 - snowState.gf) - dugAt(x, z));
export const snowAt = (x, z) => looseSnowAt(x, z) + bankAt(x, z);
export const surfaceAt = (x, z) => groundAt(x, z) + snowAt(x, z);
/** Quem desenha o terreno se inscreve aqui para saber quando a neve mudou. */
let dirtyListener = () => {};
export const onSnowChanged = fn => {
  dirtyListener = fn;
};
export const markDirty = coarse => dirtyListener(coarse);

/* desmoronamento: paredes mais íngremes que ~40° escorregam para dentro do buraco */
export const REG = [];
function touchRegion(L, x, z, r) {
  const res = L.res,
    pad = Math.min(38, Math.ceil(r / res) + 5),
    ci = Math.round(x / res),
    cj = Math.round(z / res);
  for (const g of REG)
    if (g.L === L && ci - pad >= g.i0 && ci + pad < g.i0 + g.n && cj - pad >= g.j0 && cj + pad < g.j0 + g.n) {
      g.life = 3;
      return;
    }
  const n = pad * 2 + 1,
    N = n * n,
    g = {
      L,
      i0: ci - pad,
      j0: cj - pad,
      n,
      G: new Float32Array(N),
      Bs: new Float32Array(N),
      Ot: new Float32Array(N),
      D: new Float32Array(N),
      D0: new Float32Array(N),
      H: new Float32Array(N),
      F: new Float32Array(N),
      life: 3
    },
    other = L === FINE ? COARSE : FINE;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i,
        wx = (g.i0 + i) * res,
        wz = (g.j0 + j) * res;
      g.G[k] = groundAt(wx, wz);
      g.Bs[k] = snowBaseAt(wx, wz) * (1 - snowState.gf);
      g.Ot[k] = other.sample(wx, wz);
      g.F[k] = bankAt(wx, wz); // barranco fixo: parede que a neve não atravessa
    }
  REG.push(g);
  if (REG.length > 6) REG.shift();
}
export function slump(g, dt) {
  const n = g.n,
    N = n * n,
    L = g.L,
    res = L.res,
    maxD = 0.84 * res,
    D = g.D,
    H = g.H;
  let moved = 0;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i,
        v = L.get(g.i0 + i, g.j0 + j);
      D[k] = v;
      g.D0[k] = v;
    }
  for (let it = 0; it < 2; it++) {
    for (let k = 0; k < N; k++) H[k] = g.G[k] + g.F[k] + Math.max(0, g.Bs[k] - g.Ot[k] - D[k]);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        for (let q = 0; q < 2; q++) {
          if (q === 0 && i === n - 1) continue;
          if (q === 1 && j === n - 1) continue;
          const k2 = q ? k + n : k + 1,
            df = H[k] - H[k2],
            ad = Math.abs(df);
          if (ad <= maxD) continue;
          const hi = df > 0 ? k : k2,
            lo = df > 0 ? k2 : k,
            av = Math.max(0, g.Bs[hi] - g.Ot[hi] - D[hi]),
            t = Math.min(av, (ad - maxD) * 0.22);
          if (t < 1e-4) continue;
          D[hi] += t;
          D[lo] -= t;
          H[hi] -= t;
          H[lo] += t;
          moved += t;
        }
      }
  }
  if (moved > 0)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = j * n + i,
          dd = D[k] - g.D0[k];
        if (dd) L.add(g.i0 + i, g.j0 + j, dd);
      }
  if (moved > 1e-3) {
    g.life = Math.max(g.life, 1.5);
    markDirty(L === COARSE);
  } else g.life -= dt;
}
export function digAt(x, z, r, vol, limit) {
  if (vol <= 0 || limit <= 0) return 0;
  const L = r <= 6 ? FINE : COARSE,
    res = L.res,
    cells = [];
  let sw = 0;
  const i0 = Math.floor((x - r) / res),
    i1 = Math.ceil((x + r) / res),
    j0 = Math.floor((z - r) / res),
    j1 = Math.ceil((z + r) / res);
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const px = i * res,
        pz = j * res,
        d = Math.hypot(px - x, pz - z);
      if (d > r) continue;
      const av = snowBaseAt(px, pz) * (1 - snowState.gf) - dugAt(px, pz);
      if (av <= 0.002) continue;
      const w = 1 - (0.85 * d) / r;
      cells.push(i, j, av, w);
      sw += w;
    }
  if (!sw) {
    const i = Math.round(x / res),
      j = Math.round(z / res),
      av = snowBaseAt(i * res, j * res) * (1 - snowState.gf) - dugAt(i * res, j * res);
    if (av > 0.002) {
      cells.push(i, j, av, 1);
      sw = 1;
    }
  }
  if (!sw) return 0;
  const V = Math.min(vol, limit),
    A = res * res;
  let got = 0;
  for (let n = 0; n < cells.length; n += 4) {
    const dep = Math.min(cells[n + 2], (V * cells[n + 3]) / sw / A);
    L.add(cells[n], cells[n + 1], dep);
    got += dep * A;
  }
  if (!snowState.noSlump) touchRegion(L, x, z, r); // (no multijogador não desmorona: os mapas ficam iguais)
  markDirty(L === COARSE);
  return got;
}
/* rastros: neve compactada por pés e esteiras (não é coletada) */
export const trackLast = {};
export function compress(id, x, z, amt, L) {
  if (lvl.on) return; // no modo Níveis, pisar não pode "limpar" a neve
  const ix = Math.round(x / L.res),
    iz = Math.round(z / L.res),
    k = ix * 1e7 + iz;
  if (trackLast[id] === k) return;
  trackLast[id] = k;
  const s = snowAt(ix * L.res, iz * L.res);
  if (s < 0.12) return;
  L.add(ix, iz, Math.min(amt, s * 0.4));
  markDirty(L === COARSE);
}
export function refill(amount) {
  for (const L of [FINE, COARSE]) {
    for (const [k, a] of L.m) {
      let any = false;
      for (let n = 0; n < 4096; n++) {
        let v = a[n];
        if (v > 0) {
          v = Math.max(0, v - amount);
          a[n] = v;
        }
        if (v !== 0) any = true;
      }
      if (!any) L.m.delete(k);
    }
    L.lk = NaN;
    L.la = null;
  }
}
