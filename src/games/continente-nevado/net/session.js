/**
 * Sessão do multijogador (até 4 jogadores, tudo compartilhado).
 *
 * Quem cria a sala é o ANFITRIÃO: o jogo dele é o de verdade para o que é de todos (caixa, funil,
 * fábrica, frota, postos, decoração, a neve que a frota afina) e para a ordem das escavações. Cada
 * jogador anda, dirige e cava no próprio navegador (sem atraso) e avisa o anfitrião, que aplica a
 * escavação no mapa dele e repassa, na ordem em que aplicou, para os outros. Ferramenta, trenó, botas e
 * veículos são de cada jogador, mas pagos com o caixa da sala (o anfitrião desconta e libera).
 *
 * Mensagens (objetos pequenos, ~15 por segundo por jogador):
 *   jogador → anfitrião: hello, pose, digs, unload, buy, act, loadout
 *   anfitrião → jogador: welcome (estado + mapa escavado), shared, digs, poses, players, grant, deny, done, full
 */
import { t } from '../i18n.js';
import { hostRoom, joinRoom } from './transport.js';
import { PLAYER_KEY } from '../config/constants.js';
import { MULTI } from '../config/levels.js';
import { state, player, ride, view, replaceState, freshState } from '../game/state.js';
import { digAt, snowState, FINE, COARSE, collapseHooks } from '../world/snowField.js';
import { exportWorld, importWorld } from '../game/persistence.js';
import { earnings } from '../game/economy.js';
import { crewSnap, applyCrewSnap } from '../game/helpers.js';

/** Campos de todos (o anfitrião manda) e de cada jogador (cada um guarda o seu). */
export const SHARED = ['money', 'hop', 'men', 'stock', 'motor', 'lines', 'deco', 'auto', 'help', 'hsp', 'postos', 'det', 'tele', 'remH', 'remP', 'earned', 'totalEarned', 'lvT', 'lgf', 'day'];
export const PERSONAL = ['tool', 'sled', 'boots', 'fup', 'own', 'cur', 'vc', 'vup', 'inV', 'bag'];
/** Cores dos casacos dos jogadores (vaga 0 = anfitrião). */
export const PLAYER_COLORS = [0xe5483d, 0x2f5fb3, 0x3f9b56, 0xf08a24];

/* ---------- quem é este navegador (id fixo e nome) ---------- */
function loadMe() {
  try {
    const m = JSON.parse(localStorage.getItem(PLAYER_KEY) || 'null');
    if (m && m.pid) return m;
  } catch (e) {}
  const pid = Math.random().toString(36).slice(2, 10);
  return { pid, name: t('Jogador {id}', { id: pid.slice(0, 3).toUpperCase() }) };
}
export const net = {
  role: null, // 'host' | 'client' | null
  code: '',
  me: typeof localStorage === 'undefined' ? { pid: 'teste', name: 'Teste' } : loadMe(),
  color: 0,
  players: new Map(), // pid → { pid, name, color, host }
  poses: new Map(), // pid → { p, t } (posição mais recente de cada um, menos a minha)
  peer: null,
  conn: null, // (jogador) conexão com o anfitrião
  conns: new Map(), // (anfitrião) pid → conexão
  listeners: new Set()
};
export const isClient = () => net.role === 'client';
export const isHost = () => net.role === 'host';
export const netActive = () => net.role !== null;
export function setMyName(name) {
  net.me.name = String(name || '').trim().slice(0, 16) || net.me.name;
  try {
    localStorage.setItem(PLAYER_KEY, JSON.stringify(net.me));
  } catch (e) {}
}
/** A interface se inscreve aqui para saber de entradas, saídas e avisos ({type, …}). */
export const onNet = fn => net.listeners.add(fn);
const emit = ev => net.listeners.forEach(fn => fn(ev));

/* ---------- estado compartilhado ---------- */
const sharedSnap = () => {
  const s = {};
  for (const k of SHARED) s[k] = state[k];
  s.lgf = snowState.gf;
  s.rate = earnings.rate;
  return s;
};
const personalSnap = () => {
  const s = {};
  for (const k of PERSONAL) s[k] = state[k];
  return s;
};
function applyShared(s) {
  const fleetChanged = JSON.stringify(s.help) !== JSON.stringify(state.help),
    postosChanged = (s.postos || []).length !== (state.postos || []).length;
  for (const k of SHARED) if (s[k] !== undefined) state[k] = s[k];
  snowState.gf = s.lgf || 0;
  earnings.rate = s.rate || 0;
  if (fleetChanged) emit({ type: 'fleet' });
  if (postosChanged) emit({ type: 'postos' });
}
const playersList = () => [...net.players.values()];

/* ---------- pose deste jogador (o que os outros veem) ---------- */
function myPose(dig) {
  const p = { x: player.x, y: player.y, z: player.z, yaw: view.yaw, inV: state.inV, cur: state.cur, tool: state.tool, dig: !!dig };
  if (state.cur >= 0) Object.assign(p, { vx: ride.x, vy: ride.y, vz: ride.z, vyaw: ride.yaw, vp: ride.pitch, vr: ride.roll, sp: ride.speed });
  return p;
}

/* ---------- escavações ---------- */
const digOut = []; // (jogador) minhas escavações ainda não enviadas; (anfitrião) fila para repassar
/** Chamado pelo jogo a cada escavação local (os mesmos parâmetros de digAt). */
export function netDig(x, z, r, vol, limit) {
  if (!net.role) return;
  digOut.push([x, z, r, vol, limit, net.me.pid]);
}
const applyDigs = list => {
  for (const d of list) if (d[5] !== net.me.pid) digAt(d[0], d[1], d[2], d[3], d[4]);
};

/* ---------- anfitrião ---------- */
export async function createRoom(name) {
  setMyName(name);
  const { code, peer } = await hostRoom(onClient);
  Object.assign(net, { role: 'host', code, peer, color: 0 });
  snowState.noSlump = true; // desmoronamento desligado: todos os mapas ficam iguais
  net.players.set(net.me.pid, { pid: net.me.pid, name: net.me.name, color: 0, host: true });
  emit({ type: 'players' });
  return code;
}
function sendAll(m, except) {
  for (const [pid, c] of net.conns) if (pid !== except && c.open) c.send(m);
}
function onClient(c) {
  c.on('data', m => {
    try {
      hostMsg(c, m);
    } catch (e) {
      console.warn('multijogador:', e);
    }
  });
  c.on('close', () => {
    if (!c.pid) return;
    const p = net.players.get(c.pid);
    net.players.delete(c.pid);
    net.conns.delete(c.pid);
    net.poses.delete(c.pid);
    sendAll({ t: 'players', list: playersList() });
    emit({ type: 'players' });
    if (p) emit({ type: 'left', name: p.name });
  });
}
function hostMsg(c, m) {
  c.heard = performance.now();
  if (m.t === 'bye') return void c.close();
  if (m.t === 'hello') {
    if (net.players.size >= MULTI.maxPlayers && !net.players.has(m.pid)) {
      c.send({ t: 'full' });
      setTimeout(() => c.close(), 500);
      return;
    }
    const used = new Set([...net.players.values()].map(p => p.color));
    const color = [0, 1, 2, 3].find(i => !used.has(i)) ?? 1;
    c.pid = m.pid;
    net.conns.set(m.pid, c);
    net.players.set(m.pid, { pid: m.pid, name: String(m.name || t('Jogador')).slice(0, 16), color });
    c.send({ t: 'welcome', color, code: net.code, shared: sharedSnap(), world: exportWorld(), players: playersList(), loadout: (state.mp || {})[m.pid] || null, poses: posesSnap() });
    sendAll({ t: 'players', list: playersList() }, m.pid);
    emit({ type: 'players' });
    emit({ type: 'joined', name: net.players.get(m.pid).name });
    return;
  }
  if (!c.pid) return;
  if (m.t === 'pose') net.poses.set(c.pid, { p: m.p, t: performance.now() });
  else if (m.t === 'digs') {
    // aplica no mapa do anfitrião e enfileira para os outros, na ordem em que aplicou
    for (const d of m.d) {
      digAt(d[0], d[1], d[2], d[3], d[4]);
      d[5] = c.pid;
      digOut.push(d);
    }
  } else if (m.t === 'unload') {
    state.hop += Math.max(0, +m.v || 0);
    state.remP += Math.max(0, +m.v || 0);
  } else if (m.t === 'buy') emit({ type: 'buy', from: c.pid, k: m.k, cost: m.cost, at: m.at, reply: r => c.send(r) });
  else if (m.t === 'act') emit({ type: 'act', a: m.a, v: m.v });
  else if (m.t === 'ice') {
    emit({ type: 'ice', op: m.op, key: m.key, v: m.v });
    sendAll(m, c.pid);
  }
  else if (m.t === 'loadout') {
    state.mp = state.mp || {};
    state.mp[c.pid] = m.l;
  }
}
const posesSnap = () => {
  const o = {};
  for (const [pid, v] of net.poses) o[pid] = v.p;
  return o;
};

/* ---------- jogador que entra ---------- */
export function joinRoomCode(code, name) {
  setMyName(name);
  return joinRoom(code).then(
    ({ conn, peer }) =>
      new Promise((resolve, reject) => {
        Object.assign(net, { role: 'client', code, conn, peer });
        snowState.noSlump = true;
        collapseHooks.enabled = false; // quem decide os desabamentos é o anfitrião
        conn.on('data', m => {
          tk.heard = performance.now();
          if (m.t === 'bye') return hostGone();
          if (m.t === 'welcome') {
            welcome(m);
            resolve(m);
          } else if (m.t === 'full') {
            leave();
            reject(new Error(t('a sala já tem {n} jogadores', { n: MULTI.maxPlayers })));
          } else
            try {
              clientMsg(m);
            } catch (e) {
              console.warn('multijogador:', e);
            }
        });
        conn.on('close', hostGone);
        conn.send({ t: 'hello', pid: net.me.pid, name: net.me.name });
      })
  );
}
function welcome(m) {
  net.color = m.color;
  // o meu equipamento (guardado pelo anfitrião desde a última vez) e o estado da sala
  const keep = { ...freshState(), started: true };
  if (m.loadout) for (const k of PERSONAL) if (m.loadout[k] !== undefined) keep[k] = m.loadout[k];
  replaceState(keep);
  applyShared(m.shared);
  importWorld(m.world);
  net.players = new Map(m.players.map(p => [p.pid, p]));
  for (const [pid, p] of Object.entries(m.poses || {})) net.poses.set(pid, { p, t: performance.now() });
  emit({ type: 'welcome' });
}
function clientMsg(m) {
  if (m.t === 'shared') applyShared(m.s);
  else if (m.t === 'digs') applyDigs(m.d);
  else if (m.t === 'poses') {
    const now = performance.now();
    for (const [pid, p] of Object.entries(m.p)) if (pid !== net.me.pid) net.poses.set(pid, { p, t: now });
    for (const pid of net.poses.keys()) if (!(pid in m.p)) net.poses.delete(pid);
    applyCrewSnap(m.u);
  } else if (m.t === 'players') {
    net.players = new Map(m.list.map(p => [p.pid, p]));
    emit({ type: 'players' });
  } else if (m.t === 'grant') emit({ type: 'grant', k: m.k });
  else if (m.t === 'deny') emit({ type: 'deny', k: m.k });
  else if (m.t === 'done') emit({ type: 'done' });
  else if (m.t === 'ice') emit({ type: 'ice', op: m.op, key: m.key, v: m.v });
  else if (m.t === 'collapse') emit({ type: 'collapse', e: m.e });
}
/** A sala acabou (o anfitrião saiu, fechou a página ou parou de responder). */
function hostGone() {
  if (net.role !== 'client') return;
  net.role = null;
  net.poses.clear();
  emit({ type: 'hostLeft' });
}
/** (jogador) pede ao anfitrião: descarregar neve no funil, comprar, vender. */
export const netUnload = v => net.conn?.open && net.conn.send({ t: 'unload', v });
export const netBuy = (k, cost, at) => net.conn?.open && net.conn.send({ t: 'buy', k, cost, at });
export const netAct = (a, v) => net.conn?.open && net.conn.send({ t: 'act', a, v });
/** Gelo: quebrei um pedaço / peguei um pedaço solto (o anfitrião repassa aos outros). */
export function netIce(op, key, v) {
  if (!net.role) return;
  const m = { t: 'ice', op, key, v };
  if (net.role === 'host') sendAll(m);
  else if (net.conn?.open) net.conn.send(m);
}
/** (anfitrião) um desabamento aconteceu: todos aplicam as mesmas mudanças. */
export const netCollapse = e => net.role === 'host' && sendAll({ t: 'collapse', e });
/** (anfitrião) avisa todos que a sala limpou o mapa. */
export const netDone = () => sendAll({ t: 'done' });

export function leave() {
  try {
    if (net.role === 'host') sendAll({ t: 'bye' });
    else net.conn?.open && net.conn.send({ t: 'bye' });
    net.conn?.close();
    for (const c of net.conns.values()) c.close();
    net.peer?.destroy();
  } catch (e) {}
  Object.assign(net, { role: null, conn: null, peer: null, code: '' });
  net.conns.clear();
  net.players.clear();
  net.poses.clear();
}

/* ---------- ritmo das mensagens ---------- */
const tk = { pose: 0, shared: 0, load: 0, last: 0 };
/** Chamado a cada quadro pela simulação. dig = estou escavando agora (para a animação dos outros). */
export function netTick(dt, dig) {
  if (!net.role) return;
  // relógio de verdade (o do jogo é limitado por quadro e anda devagar em máquinas lentas)
  const now = performance.now(),
    real = Math.min(1, (now - (tk.last || now)) / 1000);
  tk.last = now;
  tk.pose += real;
  tk.shared += real;
  tk.load += real;
  if (tk.pose >= 1 / 12) {
    tk.pose = 0;
    if (net.role === 'host') {
      const all = posesSnap();
      all[net.me.pid] = myPose(dig);
      sendAll({ t: 'poses', p: all, u: crewSnap() }); // (u: os ajudantes, que só o anfitrião simula)
      if (digOut.length) sendAll({ t: 'digs', d: digOut.splice(0) });
    } else if (net.conn?.open) {
      net.conn.send({ t: 'pose', p: myPose(dig) });
      if (digOut.length) net.conn.send({ t: 'digs', d: digOut.splice(0) });
    }
  }
  // ninguém fica preso a uma conexão morta: 12 s sem notícias = saiu
  if (net.role === 'client' && tk.heard && now - tk.heard > 12000) hostGone();
  if (net.role === 'host') for (const c of net.conns.values()) if (c.heard && now - c.heard > 12000) c.close();
  if (net.role === 'host' && tk.shared >= 0.25) {
    tk.shared = 0;
    sendAll({ t: 'shared', s: sharedSnap() });
  }
  if (net.role === 'client' && tk.load >= 3 && net.conn?.open) {
    tk.load = 0;
    net.conn.send({ t: 'loadout', l: personalSnap() });
  }
}
export { FINE, COARSE };

// fechar ou recarregar a página avisa a sala na hora (sem esperar a conexão cair)
if (typeof addEventListener !== 'undefined') addEventListener('pagehide', () => net.role && leave());
// sinal de vida a cada 2 s, mesmo com a aba em segundo plano (o jogo para, mas a sala não cai)
if (typeof setInterval !== 'undefined' && typeof window !== 'undefined')
  setInterval(() => {
    if (net.role === 'host') sendAll({ t: 'ping' });
    else if (net.role === 'client' && net.conn?.open) net.conn.send({ t: 'ping' });
  }, 2000);
