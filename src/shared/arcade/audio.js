/**
 * Efeitos sonoros sintetizados na hora (Web Audio), sem arquivos: cada som é uma receita curta de
 * onda e envelope. O navegador só libera o áudio depois de um toque ou tecla: unlock() faz isso.
 */
export const SOUNDS = {
  shoot: { wave: 'square', from: 900, to: 240, duration: 0.08, volume: 0.09 },
  heavyShoot: { wave: 'sawtooth', from: 420, to: 90, duration: 0.16, volume: 0.12 },
  enemyShoot: { wave: 'sawtooth', from: 300, to: 110, duration: 0.14, volume: 0.06 },
  hit: { wave: 'triangle', from: 320, to: 80, duration: 0.1, volume: 0.18 },
  shieldHit: { wave: 'sine', from: 1200, to: 300, duration: 0.25, volume: 0.2 },
  explosion: { noise: true, duration: 0.45, volume: 0.32, filterFrom: 2200, filterTo: 140 },
  bigExplosion: { noise: true, duration: 1.1, volume: 0.5, filterFrom: 1400, filterTo: 50 },
  pickup: { wave: 'sine', from: 520, to: 1480, duration: 0.2, volume: 0.16 },
  fuel: { wave: 'sine', from: 560, to: 760, duration: 0.05, volume: 0.05 },
  alarm: { wave: 'square', from: 880, to: 880, duration: 0.11, volume: 0.06 },
  extraLife: { wave: 'square', from: 660, to: 1760, duration: 0.45, volume: 0.12 },
  march: { wave: 'square', from: 160, to: 148, duration: 0.07, volume: 0.08 },
  torpedo: { noise: true, duration: 0.3, volume: 0.12, filterFrom: 900, filterTo: 200 },
  warp: { wave: 'sine', from: 1600, to: 120, duration: 0.35, volume: 0.14 },
  thrust: { noise: true, duration: 0.09, volume: 0.06, filterFrom: 500, filterTo: 300 },
  start: { wave: 'triangle', from: 330, to: 990, duration: 0.5, volume: 0.16 },
  gameOver: { wave: 'triangle', from: 440, to: 70, duration: 1.2, volume: 0.2 }
};

const MASTER = 0.8;
/**
 * settings: onde fica o som ligado/desligado (e, se o jogo tiver, o volume de 0 a 1); sounds: o catálogo
 * de receitas (o dos jogos de arcade, por padrão).
 */
export function createAudio(settings, sounds = SOUNDS) {
  const volume = () => {
    const v = settings.get().volume;
    return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1;
  };
  let context = null,
    master = null,
    noiseBuffer = null;

  function unlock() {
    if (context) return void (context.state === 'suspended' && context.resume());
    const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContext) return;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = MASTER * volume();
    master.connect(context.destination);
    noiseBuffer = makeNoise(context);
  }

  function playTone({ wave, from, to, duration, volume }) {
    const now = context.currentTime,
      osc = context.createOscillator(),
      gain = envelope(now, duration, volume);
    osc.type = wave;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), now + duration);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNoise({ duration, volume, filterFrom, filterTo }) {
    const now = context.currentTime,
      source = context.createBufferSource(),
      filter = context.createBiquadFilter(),
      gain = envelope(now, duration, volume);
    source.buffer = noiseBuffer;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFrom, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, filterTo), now + duration);
    source.connect(filter).connect(gain);
    source.start(now, Math.random() * 0.5);
    source.stop(now + duration + 0.02);
  }

  function envelope(now, duration, volume) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    gain.connect(master);
    return gain;
  }

  return {
    unlock,
    /** Toca um som do catálogo; `changes` ajusta a receita (ex.: outra nota). */
    play(name, changes) {
      if (!context || settings.get().muted || context.state !== 'running') return;
      const recipe = { ...sounds[name], ...changes };
      recipe.noise ? playNoise(recipe) : playTone(recipe);
    },
    get muted() {
      return settings.get().muted;
    },
    toggleMute: () => settings.update({ muted: !settings.get().muted }).muted,
    get volume() {
      return volume();
    },
    /** Volume de 0 a 1 (guardado junto com o som ligado/desligado). */
    setVolume(value) {
      settings.update({ volume: Math.max(0, Math.min(1, +value || 0)) });
      if (master) master.gain.value = MASTER * volume();
    }
  };
}

function makeNoise(context) {
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate),
    samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}
