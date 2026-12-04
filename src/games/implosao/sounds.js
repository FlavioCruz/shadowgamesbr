/** Os sons do Implosão (receitas para o sintetizador comum: src/shared/arcade/audio.js). */
export const SOUNDS = {
  clique: { wave: 'square', from: 700, to: 500, duration: 0.04, volume: 0.04 },
  carga: { wave: 'triangle', from: 520, to: 780, duration: 0.09, volume: 0.07 },
  nao: { wave: 'square', from: 200, to: 140, duration: 0.12, volume: 0.05 },
  bip: { wave: 'sine', from: 880, to: 880, duration: 0.18, volume: 0.12 },
  explosao: { noise: true, duration: 0.6, volume: 0.42, filterFrom: 2200, filterTo: 60 },
  rangido: { wave: 'sawtooth', from: 90, to: 60, duration: 0.7, volume: 0.06 },
  pancada: { noise: true, duration: 0.5, volume: 0.25, filterFrom: 600, filterTo: 60 },
  desabar: { noise: true, duration: 1.6, volume: 0.45, filterFrom: 500, filterTo: 30 },
  entulho: { noise: true, duration: 0.4, volume: 0.08, filterFrom: 1800, filterTo: 600 },
  estrela: { wave: 'triangle', from: 600, to: 1600, duration: 0.9, volume: 0.12 },
  falhou: { wave: 'sawtooth', from: 300, to: 80, duration: 1, volume: 0.1 }
};
