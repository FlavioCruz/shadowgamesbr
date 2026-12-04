/** Os sons do Bota-Abaixo (receitas para o sintetizador comum: src/shared/arcade/audio.js). */
export const SOUNDS = {
  clique: { wave: 'square', from: 700, to: 500, duration: 0.04, volume: 0.04 },
  marreta: { noise: true, duration: 0.18, volume: 0.22, filterFrom: 900, filterTo: 120 },
  britadeira: { noise: true, duration: 0.07, volume: 0.1, filterFrom: 2600, filterTo: 900 },
  garra: { noise: true, duration: 0.25, volume: 0.16, filterFrom: 700, filterTo: 160 },
  balanco: { wave: 'sine', from: 160, to: 90, duration: 0.5, volume: 0.06 },
  bola: { noise: true, duration: 0.55, volume: 0.36, filterFrom: 700, filterTo: 50 },
  pavio: { noise: true, duration: 0.3, volume: 0.05, filterFrom: 5000, filterTo: 3000 },
  explosao: { noise: true, duration: 0.7, volume: 0.42, filterFrom: 2200, filterTo: 60 },
  raio: { wave: 'sawtooth', from: 1400, to: 300, duration: 0.18, volume: 0.06 },
  desabar: { noise: true, duration: 1.6, volume: 0.4, filterFrom: 500, filterTo: 30 },
  entulho: { noise: true, duration: 0.4, volume: 0.08, filterFrom: 1800, filterTo: 600 },
  moeda: { wave: 'triangle', from: 1200, to: 1800, duration: 0.08, volume: 0.05 },
  compra: { wave: 'triangle', from: 600, to: 1200, duration: 0.14, volume: 0.08 },
  predio: { wave: 'triangle', from: 500, to: 900, duration: 0.25, volume: 0.09 },
  quarteirao: { wave: 'triangle', from: 500, to: 1500, duration: 0.7, volume: 0.12 },
  etapa: { wave: 'square', from: 400, to: 1200, duration: 1, volume: 0.1 },
  nao: { wave: 'square', from: 200, to: 140, duration: 0.12, volume: 0.05 }
};
