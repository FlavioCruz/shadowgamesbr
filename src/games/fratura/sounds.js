/** Os sons de Fratura (receitas para o sintetizador comum: src/shared/arcade/audio.js). */
export const SOUNDS = {
  laser: { wave: 'sawtooth', from: 180, to: 200, duration: 0.11, volume: 0.05 },
  inWindow: { wave: 'sine', from: 880, to: 900, duration: 0.06, volume: 0.05 },
  overcharge: { wave: 'square', from: 990, to: 990, duration: 0.07, volume: 0.06 },
  crack: { noise: true, duration: 0.7, volume: 0.4, filterFrom: 2600, filterTo: 300 },
  burst: { noise: true, duration: 1.2, volume: 0.55, filterFrom: 1500, filterTo: 60 },
  tractor: { wave: 'sine', from: 320, to: 420, duration: 0.12, volume: 0.04 },
  pickup: { wave: 'sine', from: 520, to: 1480, duration: 0.18, volume: 0.14 },
  full: { wave: 'square', from: 220, to: 160, duration: 0.14, volume: 0.07 },
  deposit: { wave: 'triangle', from: 400, to: 1200, duration: 0.35, volume: 0.14 },
  craft: { wave: 'triangle', from: 660, to: 1760, duration: 0.5, volume: 0.16 },
  power: { wave: 'sine', from: 600, to: 620, duration: 0.04, volume: 0.04 },
  burn: { noise: true, duration: 0.14, volume: 0.09, filterFrom: 3200, filterTo: 900 } // o minério queimando na sobrecarga
};
