/** Os sons do Rali de Terra (receitas para o sintetizador comum); o motor é contínuo (game.js). */
export const SOUNDS = {
  bip: { wave: 'sine', from: 660, to: 660, duration: 0.18, volume: 0.12 },
  ja: { wave: 'sine', from: 990, to: 990, duration: 0.45, volume: 0.14 },
  portao: { wave: 'triangle', from: 880, to: 1320, duration: 0.12, volume: 0.06 },
  volta: { wave: 'triangle', from: 660, to: 1320, duration: 0.3, volume: 0.1 },
  batida: { noise: true, duration: 0.35, volume: 0.3, filterFrom: 900, filterTo: 80 },
  pouso: { noise: true, duration: 0.25, volume: 0.18, filterFrom: 500, filterTo: 60 },
  agua: { noise: true, duration: 0.5, volume: 0.16, filterFrom: 3000, filterTo: 800 },
  chegada: { wave: 'triangle', from: 500, to: 1500, duration: 1, volume: 0.13 },
  clique: { wave: 'square', from: 700, to: 500, duration: 0.04, volume: 0.04 }
};
