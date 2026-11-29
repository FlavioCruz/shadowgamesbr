/** Salva e carrega o progresso no navegador, incluindo os buracos escavados perto do jogador. */
import { clamp } from '../core/math.js';
import { STORAGE_KEY, MAP_HALF } from '../config/constants.js';
import { FINE, COARSE, snowState, snowAt } from '../world/snowField.js';
import { groundAt, TOTAL_SNOW } from '../world/terrain.js';
import { state, replaceState, freshState, player, ride, view, chestSet } from './state.js';

function enc(a) {
  const u = new Int16Array(4096);
  for (let i = 0; i < 4096; i++) u[i] = clamp(Math.round(a[i] * 20), -32767, 32767);
  const b = new Uint8Array(u.buffer);
  let s = '';
  for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode.apply(null, b.subarray(i, i + 4096));
  return btoa(s);
}
function dec(s) {
  const bin = atob(s),
    b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  const u = new Int16Array(b.buffer),
    a = new Float32Array(4096);
  for (let i = 0; i < 4096; i++) a[i] = u[i] / 20;
  return a;
}
function dumpLayer(L, cs) {
  const out = [];
  for (const [k, a] of L.m) {
    const cx = Math.floor(k / 6e5) - 3e5,
      cz = (k % 6e5) - 3e5;
    out.push([Math.hypot(cx * cs - player.x, cz * cs - player.z), k, a]);
  }
  out.sort((a, b) => a[0] - b[0]);
  return out.slice(0, 90).map(o => [o[1], enc(o[2])]);
}
export const persistence = { disabled: false };
export function save() {
  if (persistence.disabled) return;
  try {
    state.px = player.x;
    state.pz = player.z;
    state.yaw = view.yaw;
    state.pitch = view.pitch;
    state.vp = { x: ride.x, z: ride.z, yaw: ride.yaw, alt: ride.alt };
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ s: state, f2: dumpLayer(FINE, 64), c2: dumpLayer(COARSE, 256) })
    );
  } catch (e) {}
}
/** Lê o save (se houver) e posiciona jogador, veículo e câmera. */
export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (d && d.s) {
      const f = freshState();
      replaceState(d.s);
      ['help', 'own', 'vc'].forEach(k => {
        while (state[k].length < f[k].length) state[k].push(f[k][state[k].length]);
      });
      (d.f2 || []).forEach(([k, s]) => FINE.m.set(k, dec(s)));
      (d.c2 || []).forEach(([k, s]) => COARSE.m.set(k, dec(s)));
    }
  } catch (e) {
    replaceState();
  }
  snowState.gf = state.remH / TOTAL_SNOW;
  if (Math.abs(state.px) > MAP_HALF - 100 || Math.abs(state.pz) > MAP_HALF - 100) {
    state.px = 0;
    state.pz = 6;
    state.inV = false;
  }
  if (Math.abs(state.vp.x) > MAP_HALF - 300 || Math.abs(state.vp.z) > MAP_HALF - 300)
    state.vp = { x: 0, z: -12, yaw: 0, alt: 25 };
  state.postos = state.postos.filter(p => Math.abs(p.x) < MAP_HALF && Math.abs(p.z) < MAP_HALF);
  Object.assign(player, {
    x: state.px,
    z: state.pz,
    y: groundAt(state.px, state.pz) + snowAt(state.px, state.pz),
    vy: 0,
    ground: true
  });
  view.yaw = state.yaw;
  view.pitch = state.pitch;
  Object.assign(ride, {
    x: state.vp.x,
    z: state.vp.z,
    yaw: state.vp.yaw,
    alt: state.vp.alt || 25,
    speed: 0,
    pitch: 0,
    roll: 0
  });
  ride.y = groundAt(ride.x, ride.z) + snowAt(ride.x, ride.z);
  chestSet.clear();
  state.chests.forEach(k => chestSet.add(k));
}
export const clearSave = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {}
};
