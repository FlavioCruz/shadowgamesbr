/** Os sons da Bordada (receitas para o sintetizador comum: src/shared/arcade/audio.js). */
export const SOUNDS = {
  canhao: { noise: true, duration: 0.9, volume: 0.32, filterFrom: 900, filterTo: 50 },
  longe: { noise: true, duration: 1.2, volume: 0.12, filterFrom: 300, filterTo: 40 },
  impacto: { noise: true, duration: 0.35, volume: 0.22, filterFrom: 1600, filterTo: 200 },
  madeira: { wave: 'square', from: 180, to: 70, duration: 0.18, volume: 0.1 },
  agua: { noise: true, duration: 0.5, volume: 0.12, filterFrom: 2600, filterTo: 600 },
  paiol: { noise: true, duration: 2.2, volume: 0.6, filterFrom: 1200, filterTo: 30 },
  mastro: { noise: true, duration: 1.4, volume: 0.3, filterFrom: 500, filterTo: 60 },
  afundando: { wave: 'sawtooth', from: 160, to: 40, duration: 2.5, volume: 0.12 },
  sino: { wave: 'sine', from: 880, to: 870, duration: 0.8, volume: 0.12 },
  abordagem: { wave: 'sawtooth', from: 300, to: 600, duration: 0.6, volume: 0.1 },
  vitoria: { wave: 'triangle', from: 400, to: 1600, duration: 1.4, volume: 0.14 },
  derrota: { wave: 'sawtooth', from: 300, to: 50, duration: 2, volume: 0.15 },
  clique: { wave: 'square', from: 700, to: 500, duration: 0.04, volume: 0.04 },
  ouro: { wave: 'sine', from: 1320, to: 1760, duration: 0.2, volume: 0.08 },
  trovao: { noise: true, duration: 2.4, volume: 0.35, filterFrom: 500, filterTo: 30 },
  vela: { noise: true, duration: 0.4, volume: 0.06, filterFrom: 1200, filterTo: 600 }
};
