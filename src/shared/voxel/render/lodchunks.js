/**
 * As malhas do mundo com nível de detalhe (para voxel bem fino, 0,125 m ou 0,1 m): perto da câmera,
 * cada pedaço de 32³ voxels tem a própria malha; mais longe, um "ladrilho" junta 2×2×2, 4×4×4 ou
 * 8×8×8 pedaços e é desenhado com voxels 2, 4 ou 8 vezes maiores (o mundo reduzido). Assim o número
 * de malhas e de faces fica perto do que era com voxel de 0,5 m, e o detalhe fino fica onde se vê.
 *
 * Quem decide o que aparece é uma árvore: um ladrilho perto o bastante se divide nos 8 filhos (do
 * nível de baixo), mas só quando os filhos já têm malha; até lá ele mesmo continua na tela. Assim não
 * abre buraco nem desenha a mesma coisa duas vezes.
 *
 * A malha do nível 0 sai no worker (como em chunks.js). A redução dos níveis de cima é feita aqui (oito
 * amostras por voxel grosso) e a malha também vai para o worker.
 */
import * as THREE from 'three';
import { CS } from '../voxels.js';
import { VOXEL, SOLID, PLANT, isWater, AIR } from '../materials.js';
import { meshChunk } from './mesher.js';
import { terrainMaterial, terrainDepth, waterMaterial } from './materials.js';
import { geometry, pool, startPool } from './chunks.js';

const P = CS + 2;
const SPLIT = 3; // um ladrilho se divide quando a câmera está a menos de SPLIT × o tamanho dele

export function createLodChunkView(world, scene, opts = {}) {
  const maxL = opts.levels ?? 3;
  const SIZE = CS * VOXEL; // metros de um pedaço
  const group = new THREE.Group();
  (opts.parent || scene).add(group);
  startPool();
  pool.users++;
  let disposed = false;
  const center = new THREE.Vector3();
  let viewDist = 200;

  // dimensões de cada nível (em ladrilhos)
  const dims = [];
  for (let L = 0; L <= maxL; L++) {
    const f = 1 << L;
    dims.push({ nx: Math.ceil(world.ncx / f), ny: Math.ceil(world.ncy / f), nz: Math.ceil(world.ncz / f), f, size: SIZE * f });
  }
  const keyOf = (L, tx, ty, tz) => L + 4 * (tx + dims[L].nx * (tz + dims[L].nz * ty));
  const tiles = new Map(); // key → { L, tx, ty, tz, solid, water, built, pending, stale, seen }

  /* ---------------- vazio: ladrilho sem nada para desenhar ---------------- */
  const emptyCache = new Map();
  function tileEmpty(L, tx, ty, tz) {
    if (L === 0) return world.chunkEmpty(world.chunkIndex(tx, ty, tz));
    const k = keyOf(L, tx, ty, tz);
    let e = emptyCache.get(k);
    if (e !== undefined) return e;
    e = true;
    for (let c = 0; c < 8 && e; c++) {
      const cx = tx * 2 + (c & 1),
        cy = ty * 2 + ((c >> 1) & 1),
        cz = tz * 2 + (c >> 2);
      if (cx < dims[L - 1].nx && cy < dims[L - 1].ny && cz < dims[L - 1].nz && !tileEmpty(L - 1, cx, cy, cz)) e = false;
    }
    emptyCache.set(k, e);
    return e;
  }

  /** Distância da câmera até a caixa do ladrilho (o y pesa menos, como em chunks.js). */
  function distTo(L, tx, ty, tz) {
    const s = dims[L].size;
    const dx = Math.max(tx * s - center.x, 0, center.x - (tx + 1) * s),
      dy = Math.max(ty * s - center.y, 0, center.y - (ty + 1) * s),
      dz = Math.max(tz * s - center.z, 0, center.z - (tz + 1) * s);
    return Math.hypot(dx, dy * 0.6, dz);
  }

  /* ---------------- redução: o ladrilho em 34³ voxels grossos ---------------- */
  function reduced(L, tx, ty, tz) {
    const out = new Uint8Array(P ** 3);
    if (L === 0) return world.padded(tx, ty, tz, out);
    const f = 1 << L;
    const o1 = f >> 2,
      o2 = (3 * f) >> 2; // amostras a 1/4 e 3/4 do bloco
    const offs = f === 2 ? [0, 1] : [o1, o2];
    const x0 = tx * CS - 1,
      y0 = ty * CS - 1,
      z0 = tz * CS - 1;
    for (let y = 0; y < P; y++)
      for (let z = 0; z < P; z++)
        for (let x = 0; x < P; x++) {
          const bx = (x0 + x) * f,
            by = (y0 + y) * f,
            bz = (z0 + z) * f;
          let solid = 0,
            wet = 0,
            top = AIR,
            topY = -1;
          for (const oy of offs)
            for (const oz of offs)
              for (const ox of offs) {
                const m = world.edge(bx + ox, by + oy, bz + oz);
                if (SOLID[m] && !PLANT[m]) {
                  solid++;
                  if (oy > topY) {
                    topY = oy;
                    top = m;
                  }
                } else if (isWater(m)) wet++;
              }
          out[x + P * (z + P * y)] = solid >= 4 ? top : wet >= 2 ? 15 : AIR;
        }
    return out;
  }

  /* ---------------- malhas ---------------- */
  function place(t, key, part) {
    const old = t[key];
    if (old) {
      group.remove(old);
      old.geometry.dispose();
      t[key] = null;
    }
    if (!part) return;
    const geo = geometry(part);
    const mesh = new THREE.Mesh(geo, key === 'water' ? waterMaterial : terrainMaterial);
    const s = dims[t.L].size;
    mesh.position.set(t.tx * s, t.ty * s, t.tz * s);
    mesh.scale.setScalar(VOXEL * dims[t.L].f);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.visible = false;
    if (key === 'solid') {
      mesh.castShadow = t.L <= 1;
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = terrainDepth;
    } else {
      mesh.receiveShadow = true;
      mesh.renderOrder = 2;
    }
    group.add(mesh);
    t[key] = mesh;
  }
  function tileOf(L, tx, ty, tz) {
    const k = keyOf(L, tx, ty, tz);
    let t = tiles.get(k);
    if (!t) tiles.set(k, (t = { k, L, tx, ty, tz, solid: null, water: null, built: false, pending: false, stale: false, seen: 0, shown: false }));
    return t;
  }
  function receive(t, { solid, water }) {
    if (disposed) return;
    t.pending = false;
    if (!tiles.has(t.k)) return; // descartado enquanto montava
    const vis = t.shown;
    place(t, 'solid', solid);
    place(t, 'water', water);
    if (t.solid) t.solid.visible = vis;
    if (t.water) t.water.visible = vis;
    t.built = true;
    if (t.stale) queue.add(t);
  }
  function request(t) {
    if (t.pending) return false;
    if (pool.workers.length && !pool.idle.length) return false;
    const vox = reduced(t.L, t.tx, t.ty, t.tz);
    t.stale = false;
    if (!pool.workers.length) {
      receive(t, meshChunk(vox));
      return true;
    }
    const w = pool.idle.pop();
    t.pending = true;
    const id = ++pool.seq;
    pool.jobs.set(id, data => receive(t, data));
    w.postMessage({ id, ci: t.k, version: 0, vox: vox.buffer }, [vox.buffer]);
    return true;
  }

  /* ---------------- o que aparece ---------------- */
  const queue = new Set();
  let scanN = 0;
  const showList = [];
  function visit(L, tx, ty, tz) {
    if (tx >= dims[L].nx || ty >= dims[L].ny || tz >= dims[L].nz) return;
    if (tileEmpty(L, tx, ty, tz)) return;
    const d = distTo(L, tx, ty, tz);
    if (d > viewDist) return;
    const t = tileOf(L, tx, ty, tz);
    t.seen = scanN;
    if (L > 0 && d < SPLIT * dims[L].size) {
      // perto: os filhos (se já estiverem prontos)
      let all = true;
      for (let c = 0; c < 8; c++) {
        const cx = tx * 2 + (c & 1),
          cy = ty * 2 + ((c >> 1) & 1),
          cz = tz * 2 + (c >> 2);
        if (cx >= dims[L - 1].nx || cy >= dims[L - 1].ny || cz >= dims[L - 1].nz || tileEmpty(L - 1, cx, cy, cz)) continue;
        // o filho fica guardado (mesmo pronto e ainda escondido): senão é descartado e refeito sem fim
        const ct = tileOf(L - 1, cx, cy, cz);
        ct.seen = scanN;
        if (!ct.built) {
          all = false;
          if (!ct.pending) queue.add(ct);
        }
      }
      // filhos prontos, ou este nem tem malha (começo da partida: monta só o que vai aparecer)
      if (all || !t.built) {
        for (let c = 0; c < 8; c++) visit(L - 1, tx * 2 + (c & 1), ty * 2 + ((c >> 1) & 1), tz * 2 + (c >> 2));
        return;
      }
    }
    if (!t.built && !t.pending) queue.add(t);
    showList.push(t);
  }

  function scan() {
    scanN++;
    showList.length = 0;
    const top = dims[maxL];
    const r = Math.ceil(viewDist / top.size) + 1;
    const ccx = Math.floor(center.x / top.size),
      ccz = Math.floor(center.z / top.size);
    for (let tz = Math.max(0, ccz - r); tz <= Math.min(top.nz - 1, ccz + r); tz++)
      for (let tx = Math.max(0, ccx - r); tx <= Math.min(top.nx - 1, ccx + r); tx++) for (let ty = 0; ty < top.ny; ty++) visit(maxL, tx, ty, tz);
    for (const t of tiles.values()) t.shown = false;
    for (const t of showList) t.shown = true;
    for (const [k, t] of tiles) {
      if (t.solid) t.solid.visible = t.shown;
      if (t.water) t.water.visible = t.shown;
      // fora de uso há um tempo: solta a malha
      if (!t.shown && scanN - t.seen > 12 && !t.pending) {
        place(t, 'solid', null);
        place(t, 'water', null);
        tiles.delete(k);
        queue.delete(t);
      }
    }
  }

  let scanTimer = 0;
  function update(camPos, dist, dt = 0.016, budget = 6) {
    center.copy(camPos);
    viewDist = dist;
    // o que mudou no mundo: o pedaço e os ladrilhos que o contêm, em todos os níveis
    for (const ci of world.dirty) {
      const cx = ci % world.ncx,
        rr = (ci - cx) / world.ncx,
        cz = rr % world.ncz,
        cy = (rr - cz) / world.ncz;
      for (let L = 0; L <= maxL; L++) {
        const k = keyOf(L, cx >> L, cy >> L, cz >> L);
        if (L > 0) emptyCache.delete(k);
        const t = tiles.get(k);
        if (t && (t.built || t.pending)) {
          t.stale = true;
          if (!t.pending) queue.add(t);
        }
      }
    }
    world.dirty.clear();
    scanTimer -= dt;
    if (scanTimer <= 0) {
      scanTimer = 0.2;
      scan();
    }
    if (!queue.size) return;
    // os mais perto primeiro; os níveis de cima custam mais (a redução é aqui): contam em dobro
    const list = [...queue].sort((a, b) => distTo(a.L, a.tx, a.ty, a.tz) - distTo(b.L, b.tx, b.ty, b.tz));
    let spent = 0;
    for (const t of list) {
      if (spent >= budget) break;
      if (!tiles.has(t.k)) {
        queue.delete(t);
        continue;
      }
      if (t.pending) continue;
      if (!request(t)) break;
      queue.delete(t);
      spent += t.L ? 2 : 1;
    }
  }

  /** Quanto falta para a vista inicial ficar pronta (0..1). */
  function progress() {
    scan();
    if (!showList.length) return queue.size ? 0 : 1;
    let done = 0;
    for (const t of showList) if (t.built) done++;
    // a vista está pronta quando o que aparece já tem malha e não há nada perto esperando
    return queue.size ? Math.min(0.99, done / showList.length) : done / showList.length;
  }

  function dispose() {
    for (const t of tiles.values()) {
      place(t, 'solid', null);
      place(t, 'water', null);
    }
    tiles.clear();
    group.parent?.remove(group);
    disposed = true;
    pool.users--;
  }

  function stats() {
    let shown = 0,
      pending = 0,
      qPending = 0,
      qGone = 0;
    for (const t of tiles.values()) {
      if (t.shown) shown++;
      if (t.pending) pending++;
    }
    for (const t of queue) {
      if (t.pending) qPending++;
      if (!tiles.has(t.k)) qGone++;
    }
    return { slots: tiles.size, shown, queue: queue.size, workers: pool.workers.length, pending, qPending, qGone, idle: pool.idle.length, jobs: pool.jobs.size };
  }

  return { group, update, progress, dispose, stats };
}
