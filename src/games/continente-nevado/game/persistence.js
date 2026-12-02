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
import { STORAGE_KEY, LEVELS_KEY, MULTI_KEY, MAP_HALF } from '../config/constants.js';
import { isLevels, isMulti, isMapMode } from '../config/mode.js';
import { lvl, setLevel, setMultiMap, confine } from '../world/level.js';
import { VEHICLES, VEH_INDEX, LEGACY_VEHICLE_ORDER, TOOLS, LEGACY_TOOL_ORDER, VEHICLE_UPGRADES as VU, FLEET, UPGRADES as U } from '../config/catalog.js';
import { FINE, COARSE, snowState, snowAt } from '../world/snowField.js';
import { groundAt, snowBaseAt, TOTAL_SNOW, setTotalSnow } from '../world/terrain.js';
import { state, replaceState, freshState, player, ride, view, chestSet } from './state.js';
import { crystalsFor, totalForCrystals, applyPerks } from './economy.js';
import { gameVersion } from '../../../shared/version.js';
import { isClient } from '../net/session.js';
import { bindIceSave, resetIce } from '../world/ice.js';
import { LOOSE_F, LOOSE_C } from '../world/snowField.js';

const APP_VERSION = gameVersion('continente-nevado');

/** Versão do formato do save. A chave continua a mesma para não perder o progresso de ninguém. */
export const SAVE_VERSION = 8;
/** Chave do save do modo atual (cada modo tem o seu) e da cópia de segurança só com a economia. */
export const saveKey = () => (isMulti() ? MULTI_KEY : isLevels() ? LEVELS_KEY : STORAGE_KEY);
export const backupKey = () => saveKey() + '.bak';
/** Mantido para quem lia a constante (modo Infinito). */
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
/*
 * Modo Níveis: o nível inteiro precisa ficar salvo (o que foi limpo não volta). Cada célula vira
 * "intocada", "limpa", a fração escavada da neve dela (1 byte) ou, se não couber, o valor em metros;
 * sequências do mesmo tipo são comprimidas (um trecho limpo de 64×64 células ocupa poucos bytes).
 * Byte de cabeçalho: 2 bits de tipo (0 intocada, 1 limpa, 2 frações, 3 metros) e 6 bits = quantidade − 1.
 */
const cellXZ = (k, n, res) => {
  const cx = Math.floor(k / 6e5) - 3e5,
    cz = (k % 6e5) - 3e5;
  return [(cx * 64 + (n & 63)) * res, (cz * 64 + (n >> 6)) * res];
};
export function encLevel(k, a, res) {
  const out = [],
    kind = new Uint8Array(4096),
    frac = new Uint8Array(4096),
    keep = 1 - snowState.gf;
  for (let n = 0; n < 4096; n++) {
    const v = a[n];
    if (v === 0) continue;
    const [x, z] = cellXZ(k, n, res),
      b = snowBaseAt(x, z) * keep;
    if (v > 0 && v >= b - 0.003) kind[n] = 1;
    else if (v > 0 && b > 0.01 && b < 5) {
      // fração (1 byte) só onde a coluna é rasa: 1/255 de 5 m = 2 cm; nas fundas, metros (5 cm)
      kind[n] = 2;
      frac[n] = Math.min(255, Math.round((v / b) * 255));
    } else kind[n] = 3;
  }
  for (let n = 0; n < 4096; ) {
    const t = kind[n];
    let c = 1;
    while (n + c < 4096 && c < 64 && kind[n + c] === t) c++;
    out.push((t << 6) | (c - 1));
    for (let q = 0; q < c; q++)
      if (t === 2) out.push(frac[n + q]);
      else if (t === 3) {
        const v = clamp(Math.round(a[n + q] * 20), -32767, 32767) & 0xffff;
        out.push(v & 255, v >> 8);
      }
    n += c;
  }
  let str = '';
  for (let i = 0; i < out.length; i += 4096) str += String.fromCharCode.apply(null, out.slice(i, i + 4096));
  return btoa(str);
}
export function decLevel(k, str, res) {
  const bin = atob(str),
    a = new Float32Array(4096),
    keep = 1 - snowState.gf;
  let n = 0;
  for (let i = 0; i < bin.length && n < 4096; ) {
    const h = bin.charCodeAt(i++),
      t = h >> 6,
      c = (h & 63) + 1;
    for (let q = 0; q < c && n < 4096; q++, n++) {
      if (t === 0) continue;
      const [x, z] = t === 3 ? [0, 0] : cellXZ(k, n, res);
      if (t === 1) a[n] = snowBaseAt(x, z) * keep + 0.01;
      else if (t === 2) a[n] = (bin.charCodeAt(i++) / 255) * snowBaseAt(x, z) * keep;
      else {
        let v = bin.charCodeAt(i) | (bin.charCodeAt(i + 1) << 8);
        if (v > 32767) v -= 65536;
        a[n] = v / 20;
        i += 2;
      }
    }
  }
  return a;
}
const dumpAll = (L, res) => [...L.m].map(([k, a]) => [k, encLevel(k, a, res)]);
export const persistence = { disabled: false, lastOk: true, loadedFrom: null };
/** Multijogador: o mapa escavado inteiro, comprimido, para mandar a quem entra na sala. */
export const exportWorld = () => ({ gf: snowState.gf, f3: dumpAll(FINE, 1), c3: dumpAll(COARSE, 4), ice: state.ice });
export function importWorld(w) {
  FINE.m.clear();
  COARSE.m.clear();
  FINE.lk = COARSE.lk = NaN;
  FINE.la = COARSE.la = null;
  snowState.gf = w.gf || 0;
  (w.f3 || []).forEach(([k, s]) => FINE.m.set(k, decLevel(k, s, 1)));
  (w.c3 || []).forEach(([k, s]) => COARSE.m.set(k, decLevel(k, s, 4)));
  state.ice = w.ice && typeof w.ice === 'object' ? w.ice : {};
  resetIce();
  bindIceSave(state.ice);
}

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
  if (d.v < 6) {
    // v5 → v6 (versão 2.0.0): a Exportação de neve virou o botão Vender funil e o Motor dos veículos
    // passou a parar na velocidade máxima (nível 7). O dinheiro gasto no que saiu volta para o jogador.
    const s = d.s;
    let back = 0;
    for (let l = 0; l < (s.export | 0); l++) back += Math.round(1500 * Math.pow(2.6, l)); // preço antigo
    delete s.export;
    if (Array.isArray(s.vup))
      VEHICLES.forEach((V, i) => {
        const lv = s.vup[i * 3] | 0;
        for (let l = VU[0].max; l < lv; l++) back += Math.round(V.c * VU[0].c0 * Math.pow(VU[0].g, l));
        if (lv > VU[0].max) s.vup[i * 3] = VU[0].max;
      });
    if (back > 0 && isFinite(back)) {
      s.money = (s.money || 0) + back;
      s.refund = back; // mostrado uma vez na tela inicial
    }
    d.v = 6;
  }
  if (d.v < 7) {
    // v6 → v7 (versão 2.6.0): os ajudantes passaram a ter um limite por tipo (5; as estruturas da base, 1)
    // e a melhoria Velocidade no lugar de comprar sem fim. Quem tinha mais que o limite fica com o limite
    // e recebe de volta o que pagou pelos que sobraram (pelo preço da época).
    const s = d.s;
    let back = 0;
    if (Array.isArray(s.help))
      FLEET.forEach((F, i) => {
        const n = Math.floor(+s.help[i] || 0);
        for (let j = F.max; j < n; j++) back += Math.round(F.c * Math.pow(U.fleetGrowth, j));
        if (n > F.max) s.help[i] = F.max;
      });
    if (back > 0 && isFinite(back)) {
      s.money = (s.money || 0) + back;
      s.refundHelp = back; // mostrado uma vez na tela inicial
    }
    d.v = 7;
  }
  if (d.v < 8) {
    // v7 → v8 (versão 2.8.0): o dirigível e a fortaleza trocaram de lugar (o dirigível agora é o maior e o
    // último). own/vc/vup/cur guardam a posição na lista: quem tinha um continua com o mesmo veículo.
    swapVehicleSlots(d.s, 10, 11);
    for (const loadout of Object.values(d.s.mp || {})) if (loadout && typeof loadout === 'object') swapVehicleSlots(loadout, 10, 11);
    d.v = 8;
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
  if (persistence.disabled || isClient()) return; // quem entrou na sala de outro não grava o mapa (o anfitrião grava)
  state.px = player.x;
  state.pz = player.z;
  state.yaw = view.yaw;
  state.pitch = view.pitch;
  state.vp = { x: ride.x, z: ride.z, yaw: ride.yaw, alt: ride.alt };
  state.lastSavedAt = Date.now();
  if (isMapMode()) state.lgf = snowState.gf;
  const head = { v: SAVE_VERSION, app: APP_VERSION, t: state.lastSavedAt, s: state };
  let eco;
  try {
    eco = JSON.stringify(head);
    localStorage.setItem(backupKey(), eco);
  } catch (e) {}
  try {
    const holes = isMapMode() ? { f3: dumpAll(FINE, 1), c3: dumpAll(COARSE, 4) } : { f2: dumpLayer(FINE, 64), c2: dumpLayer(COARSE, 256) };
    localStorage.setItem(saveKey(), JSON.stringify({ ...head, ...holes }));
    persistence.lastOk = true;
  } catch (e) {
    // cota cheia ou navegador recusando: guarda pelo menos a economia no save principal
    try {
      localStorage.setItem(saveKey(), eco);
      persistence.lastOk = true;
    } catch (e2) {
      persistence.lastOk = false;
    }
  }
}
/** Troca dois veículos de lugar no que o save guarda por posição (comprado, carga, melhorias e o em uso). */
function swapVehicleSlots(s, a, b) {
  const swap = (arr, i, j) => {
    if (Array.isArray(arr) && arr.length > Math.max(i, j)) [arr[i], arr[j]] = [arr[j], arr[i]];
  };
  swap(s.own, a, b);
  swap(s.vc, a, b);
  for (let k = 0; k < 3; k++) swap(s.vup, a * 3 + k, b * 3 + k);
  if (s.cur === a) s.cur = b;
  else if (s.cur === b) s.cur = a;
}
/** Lê o save (ou a cópia de segurança) e posiciona jogador, veículo e câmera. */
export function load() {
  let d = read(saveKey());
  persistence.loadedFrom = d ? 'principal' : null;
  if (!d) {
    d = read(backupKey());
    if (d) persistence.loadedFrom = 'cópia de segurança';
  }
  if (d) replaceState(sanitize(d.s));
  if (isMapMode()) {
    // o nível precisa existir antes de ler os buracos (as células limpas dependem da neve do nível)
    if (isMulti()) setMultiMap();
    else {
      setLevel(state.lv);
      state.lv = lvl.n;
    }
    setTotalSnow(lvl.total);
    snowState.gf = clamp(state.lgf || 0, 0, 1);
  } else snowState.gf = state.remH / TOTAL_SNOW;
  try {
    if (d) {
      if (!state.lastSavedAt && d.t) state.lastSavedAt = d.t;
      (d.f2 || []).forEach(([k, s]) => FINE.m.set(k, dec(s)));
      (d.c2 || []).forEach(([k, s]) => COARSE.m.set(k, dec(s)));
      (d.f3 || []).forEach(([k, s]) => FINE.m.set(k, decLevel(k, s, 1)));
      (d.c3 || []).forEach(([k, s]) => COARSE.m.set(k, decLevel(k, s, 4)));
    }
  } catch (e) {
    FINE.m.clear();
    COARSE.m.clear();
  }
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
  if (isMapMode() && (state.lvT || 0) < 0.5 && !state.inV) {
    Object.assign(state, { px: lvl.spawn.x, pz: lvl.spawn.z, yaw: lvl.spawn.yaw, pitch: -0.12 });
    state.vp = { x: lvl.spawn.x + 4, z: lvl.z1 + 2, yaw: 0, alt: 25 };
  }
  if (isMapMode()) {
    // dentro da área do nível
    const p = { x: state.px, z: state.pz };
    confine(p, 2);
    state.px = p.x;
    state.pz = p.z;
    confine(state.vp, 4);
  }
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
  if (!state.ice || typeof state.ice !== 'object' || Array.isArray(state.ice)) state.ice = {};
  resetIce();
  bindIceSave(state.ice); // formações de gelo já mexidas
  LOOSE_F.m.clear();
  LOOSE_C.m.clear();
  applyPerks(); // lembranças do inverno já conquistadas
}
export const clearSave = () => {
  try {
    localStorage.removeItem(saveKey());
    localStorage.removeItem(backupKey());
  } catch (e) {}
};
