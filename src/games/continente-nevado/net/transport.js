import { t } from '../i18n.js';
/**
 * Transporte do multijogador: conexões WebRTC entre navegadores (PeerJS). Quem cria a sala vira o
 * anfitrião, com o id `shadowgames-cn-<código>`; os outros se conectam a ele pelo código de 4 dígitos.
 * O servidor público do PeerJS só apresenta os navegadores (alguns KB por conexão); depois os dados vão
 * direto entre eles. Para trocar por um servidor próprio, basta outra implementação destas três funções.
 */
/** O PeerJS só é baixado quando alguém cria ou entra numa sala. */
const loadPeer = () => import('peerjs').then(m => m.Peer || m.default.Peer || m.default);

const PREFIX = 'shadowgames-cn-';
const randomCode = () => String(1000 + Math.floor(Math.random() * 9000));

/** Cria a sala com um código livre. onConn(conn) para cada jogador que entrar. */
export async function hostRoom(onConn, tries = 6) {
  const Peer = await loadPeer();
  return new Promise((resolve, reject) => {
    const code = randomCode(),
      peer = new Peer(PREFIX + code);
    peer.on('open', () => resolve({ code, peer }));
    peer.on('connection', c => c.on('open', () => onConn(c)));
    peer.on('error', e => {
      if (e.type === 'unavailable-id' && tries > 1) {
        peer.destroy();
        hostRoom(onConn, tries - 1).then(resolve, reject); // código em uso: sorteia outro
      } else reject(new Error(e.type === 'network' || e.type === 'server-error' ? t('sem conexão com o servidor de salas') : e.type));
    });
  });
}
/** Entra na sala do código. Devolve a conexão com o anfitrião. */
export async function joinRoom(code) {
  const Peer = await loadPeer();
  return new Promise((resolve, reject) => {
    const peer = new Peer();
    const fail = msg => {
      peer.destroy();
      reject(new Error(msg));
    };
    const timer = setTimeout(() => fail(t('a sala não respondeu')), 15000);
    peer.on('open', () => {
      const conn = peer.connect(PREFIX + code, { reliable: true });
      conn.on('open', () => {
        clearTimeout(timer);
        resolve({ conn, peer });
      });
    });
    peer.on('error', e => {
      clearTimeout(timer);
      fail(e.type === 'peer-unavailable' ? t('sala não encontrada') : e.type === 'network' || e.type === 'server-error' ? t('sem conexão com o servidor de salas') : e.type);
    });
  });
}
