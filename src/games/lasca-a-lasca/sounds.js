/** Os sons de Lasca a Lasca (receitas para o sintetizador comum: src/shared/arcade/audio.js). */
export const SOUNDS = {
  rip: { noise: true, duration: 0.06, volume: 0.1, filterFrom: 3500, filterTo: 1500 },
  stab: { wave: 'triangle', from: 700, to: 250, duration: 0.07, volume: 0.12 },
  chop: { noise: true, duration: 0.16, volume: 0.28, filterFrom: 1400, filterTo: 250 },
  saw: { wave: 'sawtooth', from: 260, to: 200, duration: 0.12, volume: 0.05 },
  buzz: { wave: 'sawtooth', from: 120, to: 135, duration: 0.13, volume: 0.06 },
  creak: { wave: 'sawtooth', from: 110, to: 60, duration: 0.7, volume: 0.07 },
  fall: { noise: true, duration: 1.1, volume: 0.45, filterFrom: 900, filterTo: 60 },
  pull: { wave: 'sawtooth', from: 70, to: 160, duration: 0.6, volume: 0.1 },
  engine: { wave: 'sawtooth', from: 60, to: 90, duration: 0.5, volume: 0.1 },
  deposit: { wave: 'sine', from: 500, to: 1100, duration: 0.16, volume: 0.14 },
  buy: { wave: 'sine', from: 520, to: 1480, duration: 0.2, volume: 0.16 },
  sell: { wave: 'square', from: 1200, to: 1900, duration: 0.09, volume: 0.07 },
  full: { wave: 'square', from: 220, to: 160, duration: 0.12, volume: 0.07 },
  goal: { wave: 'square', from: 520, to: 1040, duration: 0.25, volume: 0.08 },
  achievement: { wave: 'triangle', from: 660, to: 1760, duration: 0.45, volume: 0.16 },
  golden: { wave: 'sine', from: 880, to: 2400, duration: 0.7, volume: 0.18 }
};

/** Som de cada jeito de usar a ferramenta (toca a cada vez que ela pega na madeira). */
export const TOOL_SOUND = {
  rip: 'rip',
  stab: 'stab',
  swing: 'chop',
  saw: 'saw',
  buzz: 'buzz'
};
