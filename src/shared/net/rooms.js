import { t } from '../i18n.js';
import { log } from '../telemetry.js';
/**
 * Salas do multijogador, comuns aos jogos do site: conexões WebRTC entre navegadores (PeerJS). Quem cria
 * a sala vira o anfitrião, com o id `<prefixo><código>` (cada jogo tem o seu prefixo); os outros se
 * conectam a ele pelo código de 4 dígitos.
 * O servidor público do PeerJS só apresenta os navegadores (alguns KB por conexão); depois os dados vão
 * direto entre eles. Para trocar por um servidor próprio, basta outra implementação destas três funções.
 *
 * Para os navegadores se acharem pela internet (ICE): servidores STUN descobrem o endereço público de
 * cada um; quando a rede não deixa a conexão direta (4G/5G, NAT de operadora), só um servidor TURN, que
 * retransmite os dados, resolve. Os TURN públicos que vinham com o PeerJS saíram do ar: o TURN vem da
 * Metered (plano grátis; METERED abaixo), buscado uma vez quando alguém cria ou entra numa sala. Sem ele
 * (ou se a busca falhar), o jogo tenta só com o STUN.
 */
/** O PeerJS só é baixado quando alguém cria ou entra numa sala. */
const loadPeer = () => import('peerjs').then(m => m.Peer || m.default.Peer || m.default);

const JOIN_TIMEOUT_MS = 15000;
const STUN_SERVERS = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
/**
 * TURN da Metered: app = o nome do app no painel (https://<app>.metered.live) e apiKey = a chave da
 * credencial (feita para ficar no site: só serve para buscar a configuração do TURN).
 */
const METERED = { app: '', apiKey: '' };
const TURN_FETCH_TIMEOUT_MS = 5000;
let turnServers = null; // promessa com os servidores TURN (buscada uma vez)
/** Os servidores TURN da Metered ([] sem configuração ou se a busca falhar). */
function loadTurn() {
  if (!METERED.app || !METERED.apiKey) return Promise.resolve([]);
  turnServers ||= fetch(`https://${METERED.app}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(METERED.apiKey)}`, {
    signal: AbortSignal.timeout(TURN_FETCH_TIMEOUT_MS)
  })
    .then(r => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then(list => (Array.isArray(list) ? list.filter(s => /^turns?:/.test([].concat(s.urls)[0] || '')) : []))
    .catch(e => {
      log('warn', 'multijogador: não deu para buscar o servidor TURN', { motivo: String(e.message || e) });
      turnServers = null; // tenta de novo na próxima sala
      return [];
    });
  return turnServers;
}
const hasTurn = { value: false };
async function peerOptions() {
  const turn = await loadTurn();
  hasTurn.value = turn.length > 0;
  return { config: { iceServers: [...STUN_SERVERS, ...turn] } };
}
const randomCode = () => String(1000 + Math.floor(Math.random() * 9000));

/**
 * Acompanha a conexão WebRTC de um jogador: os caminhos de rede que este aparelho achou (host = rede
 * local, srflx = endereço público via STUN, relay = retransmissão via TURN) e o estado da conexão.
 * onFailed(info) quando o navegador desiste (nenhum caminho funcionou).
 */
function watchIce(conn, onFailed) {
  const info = { state: 'new', paths: new Set() };
  const attach = pc => {
    pc.addEventListener('icecandidate', e => {
      const type = e.candidate && (e.candidate.type || / typ (\w+)/.exec(e.candidate.candidate)?.[1]);
      if (type) info.paths.add(type);
    });
    pc.addEventListener('iceconnectionstatechange', () => {
      info.state = pc.iceConnectionState;
      if (info.state === 'failed') onFailed(info);
    });
  };
  if (conn.peerConnection) attach(conn.peerConnection);
  else setTimeout(() => conn.peerConnection && attach(conn.peerConnection), 0);
  return info;
}
/** O que vai para o Sentry sobre uma tentativa (para separar rede bloqueada de sala que sumiu). */
const iceReport = info => ({ ice: info?.state ?? 'sem conexão', caminhos: info ? [...info.paths].sort().join(',') || 'nenhum' : 'nenhum', turn: hasTurn.value });

/** Cria a sala com um código livre. onConn(conn) para cada jogador que entrar. */
async function hostRoom(PREFIX, onConn, tries = 6) {
  const [Peer, options] = await Promise.all([loadPeer(), peerOptions()]);
  return new Promise((resolve, reject) => {
    const code = randomCode(),
      peer = new Peer(PREFIX + code, options);
    peer.on('open', () => resolve({ code, peer }));
    peer.on('connection', c => {
      watchIce(c, info => log('warn', 'multijogador: um jogador não conseguiu se conectar à sala', iceReport(info)));
      c.on('open', () => onConn(c));
    });
    peer.on('error', e => {
      if (e.type === 'unavailable-id' && tries > 1) {
        peer.destroy();
        hostRoom(PREFIX, onConn, tries - 1).then(resolve, reject); // código em uso: sorteia outro
      } else reject(new Error(e.type === 'network' || e.type === 'server-error' ? t('sem conexão com o servidor de salas') : e.type));
    });
  });
}
/** Entra na sala do código. Devolve a conexão com o anfitrião. */
async function joinRoom(PREFIX, code) {
  const [Peer, options] = await Promise.all([loadPeer(), peerOptions()]);
  return new Promise((resolve, reject) => {
    const peer = new Peer(options);
    let stage = 'servidor de salas',
      ice = null,
      done = false;
    const fail = (message, reason) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      log('warn', 'multijogador: a conexão com a sala falhou', { etapa: stage, motivo: reason, ...iceReport(ice) });
      peer.destroy();
      reject(new Error(message));
    };
    const timer = setTimeout(() => fail(t('a sala não respondeu'), 'tempo esgotado'), JOIN_TIMEOUT_MS);
    peer.on('open', () => {
      stage = 'conexão com o anfitrião';
      const conn = peer.connect(PREFIX + code, { reliable: true });
      // a rede não deixou nenhum caminho funcionar: avisa na hora, em vez de esperar o tempo esgotar
      ice = watchIce(conn, () => fail(t('a rede não deixou os aparelhos se conectarem'), 'ice falhou'));
      conn.on('open', () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve({ conn, peer });
      });
    });
    peer.on('error', e => {
      const message = e.type === 'peer-unavailable' ? t('sala não encontrada') : e.type === 'network' || e.type === 'server-error' ? t('sem conexão com o servidor de salas') : e.type;
      fail(message, e.type);
    });
  });
}

/** As salas de um jogo: prefix = 'shadowgames-<sigla>-' (único por jogo). */
export function createRooms(prefix) {
  return { hostRoom: (onConn, tries) => hostRoom(prefix, onConn, tries), joinRoom: code => joinRoom(prefix, code) };
}
