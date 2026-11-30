/**
 * Salva e carrega o progresso no navegador, incluindo os buracos escavados perto do jogador.
 *
 * Robustez:
 * - formato versionado ({ v, app, t, s, f2, c2 }) com migração dos saves antigos (v1 sem "v", v2, v3…);
 *   "v" é a versão do FORMATO do save (só muda quando a estrutura muda); "app" é a versão do jogo
 *   que gravou (a do package.json);
 * - t / state.lastSavedAt = hora do save, usada para calcular os ganhos offline;
 * - cópia de segurança só com a economia em outra chave; se o save principal estiver corrompido,
 *   o jogo carrega a cópia (perde só os buracos escavados, nunca o dinheiro);
 * - se o navegador recusar o save completo (cota cheia), grava só a economia;
 * - números inválidos (NaN, infinito, negativos) voltam ao valor inicial em vez de quebrar o jogo.
 */
import { clamp } from '../core/math.js';
import { STORAGE_KEY, MAP_HALF } from '../config/constants.js';
import { VEHICLES, VEH_INDEX, LEGACY_VEHICLE_ORDER, TOOLS, LEGACY_TOOL_ORDER } from '../config/catalog.js';
import { FINE, COARSE, snowState, snowAt } from '../world/snowField.js';
import { groundAt, TOTAL_SNOW } from '../world/terrain.js';
import { state, replaceState, freshState, player, ride, view, chestSet } from './state.js';
import { crystalsFor, totalForCrystals, applyPerks } from './economy.js';
import { APP_VERSION } from '../../../shared/version.js';

/** Versão do formato do save. A chave continua a mesma para não perder o progresso de ninguém. */
export const SAVE_VERSION = 5;
/** Cópia de segurança só com a economia (pequena), regravada a cada save. */
export const BACKUP_KEY = STORAGE_KEY + '.bak';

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
export const persistence = { disabled: false, lastOk: true, loadedFrom: null };

/** Converte saves antigos para o formato atual. Devolve null se não for um save válido. */
export function migrate(d) {
  if (!d || typeof d !== 'object' || !d.s || typeof d.s !== 'object') return null;
  const v = d.v || 1;
  if (v < 2) {
    // v1 (jogo original): sem hora do save (não há ganho offline na primeira abertura) e sem prestígio.
    // O "ganho na temporada" de lá veio da economia antiga, muito mais generosa: levado para cá, ele
    // daria centenas de cristais no primeiro novo inverno. A temporada recomeça do zero na conversão;
    // o histórico fica em legacyEarned (não conta para cristais). Dinheiro e compras continuam como estavam.
    // (Um save novo que passou pelo jogo original volta sem "v", mas mantém totalEarned: esse não zera.)
    // Os cristais vêm do ganho total (totalEarned): o da economia antiga fica só como histórico.
    if (d.s.totalEarned === undefined) {
      d.s.legacyEarned = d.s.earned ?? 0;
      d.s.totalEarned = 0;
      d.s.earned = 0;
    }
    d.s.lastSavedAt = 0;
    d.v = 2;
  }
  if (d.v < 3) {
    // v2 → v3 (versão 1.2.0): entraram 5 veículos entre os antigos. own/vc/cur guardavam a posição na
    // lista antiga de 7; passam para a lista nova. Se as listas já têm o tamanho novo (save novo que
    // passou por uma versão antiga e voltou), já estão na ordem nova e não mexemos.
    const s = d.s;
    if (!Array.isArray(s.own) || s.own.length <= LEGACY_VEHICLE_ORDER.length) {
      const remap = (arr, fill) => {
        const out = Array(VEHICLES.length).fill(fill);
        (Array.isArray(arr) ? arr : []).forEach((x, i) => {
          const id = LEGACY_VEHICLE_ORDER[i];
          if (id) out[VEH_INDEX[id]] = x;
        });
        return out;
      };
      s.own = remap(s.own, false);
      s.vc = remap(s.vc, 0);
      if (typeof s.cur === 'number' && s.cur >= 0) s.cur = VEH_INDEX[LEGACY_VEHICLE_ORDER[s.cur]] ?? -1;
    }
    d.v = 3;
  }
  if (d.v < 4) {
    // v3 → v4 (versão 1.3.0): os cristais passaram a vir de (ganho total)^0,2 em vez de √. Quem já tem
    // cristais pela conta antiga não perde nenhum: o ganho total vira o equivalente na conta nova, para o
    // próximo cristal continuar exigindo mais do que já foi feito.
    const s = d.s;
    if ((s.crystals || 0) > crystalsFor(s.totalEarned || 0)) s.totalEarned = totalForCrystals(s.crystals);
    d.v = 4;
  }
  if (d.v < 5) {
    // v4 → v5 (versão 1.4.0): entraram ferramentas no meio da lista; a ferramenta comprada continua a mesma
    const id = LEGACY_TOOL_ORDER[d.s.tool | 0];
    if (id) d.s.tool = TOOLS.findIndex(t => t.id === id);
    d.v = 5;
  }
  return d;
}

/** Campos numéricos que podem ser negativos (posição, ângulos, veículo atual = -1). */
const SIGNED = new Set(['px', 'pz', 'yaw', 'pitch', 'cur']);
/** Corrige campos com tipo ou valor inválido usando o estado inicial como referência. */
export function sanitize(s) {
  const f = freshState(),
    out = { ...s };
  for (const k of Object.keys(f)) {
    const ref = f[k],
      v = out[k];
    if (typeof ref === 'number') out[k] = typeof v === 'number' && isFinite(v) ? (SIGNED.has(k) ? v : Math.max(0, v)) : ref;
    else if (typeof ref === 'boolean') out[k] = typeof v === 'boolean' ? v : ref;
    else if (Array.isArray(ref)) {
      const a = Array.isArray(v) ? v.slice() : [];
      if (typeof ref[0] === 'number') for (let i = 0; i < ref.length; i++) a[i] = isFinite(a[i]) ? Math.max(0, +a[i]) : ref[i];
      if (typeof ref[0] === 'boolean') for (let i = 0; i < ref.length; i++) a[i] = !!a[i];
      out[k] = a;
    } else if (ref && typeof ref === 'object') out[k] = v && typeof v === 'object' ? { ...ref, ...v } : ref;
  }
  if (!Array.isArray(out.postos)) out.postos = [];
  if (!Array.isArray(out.chests)) out.chests = [];
  return out;
}

function read(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? migrate(JSON.parse(raw)) : null;
  } catch (e) {
    return null;
  }
}

export function save() {
  if (persistence.disabled) return;
  state.px = player.x;
  state.pz = player.z;
  state.yaw = view.yaw;
  state.pitch = view.pitch;
  state.vp = { x: ride.x, z: ride.z, yaw: ride.yaw, alt: ride.alt };
  state.lastSavedAt = Date.now();
  const head = { v: SAVE_VERSION, app: APP_VERSION, t: state.lastSavedAt, s: state };
  let eco;
  try {
    eco = JSON.stringify(head);
    localStorage.setItem(BACKUP_KEY, eco);
  } catch (e) {}
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...head, f2: dumpLayer(FINE, 64), c2: dumpLayer(COARSE, 256) }));
    persistence.lastOk = true;
  } catch (e) {
    // cota cheia ou navegador recusando: guarda pelo menos a economia no save principal
    try {
      localStorage.setItem(STORAGE_KEY, eco);
      persistence.lastOk = true;
    } catch (e2) {
      persistence.lastOk = false;
    }
  }
}
/** Lê o save (ou a cópia de segurança) e posiciona jogador, veículo e câmera. */
export function load() {
  let d = read(STORAGE_KEY);
  persistence.loadedFrom = d ? 'principal' : null;
  if (!d) {
    d = read(BACKUP_KEY);
    if (d) persistence.loadedFrom = 'cópia de segurança';
  }
  try {
    if (d) {
      replaceState(sanitize(d.s));
      if (!state.lastSavedAt && d.t) state.lastSavedAt = d.t;
      (d.f2 || []).forEach(([k, s]) => FINE.m.set(k, dec(s)));
      (d.c2 || []).forEach(([k, s]) => COARSE.m.set(k, dec(s)));
    }
  } catch (e) {
    FINE.m.clear();
    COARSE.m.clear();
  }
  snowState.gf = state.remH / TOTAL_SNOW;
  if (Math.abs(state.px) > MAP_HALF - 100 || Math.abs(state.pz) > MAP_HALF - 100) {
    state.px = 0;
    state.pz = 6;
    state.inV = false;
  }
  if (Math.abs(state.vp.x) > MAP_HALF - 300 || Math.abs(state.vp.z) > MAP_HALF - 300)
    state.vp = { x: 0, z: -12, yaw: 0, alt: 25 };
  state.postos = state.postos.filter(p => p && Math.abs(p.x) < MAP_HALF && Math.abs(p.z) < MAP_HALF);
  if (state.cur >= 0 && !state.own[state.cur]) state.cur = -1;
  if (state.cur < 0) state.inV = false;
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
  applyPerks(); // lembranças do inverno já conquistadas
}
export const clearSave = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(BACKUP_KEY);
  } catch (e) {}
};
