/** Números do Invasão Vandull (tela lógica de 540 × 720). */
export const VIEW = { width: 540, height: 720 };

export const PLAYER = { y: 664, radius: 16, speed: { slow: 210, fast: 340 }, margin: 22 };
export const SHOT = { speed: 640, life: 1.3 };
export const RESPAWN_PROTECTION = 1.5;
export const EXTRA_LIFE_EVERY = 1500;

/* a formação: uma linha de cada tipo, de cima para baixo */
export const FORMATION = {
  rows: ['ceifador', 'lamina', 'lamina', 'enxame', 'enxame'],
  columns: 9,
  spacingX: 48,
  spacingY: 42,
  top: 120, // altura da primeira linha na onda 1
  lowerPerWave: 16, // cada onda começa um pouco mais embaixo…
  lowestTop: 216, // …até aqui
  stepX: 9, // passo de lado a cada batida da marcha
  drop: 18, // descida ao bater na borda
  margin: 18,
  interval: { fastest: 0.035, slowest: 0.62 }, // tempo entre batidas (acelera com menos naves)
  waveSpeedup: 0.07 // cada onda marcha 7% mais rápido
};
export const INVADERS = {
  ceifador: { radius: 15, points: 30 },
  lamina: { radius: 15, points: 20 },
  enxame: { radius: 13, points: 10 }
};
export const INVASION_LINE = 616; // se a formação chega aqui, invadiu
export const ENEMY_FIRE = { every: [0.45, 1.3], speed: 230, speedPerWave: 14, maxShots: 3, aimChance: 0.5 };
export const MARCH_NOTES = [160, 142, 126, 112];

/* o saqueador pirata que cruza o alto da tela (vale pontos-surpresa) */
export const RAIDER = { kind: 'saqueador', radius: 18, y: 78, speed: 120, every: [16, 26], points: [50, 100, 150, 300] };

/* cápsulas de bônus: chance por nave Vandull, o saqueador sempre solta; caem a fall unidades/s */
export const DROPS = { invader: 0.035, raider: 1, fall: 75, belowPlayer: 30 };

/* rochas que protegem o jogador e se desfazem com os tiros */
export const BUNKERS = { count: 4, top: 560, cell: 6, columns: 12, rows: 8, blastRadius: 8 };
