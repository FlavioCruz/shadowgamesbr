/**
 * Formações de gelo: blocos, pilares e seracs feitos de pedaços (uma grade nx × ny × nz). Bater num pedaço
 * acumula rachaduras até ele soltar; os pedaços de cima da mesma coluna, sem apoio, caem juntos — bater na
 * base derruba muito mais gelo com menos golpes (o golpe tático). Cada formação tem pontos fracos (racham
 * 3× mais rápido) e algumas guardam um achado congelado no meio.
 *
 * O gelo fica preso na neve: a base fica a ~55% da altura abaixo da superfície original. Se a neve de
 * baixo for tirada, a formação inteira despenca e se estilhaça.
 *
 * Aqui só os dados e as regras; os pedaços soltos, a coleta e o desenho ficam em game/iceGame.js e
 * render/iceRender.js. No modo Infinito as formações vêm do hash da posição; nos mapas, de config/levels.js.
 */
import { localize } from '../i18n.js';
import { clamp } from '../core/math.js';
import { hash2 } from '../core/noise.js';
import { groundAt, snowBaseAt } from './terrain.js';
import { lvl } from './level.js';
import { snowState } from './snowField.js';

/** strikeRate golpes/s · dmgK: m³ de gelo por m³/s da ferramenta · weak: ponto fraco · value: gelo vale × a neve. */
export const ICE = { strikeRate: 2.2, dmgK: 1.2, weak: 3, splash: 0.35, value: 2, cell: 150, reach: 260 };
/** Achados que podem estar congelados dentro de uma formação (secs = segundos de renda que valem). */
export const ICE_ITEMS = [
  { n: 'Peixe congelado', secs: 40, min: 25, col: 0xf08a24 },
  { n: 'Bota perdida', secs: 45, min: 30, col: 0x6b4428 },
  { n: 'Trenó antigo', secs: 60, min: 45, col: 0xb5473a },
  { n: 'Pinguim (assustado, mas bem)', secs: 75, min: 60, col: 0x1e1f24 },
  { n: 'Lanterna de explorador', secs: 70, min: 50, col: 0xf2c230 },
  { n: 'Moeda de ouro antiga', secs: 90, min: 80, col: 0xffd166 },
  { n: 'Cristal azul', secs: 100, min: 90, col: 0x5fd0ff },
  { n: 'Mamute bebê (dormindo)', secs: 160, min: 150, col: 0x8a5a32 }
];
localize(ICE_ITEMS);
/** As formações carregadas agora (chave → formação) e o que já foi quebrado (salvo em state.ice). */
export const ice = { blocks: new Map(), version: 0, saved: null };

/* ---------- forma de uma formação ---------- */
function makeBlock(key, x, z, s, tall, seed) {
  const nx = clamp(Math.round(s / Math.max(0.6, s / 5)), 2, 5),
    vs = s / nx,
    nz = nx,
    ny = clamp(Math.round((s * (1 + tall)) / vs), 2, 8),
    h = ny * vs,
    n = nx * ny * nz,
    g = groundAt(x, z),
    snow0 = snowBaseAt(x, z),
    bottom = g + Math.max(0, snow0 - 0.55 * h);
  const b = {
    key,
    x,
    z,
    yaw: hash2(seed, 7) * Math.PI * 2,
    nx,
    ny,
    nz,
    vs,
    n,
    y: bottom,
    alive: new Uint8Array(n).fill(1),
    dmg: new Float32Array(n),
    weak: new Set(),
    hard: 1,
    item: -1,
    left: n,
    fall: null, // { vy } enquanto despenca
    gone: false
  };
  // pontos fracos: um ou dois pedaços na base (onde a rachadura aparece)
  const nw = 1 + (hash2(seed, 11) > 0.5 ? 1 : 0);
  for (let k = 0; k < nw; k++) b.weak.add(vIndex(b, Math.floor(hash2(seed, 13 + k) * nx), 0, Math.floor(hash2(seed, 17 + k) * nz)));
  // achado congelado no miolo das formações grandes
  if (n >= 18 && hash2(seed, 19) < 0.45) {
    b.item = Math.floor(hash2(seed, 23) * ICE_ITEMS.length);
    b.core = vIndex(b, Math.floor(nx / 2), Math.floor(ny / 2), Math.floor(nz / 2));
  }
  return b;
}
export const vIndex = (b, ix, iy, iz) => ix + b.nx * (iz + b.nz * iy);
export const vCoords = (b, v) => [v % b.nx, Math.floor(v / (b.nx * b.nz)), Math.floor(v / b.nx) % b.nz];
/** Centro do pedaço v no mundo. */
export function vCenter(b, v, out = [0, 0, 0]) {
  const [ix, iy, iz] = vCoords(b, v),
    lx = (ix - (b.nx - 1) / 2) * b.vs,
    lz = (iz - (b.nz - 1) / 2) * b.vs,
    c = Math.cos(b.yaw),
    s = Math.sin(b.yaw);
  out[0] = b.x + lx * c + lz * s;
  out[1] = b.y + (iy + 0.5) * b.vs;
  out[2] = b.z - lx * s + lz * c;
  return out;
}
export const vHp = (b, v) => b.vs * b.vs * b.vs * b.hard;
export const blockRadius = b => Math.hypot(b.nx, b.nz) * b.vs * 0.5 + 0.5;

/* ---------- onde ficam ---------- */
/** Formações de cada mapa: [quantidade, tamanho mínimo, máximo, quanto são altas]. */
const MAP_ICE = {
  quintal: [1, 1.2, 1.4, 0.2],
  escola: [2, 1.4, 1.8, 0.3],
  rua: [3, 1.5, 2, 0.3],
  praca: [4, 1.8, 2.6, 0.5],
  campo: [5, 2, 3, 0.4],
  porto: [8, 2.2, 3.2, 0.5],
  vale: [12, 3, 5, 0.7],
  lago: [18, 3, 5, 0.4],
  planicie: [16, 4, 7, 0.6],
  geleira: [30, 5, 9, 0.9]
};
function mapBlocks() {
  const spec = MAP_ICE[lvl.theme];
  if (!spec) return;
  const [count, s0, s1, tall] = lvl.n === 'multi' ? [40, 5, 9, 0.9] : spec,
    salt = typeof lvl.n === 'number' ? lvl.n * 101 : 977,
    placed = [];
  for (let k = 0, tries = 0; placed.length < count && tries < count * 20; tries++, k++) {
    const s = s0 + (s1 - s0) * hash2(salt + k, 3),
      m = s + 2,
      x = lvl.x0 + m + hash2(salt + k, 5) * (lvl.W - 2 * m),
      z = lvl.z0 + m + hash2(salt + k, 9) * (lvl.z1 - 6 - lvl.z0 - 2 * m);
    if (lvl.W < 2 * m || lvl.z1 - 6 - lvl.z0 < 2 * m) break;
    if (placed.some(p => Math.hypot(p.x - x, p.z - z) < (p.s + s) * 1.3)) continue;
    placed.push({ x, z, s });
    const key = 'L' + placed.length;
    ice.blocks.set(key, makeBlock(key, x, z, s, tall, salt + k * 31));
  }
}
function infiniteBlocks(px, pz) {
  const C = ICE.cell,
    ci = Math.floor(px / C),
    cj = Math.floor(pz / C),
    n = Math.ceil(ICE.reach / C);
  const want = new Set();
  for (let j = cj - n; j <= cj + n; j++)
    for (let i = ci - n; i <= ci + n; i++) {
      if (hash2(i * 5 + 3, j * 7 - 1) > 0.3) continue;
      const x = (i + 0.2 + 0.6 * hash2(i, j + 41)) * C,
        z = (j + 0.2 + 0.6 * hash2(i + 41, j)) * C;
      if (x * x + z * z < 140 * 140) continue;
      const key = i + ',' + j;
      want.add(key);
      if (!ice.blocks.has(key)) {
        const s = 1.6 + hash2(i + 7, j + 3) * 3.4;
        ice.blocks.set(key, applySaved(makeBlock(key, x, z, s, hash2(i, j + 77) * 0.8, i * 7919 + j * 104729)));
        ice.version++;
      }
    }
  for (const k of ice.blocks.keys())
    if (!want.has(k)) {
      ice.blocks.delete(k);
      ice.version++;
    }
}
/** Mantém carregadas as formações perto de (px, pz). Nos mapas, todas de uma vez. */
export function streamIce(px, pz) {
  if (lvl.on) {
    if (!ice.blocks.size && !ice.mapDone) {
      ice.mapDone = true;
      mapBlocks();
      for (const b of ice.blocks.values()) applySaved(b);
      ice.version++;
    }
    return;
  }
  infiniteBlocks(px, pz);
}
export function resetIce() {
  ice.blocks.clear();
  ice.mapDone = false;
  ice.saved = {};
  ice.version++;
}

/* ---------- quebrar ---------- */
/** Ouvintes: quebrou um pedaço (b, v, caiu = soltou sem golpe, por falta de apoio) e achado liberado. */
export const iceHooks = { onBreak: null, onItem: null, onShatter: null };
/** Dano no pedaço v (e um pouco nos vizinhos). Devolve quantos pedaços soltaram. */
export function hitVoxel(b, v, dmg) {
  if (!b.alive[v]) return 0;
  if (b.weak.has(v)) dmg *= ICE.weak;
  let broke = 0;
  b.dmg[v] += dmg;
  const [ix, iy, iz] = vCoords(b, v);
  for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const x = ix + dx,
      y = iy + dy,
      z = iz + dz;
    if (x < 0 || y < 0 || z < 0 || x >= b.nx || y >= b.ny || z >= b.nz) continue;
    const u = vIndex(b, x, y, z);
    if (b.alive[u]) b.dmg[u] = Math.min(vHp(b, u) * 0.95, b.dmg[u] + dmg * ICE.splash);
  }
  if (b.dmg[v] >= vHp(b, v)) broke += breakVoxel(b, v, false);
  ice.version++;
  return broke;
}
/** Solta o pedaço v e tudo o que estava apoiado nele (a coluna acima). */
export function breakVoxel(b, v, fell) {
  if (!b.alive[v]) return 0;
  b.alive[v] = 0;
  b.left--;
  markSaved(b, v);
  iceHooks.onBreak?.(b, v, fell);
  let n = 1;
  const [ix, iy, iz] = vCoords(b, v);
  for (let y = iy + 1; y < b.ny; y++) {
    const u = vIndex(b, ix, y, iz);
    if (!b.alive[u]) break;
    n += breakVoxel(b, u, true);
  }
  if (b.item >= 0 && !b.itemOut && (v === b.core || b.left <= b.n * 0.35)) {
    b.itemOut = true;
    markSaved(b, -1);
    iceHooks.onItem?.(b);
  }
  if (b.left <= 0) b.gone = true;
  ice.version++;
  return n;
}
/** A formação ficou sem neve embaixo: despenca e, ao bater no chão, estilhaça inteira. */
export function updateIceSupport(dt, surfaceAt) {
  for (const b of ice.blocks.values()) {
    if (b.gone) continue;
    if (b.fall) {
      b.fall.vy -= 18 * dt;
      b.y += b.fall.vy * dt;
      const s = surfaceAt(b.x, b.z);
      if (b.y <= s) {
        b.y = s;
        b.fall = null;
        iceHooks.onShatter?.(b);
        for (let v = 0; v < b.n; v++) if (b.alive[v]) breakVoxel(b, v, true);
      }
      ice.version++;
      continue;
    }
    if ((b.chk = (b.chk || 0) - dt) > 0) continue;
    b.chk = 0.5 + Math.random() * 0.3;
    // apoio: a neve (ou o chão) sob o centro e dois cantos
    const r = b.nx * b.vs * 0.35,
      s = Math.max(surfaceAt(b.x, b.z), surfaceAt(b.x + r, b.z + r), surfaceAt(b.x - r, b.z - r));
    if (s < b.y - Math.max(0.6, b.vs * 0.8)) b.fall = { vy: 0 };
  }
}

/* ---------- o que já foi quebrado (salvo) ---------- */
// state.ice = { chave: 'hex do que quebrou' + ('!' se o achado já saiu) }
function markSaved(b, v) {
  if (!ice.saved) return;
  let e = ice.saved[b.key] || '';
  const item = e.endsWith('!');
  if (item) e = e.slice(0, -1);
  if (v >= 0) {
    const bits = hexToBits(e, b.n);
    bits[v] = 1;
    e = bitsToHex(bits);
  }
  ice.saved[b.key] = e + (item || v < 0 ? '!' : '');
  // no Infinito só as últimas 400 formações mexidas (cada uma volta inteira quando sai da lista)
  const ks = Object.keys(ice.saved);
  if (ks.length > 400) delete ice.saved[ks[0]];
}
function applySaved(b) {
  let e = ice.saved?.[b.key];
  if (!e) return b;
  if (e.endsWith('!')) {
    b.itemOut = true;
    e = e.slice(0, -1);
  }
  const bits = hexToBits(e, b.n);
  for (let v = 0; v < b.n; v++)
    if (bits[v]) {
      b.alive[v] = 0;
      b.left--;
    }
  if (b.left <= 0) b.gone = true;
  return b;
}
function hexToBits(hex, n) {
  const out = new Uint8Array(n);
  for (let i = 0; i < hex.length; i++) {
    const d = parseInt(hex[i], 16) || 0;
    for (let k = 0; k < 4; k++) if (d & (1 << k) && i * 4 + k < n) out[i * 4 + k] = 1;
  }
  return out;
}
function bitsToHex(bits) {
  let s = '';
  for (let i = 0; i < bits.length; i += 4) s += ((bits[i] | 0) | ((bits[i + 1] | 0) << 1) | ((bits[i + 2] | 0) << 2) | ((bits[i + 3] | 0) << 3)).toString(16);
  return s.replace(/0+$/, '');
}
/** Liga o registro do que foi quebrado ao objeto salvo (state.ice). */
export function bindIceSave(obj) {
  ice.saved = obj;
}
/** Teste de raio: o pedaço de gelo mirado (até `reach` m), sem contar os enterrados na neve. */
const _o = [0, 0, 0];
export function iceRay(ex, ey, ez, dx, dy, dz, reach, surfaceAt) {
  let best = null;
  for (const b of ice.blocks.values()) {
    if (b.gone || b.fall) continue;
    if (Math.hypot(b.x - ex, b.z - ez) > reach + blockRadius(b)) continue;
    // raio no espaço da formação (sem o giro)
    const c = Math.cos(b.yaw),
      s = Math.sin(b.yaw),
      rx = ex - b.x,
      rz = ez - b.z,
      ox = rx * c - rz * s,
      oz = rx * s + rz * c,
      ddx = dx * c - dz * s,
      ddz = dx * s + dz * c,
      oy = ey - b.y,
      hv = b.vs / 2;
    for (let v = 0; v < b.n; v++) {
      if (!b.alive[v]) continue;
      const [ix, iy, iz] = vCoords(b, v),
        cx = (ix - (b.nx - 1) / 2) * b.vs,
        cy = (iy + 0.5) * b.vs,
        cz = (iz - (b.nz - 1) / 2) * b.vs;
      let t0 = 0,
        t1 = reach,
        ok = true;
      for (const [o, d, cc] of [[ox, ddx, cx], [oy, dy, cy], [oz, ddz, cz]]) {
        if (Math.abs(d) < 1e-9) {
          if (Math.abs(o - cc) > hv) ok = false;
          continue;
        }
        let a = (cc - hv - o) / d,
          bb = (cc + hv - o) / d;
        if (a > bb) [a, bb] = [bb, a];
        t0 = Math.max(t0, a);
        t1 = Math.min(t1, bb);
        if (t0 > t1) ok = false;
      }
      if (!ok || (best && t0 >= best.t)) continue;
      // enterrado: o topo do pedaço está abaixo da neve
      vCenter(b, v, _o);
      if (_o[1] + hv < surfaceAt(_o[0], _o[2]) - 0.05) continue;
      best = { b, v, t: t0, x: ex + dx * t0, y: ey + dy * t0, z: ez + dz * t0 };
    }
  }
  return best;
}
export { snowState };
