/**
 * Efeitos sonoros curtos, sintetizados com Web Audio (nenhum arquivo para baixar).
 * O áudio só liga depois de um clique ou toque (regra dos navegadores): unlockAudio().
 * A preferência de mudo fica salva no navegador, separada do save do jogo.
 */
const SETTINGS_KEY = 'continenteNevado.settings';
let ctx = null,
  master = null;
const settings = (() => {
  try {
    return { muted: false, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
  } catch (e) {
    return { muted: false };
  }
})();
const store = () => {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (e) {}
};

export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = settings.muted ? 0 : 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) {}
}
export const isMuted = () => settings.muted;
export function setMuted(m) {
  settings.muted = !!m;
  store();
  if (master) master.gain.value = settings.muted ? 0 : 0.5;
}

/** Uma nota com envelope rápido. f = frequência (Hz), d = duração (s), at = atraso (s). */
function note(f, d, { at = 0, type = 'sine', vol = 0.2, to = 0 } = {}) {
  if (!ctx || settings.muted) return;
  const t = ctx.currentTime + at,
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + d + 0.02);
}
const last = {};
/** Evita o mesmo som repetido em menos de `ms` (ex.: várias compras seguidas). */
const gate = (k, ms) => {
  const n = performance.now();
  if (n - (last[k] || 0) < ms) return false;
  last[k] = n;
  return true;
};

export const sfx = {
  /** compra na loja: dois tons subindo */
  buy() {
    if (!gate('buy', 50)) return;
    note(523, 0.09, { type: 'triangle', vol: 0.18 });
    note(784, 0.14, { at: 0.06, type: 'triangle', vol: 0.18 });
  },
  /** algo novo ficou acessível na loja */
  unlock() {
    if (!gate('unlock', 2500)) return;
    note(1047, 0.12, { vol: 0.08 });
    note(1319, 0.18, { at: 0.09, vol: 0.08 });
  },
  /** venda / dinheiro entrando */
  coin() {
    if (!gate('coin', 80)) return;
    note(988, 0.07, { type: 'square', vol: 0.06 });
    note(1319, 0.16, { at: 0.06, type: 'square', vol: 0.06 });
  },
  /** neve entrando no funil */
  deposit() {
    if (!gate('deposit', 250)) return;
    note(330, 0.12, { type: 'sine', vol: 0.12, to: 660 });
  },
  /** baú encontrado */
  chest() {
    [659, 784, 988, 1319].forEach((f, i) => note(f, 0.16, { at: i * 0.07, type: 'triangle', vol: 0.14 }));
  },
  /** boas-vindas com ganhos offline */
  welcome() {
    [523, 659, 784].forEach((f, i) => note(f, 0.3, { at: i * 0.1, vol: 0.12 }));
  },
  /** novo inverno (prestígio) */
  prestige() {
    [392, 523, 659, 784, 1047, 1319].forEach((f, i) => note(f, 0.35, { at: i * 0.09, type: 'triangle', vol: 0.13 }));
    note(131, 1.2, { vol: 0.1, type: 'sine' });
  },
  /** ação recusada */
  nope() {
    if (!gate('nope', 300)) return;
    note(196, 0.12, { type: 'square', vol: 0.05, to: 147 });
  }
};
