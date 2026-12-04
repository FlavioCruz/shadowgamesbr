/**
 * A trilha do Rali de Terra, composta aqui e tocada por um sequenciador WebAudio (sem arquivos):
 *
 * - "Poeira no Fim de Tarde" (menu): 92 BPM em ré menor, Dm – B♭ – Gm – A. Bateria leve com chimbal
 *   balançado, baixo sincopado, colchão de acordes quente e uma melodia dedilhada com eco.
 * - "Estrada de Terra" (corrida): 142 BPM em lá menor, rock. Introdução de bateria e baixo, parte A
 *   (Am – F – C – G) com as guitarras abafadas, parte B (F – G – Am – E) abrindo os acordes, a parte A
 *   de novo com o riff principal na guitarra solo, uma quebra só de bateria e baixo, e volta.
 *
 * Instrumentos sintetizados: bumbo (seno com queda de afinação), caixa (ruído + corpo), chimbal (ruído
 * agudo), baixo (serra filtrada), guitarras (serras numa distorção comum, com filtro de caixa), colchão
 * (serras desafinadas lentas), solo (quadrada com vibrato e eco) e uma reverberação gerada.
 */

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "A4", "C#5", "Bb3" → frequência. */
export function freq(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) return 0;
  const midi = 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * Math.pow(2, (midi - 69) / 12);
}
/**
 * Uma linha de notas em texto, uma posição por semicolcheia: "A2 . . A2 . . C3 -" (ponto = pausa,
 * hífen = segura a nota anterior). Devolve [[passo, nota, duração em passos]].
 */
export function parseLine(str) {
  const tok = str.trim().split(/\s+/);
  const out = [];
  let sounding = false;
  tok.forEach((t, i) => {
    if (t === '.') sounding = false;
    else if (t === '-') {
      // segura a nota só se ela ainda está soando (depois de uma pausa, o hífen é pausa)
      if (sounding) out[out.length - 1][2]++;
    } else {
      out.push([i, t, 1]);
      sounding = true;
    }
  });
  return out;
}

/* ------------------------------------------------------------------ as músicas */
const CH = {
  Dm: ['D3', 'F3', 'A3', 'C4'],
  Bb: ['Bb2', 'D3', 'F3', 'A3'],
  Gm: ['G2', 'Bb2', 'D3', 'F3'],
  A: ['A2', 'C#3', 'E3', 'G3'],
  Am: ['A2', 'E3', 'A3'],
  F: ['F2', 'C3', 'F3'],
  C: ['C3', 'G3', 'C4'],
  G: ['G2', 'D3', 'G3'],
  E: ['E2', 'B2', 'E3']
};

const MENU = {
  bpm: 92,
  swing: 0.12,
  bars: 16,
  chords: ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Bb', 'Gm', 'A', 'Bb', 'Gm', 'Dm', 'A', 'Bb', 'Gm', 'A', 'A'],
  drums(bar, step) {
    const out = [];
    if (bar < 2) return step % 4 === 2 ? [['hat', 0.18]] : [];
    if (step === 0 || step === 10) out.push(['kick', 0.7]);
    if (step === 4 || step === 12) out.push(['rim', 0.35]);
    if (step % 2 === 0) out.push(['hat', step % 4 === 0 ? 0.16 : 0.1]);
    if (bar % 4 === 3 && step === 14) out.push(['ohat', 0.12]);
    return out;
  },
  bass: {
    Dm: parseLine('D2 - - . . . D2 . A1 - . . C2 . . .'),
    Bb: parseLine('Bb1 - - . . . Bb1 . F2 - . . A1 . . .'),
    Gm: parseLine('G1 - - . . . G1 . D2 - . . F2 . . .'),
    A: parseLine('A1 - - . . . A1 . E2 - . . C#2 . E2 .')
  },
  // melodia (8 compassos, entra no compasso 4)
  lead: [
    'A4 - - . F4 . G4 . A4 - . C5 - . A4 .',
    'D5 - - - . . C5 . Bb4 - . A4 - . . .',
    'G4 - - . Bb4 . A4 . G4 - . F4 - . E4 .',
    'E4 - - - - - . . . . A4 . C#5 . E5 .',
    'F5 - - . E5 . D5 . C5 - . A4 - . F4 .',
    'G4 - - - . . A4 . Bb4 - . D5 - . . .',
    'C5 - . A4 - . F4 . E4 - - . D4 . E4 .',
    'D4 - - - - - - - . . . . . . . .'
  ].map(parseLine),
  leadFrom: 4
};

const RACE = {
  bpm: 142,
  swing: 0,
  // 4 intro, 8 A, 8 B, 8 A (solo), 4 quebra = 32 compassos
  bars: 32,
  chords: ['Am', 'Am', 'Am', 'Am', 'Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G', 'Am', 'Am', 'F', 'G', 'C', 'E', 'Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'Am', 'F', 'E'],
  section(bar) {
    return bar < 4 ? 'intro' : bar < 12 ? 'A' : bar < 20 ? 'B' : bar < 28 ? 'A2' : 'brk';
  },
  drums(bar, step) {
    const sec = this.section(bar);
    const out = [];
    const fill = bar % 8 === 3 || bar === 31;
    if (fill && step >= 8) {
      // virada na caixa e nos tons
      if (step % 2 === 0) out.push(['snare', 0.35 + step * 0.02]);
      if (step === 15) out.push(['crashPre', 0]);
      return out;
    }
    if (step === 0 && (bar % 4 === 0 || bar === 4)) out.push(['crash', sec === 'intro' && bar ? 0 : 0.28]);
    if (sec === 'brk') {
      if (step === 0 || step === 6 || step === 8) out.push(['kick', 0.85]);
      if (step === 4 || step === 12) out.push(['snare', 0.5]);
      if (step % 4 === 2) out.push(['hat', 0.12]);
      return out;
    }
    if (step === 0 || step === 8 || step === 10 || (sec !== 'intro' && step === 7)) out.push(['kick', 0.9]);
    if (step === 4 || step === 12) out.push(['snare', 0.62]);
    if (step % 2 === 0) out.push([sec === 'B' && step % 4 === 2 ? 'ohat' : 'hat', step % 4 === 0 ? 0.2 : 0.13]);
    return out;
  },
  // baixo em colcheias, com a oitava no fim do compasso
  bassLine(chord, sec) {
    const r = { Am: 'A1', F: 'F1', C: 'C2', G: 'G1', E: 'E1' }[chord];
    const o = { Am: 'A2', F: 'F2', C: 'C3', G: 'G2', E: 'E2' }[chord];
    if (sec === 'brk') return parseLine(`${r} - - . . . ${r} - ${r} - . . ${o} . ${r} .`);
    return parseLine(`${r} . ${r} . ${r} . ${r} . ${r} . ${r} . ${o} . ${r} .`);
  },
  // guitarras: abafadas (A), abertas (B)
  guitar(sec) {
    if (sec === 'intro' || sec === 'brk') return [];
    if (sec === 'B')
      return [
        [0, 6, 1],
        [6, 2, 0.7],
        [8, 6, 1],
        [14, 2, 0.7]
      ];
    return [0, 2, 3, 4, 6, 8, 10, 11, 12, 14].map(s => [s, 1, s % 4 === 0 ? 1 : 0.6, 'mute']);
  },
  // o riff principal (parte A com solo) e a melodia da parte B
  riff: [
    'A4 . C5 . D5 . E5 - . G5 . E5 D5 . C5 .',
    'C5 - . A4 . C5 . D5 - . C5 . A4 . . .',
    'E5 . G5 . A5 . G5 - . E5 . D5 . C5 .',
    'D5 - . C5 . B4 . G4 - - - . . . . .',
    'A4 . C5 . D5 . E5 - . G5 . E5 D5 . C5 .',
    'C5 - . A4 . C5 . D5 - . E5 . G5 . . .',
    'E5 - . G5 . A5 . G5 - . E5 . D5 . E5 .',
    'B4 - - - . . . . A4 - - - - - . .'
  ].map(parseLine),
  melodyB: [
    'C5 - - - . . A4 . C5 . F5 - - . E5 .',
    'D5 - - - . . B4 . D5 . G5 - - . F5 .',
    'E5 - - - - - . . C5 . E5 . A5 - - -',
    'G#5 - - - . . E5 . B4 - - . G#4 - . .',
    'C5 - - - . . A4 . C5 . F5 - - . A5 .',
    'B5 - - - . . G5 . D5 . G5 - - . F5 .',
    'E5 - - - . . C5 . A4 . C5 . E5 - - -',
    'E5 - . D5 . C5 . B4 - . G#4 . B4 . . .'
  ].map(parseLine)
};

/** As duas músicas e os acordes (para os testes). */
export const SONGS = { menu: MENU, race: RACE };
export const CHORDS = CH;

/* ------------------------------------------------------------------ o tocador */
export function createMusic(getCtx) {
  let ctx = null,
    master = null,
    comp = null,
    verb = null,
    verbIn = null,
    delay = null,
    gtrBus = null,
    noiseBuf = null;
  let song = null,
    which = null,
    bar = 0,
    step = 0,
    nextT = 0,
    timer = 0,
    vol = 0.6,
    duck = 1;
  function setup() {
    if (ctx) return true;
    ctx = getCtx();
    if (!ctx) return false;
    master = ctx.createGain();
    master.gain.value = 0;
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    // reverberação: resposta de ruído decaindo (gerada)
    verb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 2.2);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    verb.buffer = ir;
    verbIn = ctx.createGain();
    verbIn.gain.value = 0.25;
    verbIn.connect(verb).connect(master);
    // eco do solo
    delay = ctx.createDelay(1);
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const dOut = ctx.createGain();
    dOut.gain.value = 0.3;
    delay.connect(fb).connect(delay);
    delay.connect(dOut).connect(master);
    // guitarras: distorção comum e "caixa" (filtros)
    gtrBus = ctx.createGain();
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      const x = (i / 1023) * 2 - 1;
      curve[i] = Math.tanh(x * 6) * 0.8;
    }
    shaper.curve = curve;
    shaper.oversample = '2x';
    const cab = ctx.createBiquadFilter();
    cab.type = 'lowpass';
    cab.frequency.value = 3200;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 90;
    const mid = ctx.createBiquadFilter();
    mid.type = 'peaking';
    mid.frequency.value = 900;
    mid.gain.value = 4;
    const gOut = ctx.createGain();
    gOut.gain.value = 0.16;
    gtrBus.connect(shaper).connect(hp).connect(mid).connect(cab).connect(gOut).connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    return true;
  }
  const env = (g, t, a, peak, dec, sus = 0, hold = 0, rel = 0.08) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    if (hold > 0) {
      g.gain.setTargetAtTime(peak * sus || 0.0001, t + a, dec / 3);
      g.gain.setTargetAtTime(0.0001, t + a + hold, rel / 3);
    } else g.gain.setTargetAtTime(0.0001, t + a, dec / 3);
  };
  function noise(t, dur, type, f, q, peak, dest = master) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    const g = ctx.createGain();
    env(g, t, 0.002, peak, dur);
    src.connect(fl).connect(g).connect(dest);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.1);
    return g;
  }
  function drum(kind, t, v) {
    if (kind === 'kick') {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      env(g, t, 0.003, v, 0.32);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + 0.45);
      noise(t, 0.015, 'lowpass', 3000, 0.7, v * 0.25);
    } else if (kind === 'snare' || kind === 'rim') {
      const rim = kind === 'rim';
      const g = noise(t, rim ? 0.05 : 0.18, rim ? 'bandpass' : 'highpass', rim ? 2600 : 1200, rim ? 3 : 0.6, v * (rim ? 0.8 : 0.7));
      g.connect(verbIn);
      const o = ctx.createOscillator(),
        og = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(rim ? 420 : 200, t);
      o.frequency.exponentialRampToValueAtTime(rim ? 380 : 150, t + 0.08);
      env(og, t, 0.002, v * 0.5, rim ? 0.03 : 0.1);
      o.connect(og).connect(master);
      o.start(t);
      o.stop(t + 0.2);
    } else if (kind === 'hat') noise(t, 0.04, 'highpass', 7500, 0.8, v);
    else if (kind === 'ohat') noise(t, 0.22, 'highpass', 7000, 0.8, v);
    else if (kind === 'crash' && v > 0) noise(t, 1.4, 'highpass', 4500, 0.5, v).connect(verbIn);
  }
  function bass(note, t, dur, v, bright = 500) {
    const o = ctx.createOscillator(),
      o2 = ctx.createOscillator(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    o.type = 'sawtooth';
    o2.type = 'square';
    o.frequency.value = freq(note);
    o2.frequency.value = freq(note) / 2;
    f.type = 'lowpass';
    f.Q.value = 4;
    f.frequency.setValueAtTime(bright * 2.2, t);
    f.frequency.setTargetAtTime(bright, t, 0.06);
    env(g, t, 0.005, v, 0.25, 0.7, dur * 0.9, 0.05);
    const o2g = ctx.createGain();
    o2g.gain.value = 0.4;
    o.connect(f);
    o2.connect(o2g).connect(f);
    f.connect(g).connect(master);
    for (const x of [o, o2]) {
      x.start(t);
      x.stop(t + dur + 0.3);
    }
  }
  function pad(notes, t, dur, v) {
    const f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    f.type = 'lowpass';
    f.frequency.value = 1100;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.6);
    g.gain.setTargetAtTime(0.0001, t + dur - 0.15, 0.25);
    f.connect(g);
    g.connect(master);
    g.connect(verbIn);
    for (const n of notes)
      for (const det of [-7, 6]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = freq(n);
        o.detune.value = det;
        o.connect(f);
        o.start(t);
        o.stop(t + dur + 1.2);
      }
  }
  function pluck(note, t, dur, v, toDelay = true) {
    const o = ctx.createOscillator(),
      o2 = ctx.createOscillator(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    o.type = 'triangle';
    o2.type = 'sine';
    o.frequency.value = freq(note);
    o2.frequency.value = freq(note) * 2;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(4000, t);
    f.frequency.setTargetAtTime(900, t, 0.15);
    env(g, t, 0.004, v, Math.max(0.4, dur * 1.4));
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    o.connect(f);
    o2.connect(g2).connect(f);
    f.connect(g).connect(master);
    g.connect(verbIn);
    if (toDelay) g.connect(delay);
    for (const x of [o, o2]) {
      x.start(t);
      x.stop(t + dur * 1.5 + 0.6);
    }
  }
  function guitar(chord, t, dur, v, mute) {
    const notes = CH[chord];
    const g = ctx.createGain();
    env(g, t, 0.004, v, mute ? 0.09 : dur * 0.9, mute ? 0 : 0.6, mute ? 0 : dur * 0.85, 0.05);
    g.connect(gtrBus);
    for (const n of notes)
      for (const det of [-5, 5]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = freq(n);
        o.detune.value = det;
        o.connect(g);
        o.start(t);
        o.stop(t + dur + 0.3);
      }
  }
  function lead(note, t, dur, v) {
    const o = ctx.createOscillator(),
      lfo = ctx.createOscillator(),
      lg = ctx.createGain(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq(note);
    lfo.frequency.value = 5.5;
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(freq(note) * 0.012, t + Math.min(0.4, dur));
    lfo.connect(lg).connect(o.frequency);
    f.type = 'lowpass';
    f.frequency.value = 2400;
    f.Q.value = 2;
    env(g, t, 0.01, v, 0.3, 0.75, dur * 0.95, 0.08);
    o.connect(f).connect(g);
    g.connect(gtrBus);
    g.connect(delay);
    for (const x of [o, lfo]) {
      x.start(t);
      x.stop(t + dur + 0.4);
    }
  }
  /** Agenda tudo o que toca na semicolcheia (bar, step) a partir de t. */
  function playStep(t, sp) {
    const S = song;
    const chord = S.chords[bar % S.bars];
    if (S === MENU) {
      for (const [k, v] of S.drums(bar, step)) drum(k, t, v);
      if (bar >= 1) for (const [st, n, d] of S.bass[chord]) if (st === step) bass(n, t, d * sp, 0.32, 380);
      if (step === 0) pad(CH[chord], t, 16 * sp, 0.035);
      if (bar >= S.leadFrom) {
        const line = S.lead[(bar - S.leadFrom) % S.lead.length];
        for (const [st, n, d] of line) if (st === step) pluck(n, t, d * sp, 0.12);
      }
      // arpejo do acorde nas pausas (segunda volta)
      if (bar >= 8 && step % 4 === 2) pluck(CH[chord][(step >> 2) % CH[chord].length].replace(/\d/, m => +m + 1), t, sp * 2, 0.04, false);
    } else {
      const sec = S.section(bar);
      for (const [k, v] of S.drums(bar, step)) drum(k, t, v);
      for (const [st, n, d] of S.bassLine(chord, sec)) if (st === step) bass(n, t, d * sp, 0.3, sec === 'brk' ? 300 : 600);
      for (const [st, len, v, mute] of S.guitar(sec)) if (st === step) guitar(chord, t, len * sp, 0.5 * v, mute === 'mute');
      if (sec === 'A2') for (const [st, n, d] of S.riff[(bar - 20) % 8]) if (st === step) lead(n, t, d * sp, 0.22);
      if (sec === 'B') for (const [st, n, d] of S.melodyB[(bar - 12) % 8]) if (st === step) pluck(n, t, d * sp, 0.13);
      if (sec === 'A' && bar >= 8) for (const [st, n, d] of S.riff[(bar - 4) % 8]) if (st === step) pluck(n.replace(/\d/, m => +m - 1), t, d * sp, 0.07, false);
      if (sec === 'B' && step === 0) pad(CH[chord], t, 16 * sp, 0.02);
    }
  }
  function tick(ahead = 0.15) {
    if (!song || !ctx) return;
    const sp = 60 / song.bpm / 4;
    while (nextT < ctx.currentTime + ahead) {
      const sw = step % 2 === 1 ? song.swing * sp : 0;
      try {
        playStep(nextT + sw, sp);
      } catch {
        /* nota perdida não para a música */
      }
      nextT += sp;
      step++;
      if (step === 16) {
        step = 0;
        bar = (bar + 1) % song.bars;
      }
    }
  }
  function applyVolume(fast) {
    if (!master) return;
    master.gain.setTargetAtTime(vol * duck * 0.55, ctx.currentTime, fast ? 0.05 : 0.6);
  }
  return {
    /** Toca 'menu' ou 'race' (troca no começo, com a entrada suave); null para. */
    play(name) {
      if (name === which) return;
      which = name;
      if (!name) {
        song = null;
        clearInterval(timer);
        timer = 0;
        if (master) master.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
        return;
      }
      if (!setup()) return;
      song = name === 'race' ? RACE : MENU;
      bar = 0;
      step = 0;
      nextT = ctx.currentTime + 0.12;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      applyVolume(false);
      if (!timer) timer = setInterval(() => tick(), 40);
    },
    /** Volume da música (0 a 1). */
    setVolume(v) {
      vol = Math.max(0, Math.min(1, v));
      applyVolume(true);
    },
    /** Abaixa (pausa, telas por cima da corrida). */
    duck(on) {
      const d = on ? 0.4 : 1;
      if (d === duck) return;
      duck = d;
      applyVolume(false);
    },
    /** Agenda os próximos `sec` segundos de uma vez (para gravar com um OfflineAudioContext). */
    prerender(sec) {
      tick(sec);
    },
    playing: () => which,
    position: () => ({ bar, step })
  };
}
