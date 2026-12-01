/**
 * Som sintetizado com Web Audio (nenhum arquivo para baixar): efeitos curtos e uma trilha ambiente
 * de inverno gerada na hora. O áudio só liga depois de um clique ou toque (regra dos navegadores):
 * unlockAudio(). Volumes (geral, efeitos, música) e mudo ficam em core/settings.js.
 *
 * Caminho do som: efeitos → fxBus ┐
 *                 música  → musBus ┴→ master → alto-falante
 */
import { settings, storeSettings } from '../core/settings.js';

let ctx = null,
  master = null,
  fxBus = null,
  musBus = null;
const MASTER_LEVEL = 0.6; // volume geral no máximo (deixa folga para não distorcer)

/** Aplica os volumes atuais (chamado ao mudar qualquer controle). */
export function applyVolumes() {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(settings.muted ? 0 : settings.master * MASTER_LEVEL, t, 0.03);
  fxBus.gain.setTargetAtTime(settings.fx, t, 0.03);
  musBus.gain.setTargetAtTime(settings.music, t, 0.08);
}
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      fxBus = ctx.createGain();
      musBus = ctx.createGain();
      fxBus.connect(master);
      musBus.connect(master);
      master.connect(ctx.destination);
      master.gain.value = 0;
      applyVolumes();
      startMusic();
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) {}
}
export const isMuted = () => settings.muted;
export function setMuted(m) {
  settings.muted = !!m;
  storeSettings();
  applyVolumes();
}

/** Uma nota com envelope rápido. f = frequência (Hz), d = duração (s), at = atraso (s). */
function note(f, d, { at = 0, type = 'sine', vol = 0.2, to = 0, bus = fxBus, attack = 0.012, when = null } = {}) {
  if (!ctx || settings.muted) return;
  const t = when ?? ctx.currentTime + at,
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(bus);
  o.start(t);
  o.stop(t + d + 0.05);
}

/* ---------- trilha ambiente: acordes lentos e sininhos de neve ---------- */
// Lá menor → Fá → Dó → Sol, um acorde a cada 8 passos de ~0,42 s (uns 3,4 s por acorde)
const CHORDS = [
  [57, 60, 64],
  [53, 57, 60],
  [48, 52, 55],
  [55, 59, 62]
];
const SCALE = [57, 60, 62, 64, 67, 69, 72, 74, 76]; // lá menor pentatônica
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const STEP = 0.42;
let step = 0,
  nextAt = 0,
  timer = null,
  lastBell = 0;
function scheduleMusic() {
  if (!ctx || settings.muted || settings.music <= 0 || document.hidden || ctx.state !== 'running') {
    if (ctx) nextAt = ctx.currentTime + 0.1;
    return;
  }
  while (nextAt < ctx.currentTime + 0.8) {
    const ch = CHORDS[Math.floor(step / 8) % CHORDS.length];
    if (step % 8 === 0) {
      // camada de fundo: o acorde grave, entrando e saindo devagar
      ch.forEach((m, i) => note(hz(m - 12), STEP * 8.6, { when: nextAt + i * 0.05, vol: 0.05, attack: 1.2, bus: musBus }));
      note(hz(ch[0] - 24), STEP * 8.4, { when: nextAt, vol: 0.06, attack: 0.8, bus: musBus });
    }
    // sininhos: notas da escala que combinam com o acorde, nem sempre (deixa respirar)
    const r = Math.random();
    if (r < 0.42 || (step % 8 === 4 && r < 0.8)) {
      let m = Math.random() < 0.6 ? ch[Math.floor(Math.random() * 3)] + 12 : SCALE[Math.floor(Math.random() * SCALE.length)];
      if (m === lastBell) m += 12;
      lastBell = m;
      note(hz(m), 1.8, { when: nextAt + (Math.random() - 0.5) * 0.04, type: 'triangle', vol: 0.045, attack: 0.006, bus: musBus });
      if (Math.random() < 0.18) note(hz(m + 12), 1.2, { when: nextAt + STEP / 2, vol: 0.02, attack: 0.004, bus: musBus });
    }
    nextAt += STEP;
    step++;
  }
}
function startMusic() {
  if (timer) return;
  nextAt = ctx.currentTime + 0.3;
  timer = setInterval(scheduleMusic, 200);
}

/** Ruído filtrado (estalos do gelo, estrondo da neve caindo). */
let noiseBuf = null;
function noise(d, { f = 1000, q = 1, vol = 0.2, at = 0, type = 'bandpass', to = 0 } = {}) {
  if (!ctx || settings.muted) return;
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const a = noiseBuf.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + at,
    src = ctx.createBufferSource(),
    fl = ctx.createBiquadFilter(),
    g = ctx.createGain();
  src.buffer = noiseBuf;
  fl.type = type;
  fl.frequency.setValueAtTime(f, t);
  if (to) fl.frequency.exponentialRampToValueAtTime(to, t + d);
  fl.Q.value = q;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  src.connect(fl).connect(g).connect(fxBus);
  src.start(t, Math.random() * 0.5);
  src.stop(t + d + 0.05);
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
  },
  /** golpe no gelo: estalo seco; quando solta pedaço, um tilintar de cristal */
  ice(broke) {
    if (!gate('ice', 60)) return;
    noise(0.09, { f: 2600 + Math.random() * 900, q: 1.4, vol: 0.32 });
    note(1700 + Math.random() * 300, 0.12, { type: 'triangle', vol: 0.05 });
    if (broke) [2093, 2637, 3136].forEach((f, i) => note(f, 0.35, { at: 0.04 + i * 0.05, type: 'sine', vol: 0.05 }));
  },
  /** neve desabando / gelo se espatifando: estrondo grave que se arrasta */
  crash() {
    if (!gate('crash', 250)) return;
    noise(0.9, { f: 500, to: 120, q: 0.7, vol: 0.4, type: 'lowpass' });
    noise(0.4, { f: 1800, to: 600, q: 0.8, vol: 0.12, at: 0.05 });
    note(70, 0.6, { type: 'sine', vol: 0.12, to: 45 });
  },
  /** teste do controle de volume dos efeitos */
  test() {
    if (!gate('test', 150)) return;
    note(784, 0.12, { type: 'triangle', vol: 0.15 });
  }
};
