/** Números do Patrulha do Cânion (unidades da tela lógica de 540 × 720). */
export const VIEW = { width: 540, height: 720 };

/* ---------- cânion ---------- */
export const SEGMENT = 40; // distância entre duas bordas do cânion
export const SECTION_EDGES = 40; // bordas por seção; cada seção termina numa barreira pirata
export const GATE_EDGE = SECTION_EDGES - 4; // borda da seção onde fica a barreira
export const CANYON = {
  seed: 1977, // o mesmo cânion em toda partida, como nos cartuchos
  center: VIEW.width / 2,
  calmWidth: 240, // largura no começo e no fim de cada seção (onde se renasce)
  calmStartEdges: 4,
  calmEndEdges: 6,
  steerEdges: 8, // bordas antes do fim em que o canal volta para o meio
  wallMargin: 26, // parede mínima de cada lado da tela
  centerStep: 26, // quanto o centro pode andar de uma borda para a outra
  widthStep: 34,
  narrowest: [190, 120], // largura mínima do canal: na seção 0 → nas difíceis
  widest: [420, 330],
  hardAt: 10, // seção a partir da qual a dificuldade para de subir
  firstIslandEdge: 10, // sem ilha logo depois de onde se (re)nasce
  islandMinWidth: 300,
  islandChance: [0.22, 0.34],
  islandHalf: [30, 90],
  islandStep: 25,
  minPassage: 88 // espaço livre de cada lado de uma ilha
};

/* ---------- jogador ---------- */
export const PLAYER = {
  screenY: 600, // altura fixa do caça na tela
  radius: 15,
  lateral: { slow: 210, fast: 360 }, // velocidade de lado, do caça mais lento ao mais rápido
  accel: { low: 900, high: 1900 }, // aceleração de lado (manobra)
  maxBank: 0.28 // inclinação nas curvas (rad)
};
/* velocidade de avanço (unidades/s), multiplicada pela velocidade do caça */
export const SCROLL = { slow: 65, cruise: 115, fast: 200 };
export const SHOT = { speed: 760, life: 1.1 };
export const FUEL = { drainPerSecond: 1 / 28, refillPerSecond: 0.45, low: 0.25, alarmEvery: 0.5, tickEvery: 0.12 };
export const RESPAWN_PROTECTION = 2;
export const EXTRA_LIFE_EVERY = 10000;

/* ---------- inimigos e alvos ---------- */
export const FOES = {
  saqueador: { radius: 20, hp: 1, points: 30, speed: 55, wake: 260, moves: 'patrol' },
  caveira: { radius: 15, hp: 1, points: 60, speed: 95, wake: 330, moves: 'patrol' },
  lamina: { radius: 16, hp: 1, points: 100, speed: 230, wake: 560, moves: 'cross' },
  ceifador: { radius: 18, hp: 2, points: 150, speed: 40, wake: 440, moves: 'patrol', fireEvery: 1.8, shotSpeed: 260 }
};
export const DEPOT = { radius: 18, every: [7, 10] }; // bordas entre tanques (+ até 3 nas seções difíceis); o tiro não os destrói
export const GATE = { hp: 4, points: 500, thickness: 10 };
/* cápsulas de bônus: chance ao abater um inimigo; a barreira sempre solta uma, um pouco adiante */
export const DROPS = { foe: 0.14, gateAhead: 70 };
/* chance de um inimigo em cada borda e o peso de cada tipo, conforme a seção */
export const SPAWN = { chance: [0.32, 0.5], firstLaminaSection: 1, firstCeifadorSection: 3 };
