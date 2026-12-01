/** Números do Cinturão Perdido. A tela tem 600 unidades no lado menor; o maior acompanha a tela. */
export const VIEW = { width: 600, height: 600, adaptive: true, maxRatio: 1.8 };

export const SHIP = {
  radius: 15,
  turn: { low: 3.4, high: 5.6 }, // rad/s, do caça menos ao mais manobrável
  thrust: { low: 240, high: 390 }, // aceleração
  maxSpeed: { low: 300, high: 440 },
  drag: 0.35 // perda de velocidade por segundo (fração)
};
export const SHOT = { speed: 560, life: 0.95, inherit: 1 };
export const HYPERSPACE = { cooldown: 4, protect: 0.6, margin: 60 };
export const RESPAWN = { protect: 2.5, clearRadius: 110 };
export const EXTRA_LIFE_EVERY = 10000;
export const THRUST_SOUND_EVERY = 0.09;

/* rochas: tamanho 3 (grande) se parte em dois 2, que se partem em dois 1 */
export const ROCKS = {
  3: { radius: 46, points: 20, speed: [28, 60] },
  2: { radius: 26, points: 50, speed: [50, 100] },
  1: { radius: 14, points: 100, speed: [70, 145] }
};
export const WAVES = { firstRocks: 4, extraPerWave: 1, maxRocks: 11, pause: 2, speedPerWave: 0.06, safeDistance: 170 };

/* naves inimigas: aparecem de tempos em tempos, entrando por um lado */
export const RAIDERS = {
  caveira: { radius: 14, hp: 1, points: 300, speed: 120, fireEvery: 1.4, aimError: 0.25, shotSpeed: 300, moves: 'zigzag', firstWave: 1 },
  corsario: { radius: 24, hp: 3, points: 200, speed: 70, fireEvery: 1.1, aimError: 1.2, shotSpeed: 260, moves: 'zigzag', firstWave: 1 },
  lamina: { radius: 16, hp: 2, points: 400, speed: 190, turn: 2.2, moves: 'chase', firstWave: 3 }
};
/* cápsulas de bônus: chance ao destruir (rocha de qualquer tamanho / nave inimiga), deriva e duração */
export const DROPS = { rock: 0.035, raider: 0.5, drift: 30, life: 10 };
export const RAID_SCHEDULE = { firstDelay: 12, interval: [16, 7], intervalDropPerWave: 1, maxAtOnce: [1, 2], doubleFromWave: 5, zigzagEvery: [1, 2.2] };
