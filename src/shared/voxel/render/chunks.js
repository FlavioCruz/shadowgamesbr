/**
 * As malhas dos pedaços do mundo: pede aos workers a malha de cada pedaço perto da câmera (os mais
 * próximos primeiro), troca a malha quando o pedaço muda (explosão, fogo, água) e esconde/descarta o
 * que ficou longe. Sem suporte a worker (ou nos testes), monta na linha principal mesmo.
 */
import * as THREE from 'three';
import { CS } from '../voxels.js';
import { VOXEL } from '../materials.js';
import { meshChunk } from './mesher.js';
import { terrainMaterial, terrainLocal, terrainDepth, waterMaterial } from './materials.js';

const SIZE = CS * VOXEL; // 16 m

function geometry(part) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(part.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(part.nor, 3, true));
  g.setAttribute('color', new THREE.BufferAttribute(part.col, 3, true));
  g.setAttribute('aMat', new THREE.BufferAttribute(part.mat, 1));
  g.setIndex(new THREE.BufferAttribute(part.idx, 1));
  g.computeBoundingSphere();
  return g;
}

/* Os workers que montam as malhas são de todos (o mundo e cada navio usam os mesmos). */
const pool = { workers: [], idle: [], jobs: new Map(), seq: 0, tried: false, users: 0 };
function startPool() {
  if (pool.tried) return;
  pool.tried = true;
  try {
    const n = Math.max(1, Math.min(4, (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4) - 1));
    for (let i = 0; i < n; i++) {
      const w = new Worker(new URL('./mesher.worker.js', import.meta.url), { type: 'module' });
      w.onmessage = e => {
        pool.idle.push(w);
        const done = pool.jobs.get(e.data.id);
        pool.jobs.delete(e.data.id);
        done?.(e.data);
      };
      w.onerror = () => {
        // worker quebrou: segue sem ele
        pool.workers = pool.workers.filter(x => x !== w);
        pool.idle = pool.idle.filter(x => x !== w);
      };
      pool.workers.push(w);
      pool.idle.push(w);
    }
  } catch {
    pool.workers = [];
  }
}

/**
 * opts.local: a malha fica nas coordenadas do próprio mundo (um navio que anda e gira): o desenho dos
 * materiais acompanha o barco em vez de "escorregar" por ele. opts.parent: onde pendurar as malhas.
 */
export function createChunkView(world, scene, opts = {}) {
  const group = new THREE.Group();
  (opts.parent || scene).add(group);
  const local = !!opts.local;
  const slots = new Map(); // ci → { solid, water, version, pending }
  const queue = new Set(); // pedaços esperando malha
  startPool();
  pool.users++;
  let disposed = false;
  const center = new THREE.Vector3();
  let viewDist = 200;

  const coords = ci => {
    const cx = ci % world.ncx,
      r = (ci - cx) / world.ncx,
      cz = r % world.ncz,
      cy = (r - cz) / world.ncz;
    return [cx, cy, cz];
  };
  const distTo = ci => {
    const [cx, cy, cz] = coords(ci);
    const x = (cx + 0.5) * SIZE,
      y = (cy + 0.5) * SIZE,
      z = (cz + 0.5) * SIZE;
    return Math.hypot(x - center.x, (y - center.y) * 0.6, z - center.z);
  };

  function place(slot, key, part, ci) {
    const old = slot[key];
    if (old) {
      group.remove(old);
      old.geometry.dispose();
      slot[key] = null;
    }
    if (!part) return;
    const geo = geometry(part);
    const mesh = new THREE.Mesh(geo, key === 'water' ? waterMaterial : local ? terrainLocal : terrainMaterial);
    const [cx, cy, cz] = coords(ci);
    if (local) {
      geo.translate(cx * CS, cy * CS, cz * CS);
      geo.computeBoundingSphere();
    } else mesh.position.set(cx * SIZE, cy * SIZE, cz * SIZE);
    mesh.scale.setScalar(VOXEL);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    if (key === 'solid') {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.customDepthMaterial = terrainDepth;
    } else {
      mesh.receiveShadow = true;
      mesh.renderOrder = 2;
    }
    group.add(mesh);
    slot[key] = mesh;
  }

  function receive({ ci, version, solid, water }) {
    if (disposed) return;
    const slot = slots.get(ci);
    if (!slot) return;
    slot.pending = false;
    place(slot, 'solid', solid, ci);
    place(slot, 'water', water, ci);
    slot.version = version;
    slot.built = true;
    if (world.version[ci] !== version) queue.add(ci); // mudou enquanto montava
  }

  function request(ci) {
    let slot = slots.get(ci);
    if (!slot) slots.set(ci, (slot = { solid: null, water: null, version: -1, pending: false, built: false }));
    if (slot.pending) return false;
    const [cx, cy, cz] = coords(ci);
    const vox = world.padded(cx, cy, cz, new Uint8Array((CS + 2) ** 3));
    const version = world.version[ci];
    if (!pool.workers.length) {
      receive({ ci, version, ...meshChunk(vox) });
      return true;
    }
    const w = pool.idle.pop();
    if (!w) return false;
    slot.pending = true;
    const id = ++pool.seq;
    pool.jobs.set(id, receive);
    w.postMessage({ id, ci, version, vox: vox.buffer }, [vox.buffer]);
    return true;
  }

  /** Todos os pedaços com algo a desenhar dentro de `dist` de (x, z). */
  function wanted(dist) {
    const out = [];
    const r = Math.ceil(dist / SIZE) + 1;
    const ccx = Math.floor(center.x / SIZE),
      ccz = Math.floor(center.z / SIZE);
    for (let cz = Math.max(0, ccz - r); cz <= Math.min(world.ncz - 1, ccz + r); cz++)
      for (let cx = Math.max(0, ccx - r); cx <= Math.min(world.ncx - 1, ccx + r); cx++)
        for (let cy = 0; cy < world.ncy; cy++) {
          const ci = world.chunkIndex(cx, cy, cz);
          if (world.chunkEmpty(ci)) continue;
          if (distTo(ci) <= dist + SIZE) out.push(ci);
        }
    return out;
  }

  let scanTimer = 0;
  /** A cada quadro: pede malhas novas, refaz as que mudaram e esconde o que está longe. */
  function update(camPos, dist, dt = 0.016, budget = 6) {
    center.copy(camPos);
    viewDist = dist;
    for (const ci of world.dirty) {
      const slot = slots.get(ci);
      if (slot && (slot.built || slot.pending)) queue.add(ci);
      else if (!world.chunkEmpty(ci) && distTo(ci) < viewDist + SIZE) queue.add(ci);
    }
    world.dirty.clear();
    scanTimer -= dt;
    if (scanTimer <= 0) {
      scanTimer = 0.25;
      for (const ci of wanted(viewDist)) {
        const slot = slots.get(ci);
        if (!slot || (!slot.built && !slot.pending)) queue.add(ci);
      }
      // esconde o que está longe; descarta o que está muito longe
      for (const [ci, slot] of slots) {
        const d = distTo(ci);
        const vis = d < viewDist + SIZE;
        if (slot.solid) slot.solid.visible = vis;
        if (slot.water) slot.water.visible = vis;
        if (d > viewDist + SIZE * 4 && !slot.pending) {
          place(slot, 'solid', null, ci);
          place(slot, 'water', null, ci);
          slots.delete(ci);
        }
      }
    }
    if (!queue.size) return;
    const list = [...queue].sort((a, b) => distTo(a) - distTo(b));
    let sent = 0;
    for (const ci of list) {
      if (sent >= budget || (pool.workers.length && !pool.idle.length)) break;
      const slot = slots.get(ci);
      if (slot?.pending) continue;
      if (request(ci)) {
        queue.delete(ci);
        sent++;
      }
    }
  }

  /** Quanto falta para a vista inicial ficar pronta (0..1). */
  function progress() {
    const list = wanted(viewDist);
    if (!list.length) return 1;
    let done = 0;
    for (const ci of list) if (slots.get(ci)?.built) done++;
    return done / list.length;
  }

  function dispose() {
    for (const [ci, slot] of slots) {
      place(slot, 'solid', null, ci);
      place(slot, 'water', null, ci);
    }
    slots.clear();
    group.parent?.remove(group);
    disposed = true;
    pool.users--;
  }

  return { group, update, progress, dispose, stats: () => ({ slots: slots.size, queue: queue.size, workers: pool.workers.length }) };
}
