/**
 * Multijogador: até 8 pessoas numa sala (mais os bots que o anfitrião quiser), pelas salas comuns do
 * site (src/shared/net/rooms.js, PeerJS).
 *
 * Quem cria a sala é o ANFITRIÃO: ele roda os bots, conta o placar e o relógio, decide quem pega as
 * caixas e repassa tudo. Cada jogador simula o próprio soldado no navegador (sem atraso), manda a posição
 * e os disparos ~20 vezes por segundo e decide o dano que ele mesmo leva (o tiro dos outros anda no
 * navegador dele também). As mortes vão para o anfitrião, que devolve o placar para todos.
 *
 * Mensagens (t = tipo):
 *   jogador → anfitrião: hello, me (classe/nível), p (pose + disparos + torreta), hurt, died, bye
 *   anfitrião → jogador: lobby, start, w (poses de todos + disparos + caixas + placar), feed, hit, give,
 *                        boom, end, full, bye
 */
import { createRooms } from '../../../shared/net/rooms.js';
import { t } from '../i18n.js';

const { hostRoom, joinRoom } = createRooms('shadowgames-bs-');
export const MAX_PLAYERS = 8;
const ME_KEY = 'brigadaSombra.me';

function loadMe() {
  try {
    const m = JSON.parse(localStorage.getItem(ME_KEY) || 'null');
    if (m && m.pid) return m;
  } catch {}
  const pid = Math.random().toString(36).slice(2, 10);
  try {
    localStorage.setItem(ME_KEY, JSON.stringify({ pid }));
  } catch {}
  return { pid };
}

export const net = {
  role: null, // 'host' | 'client' | null
  code: '',
  pid: typeof localStorage === 'undefined' ? 'teste' : loadMe().pid,
  players: new Map(), // pid → { pid, name, cls, level, paint, host, team }
  settings: null,
  inMatch: false,
  peer: null,
  conn: null,
  conns: new Map(),
  listeners: new Set(),
  heard: 0
};
export const onNet = fn => net.listeners.add(fn);
export const offNet = fn => net.listeners.delete(fn);
const emit = ev => net.listeners.forEach(fn => fn(ev));
export const netRole = () => net.role;

/* ---------- anfitrião ---------- */
export async function createRoom(me, settings) {
  const { code, peer } = await hostRoom(onClient);
  Object.assign(net, { role: 'host', code, peer, settings, inMatch: false });
  net.players.clear();
  net.players.set(net.pid, { pid: net.pid, ...me, host: true, team: 0 });
  emit({ type: 'lobby' });
  return code;
}
export const lobbyMsg = () => ({ t: 'lobby', code: net.code, players: [...net.players.values()], settings: net.settings, inMatch: net.inMatch });
export function sendAll(m, except) {
  for (const [pid, c] of net.conns) if (pid !== except && c.open) c.send(m);
}
export function sendTo(pid, m) {
  const c = net.conns.get(pid);
  if (c?.open) c.send(m);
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
    sendAll(lobbyMsg());
    emit({ type: 'left', pid: c.pid, name: p?.name });
    emit({ type: 'lobby' });
  });
}
function hostMsg(c, m) {
  c.heard = performance.now();
  if (m.t === 'ping') return;
  if (m.t === 'bye') return void c.close();
  if (m.t === 'hello') {
    if (net.players.size >= MAX_PLAYERS && !net.players.has(m.pid)) {
      c.send({ t: 'full' });
      setTimeout(() => c.close(), 400);
      return;
    }
    c.pid = m.pid;
    net.conns.set(m.pid, c);
    const team = teamCount(0) <= teamCount(1) ? 0 : 1;
    net.players.set(m.pid, { pid: m.pid, name: String(m.name || t('Recruta')).slice(0, 16), cls: m.cls, level: m.level, paint: m.paint, team });
    c.send(lobbyMsg());
    sendAll(lobbyMsg(), m.pid);
    emit({ type: 'joined', pid: m.pid, name: net.players.get(m.pid).name });
    emit({ type: 'lobby' });
    return;
  }
  if (!c.pid) return;
  if (m.t === 'me') {
    const p = net.players.get(c.pid);
    if (p) Object.assign(p, { cls: m.cls, level: m.level, paint: m.paint });
    sendAll(lobbyMsg());
    emit({ type: 'lobby' });
  } else emit({ type: 'msg', from: c.pid, m });
}
const teamCount = team => [...net.players.values()].filter(p => p.team === team).length;
export function setSettings(settings) {
  net.settings = settings;
  if (net.role === 'host') sendAll(lobbyMsg());
}

/* ---------- jogador que entra ---------- */
export function joinRoomCode(code, me) {
  return joinRoom(code).then(
    ({ conn, peer }) =>
      new Promise((resolve, reject) => {
        Object.assign(net, { role: 'client', code, conn, peer, heard: performance.now() });
        conn.on('data', m => {
          net.heard = performance.now();
          if (m.t === 'ping') return;
          if (m.t === 'bye') return hostGone();
          if (m.t === 'full') {
            leave();
            return reject(new Error(t('a sala já tem {n} jogadores', { n: MAX_PLAYERS })));
          }
          if (m.t === 'lobby') {
            net.players = new Map(m.players.map(p => [p.pid, p]));
            net.settings = m.settings;
            net.inMatch = m.inMatch;
            emit({ type: 'lobby' });
            resolve(m);
            return;
          }
          emit({ type: 'msg', from: 'host', m });
        });
        conn.on('close', hostGone);
        conn.send({ t: 'hello', pid: net.pid, ...me });
      })
  );
}
function hostGone() {
  if (net.role !== 'client') return;
  net.role = null;
  emit({ type: 'hostLeft' });
}
/** (jogador) manda ao anfitrião. */
export const toHost = m => net.conn?.open && net.conn.send(m);
export function updateMe(me) {
  if (net.role === 'client') toHost({ t: 'me', ...me });
  else if (net.role === 'host') {
    Object.assign(net.players.get(net.pid) || {}, me);
    sendAll(lobbyMsg());
    emit({ type: 'lobby' });
  }
}

export function leave() {
  try {
    if (net.role === 'host') sendAll({ t: 'bye' });
    else if (net.conn?.open) net.conn.send({ t: 'bye' });
    net.conn?.close();
    for (const c of net.conns.values()) c.close();
    net.peer?.destroy();
  } catch {}
  Object.assign(net, { role: null, conn: null, peer: null, code: '', inMatch: false });
  net.conns.clear();
  net.players.clear();
}

/* ---------- sinais de vida ---------- */
if (typeof addEventListener !== 'undefined') addEventListener('pagehide', () => net.role && leave());
if (typeof setInterval !== 'undefined' && typeof window !== 'undefined')
  setInterval(() => {
    const now = performance.now();
    if (net.role === 'host') {
      sendAll({ t: 'ping' });
      for (const c of net.conns.values()) if (c.heard && now - c.heard > 12000) c.close();
    } else if (net.role === 'client') {
      toHost({ t: 'ping' });
      if (now - net.heard > 12000) hostGone();
    }
  }, 2000);
