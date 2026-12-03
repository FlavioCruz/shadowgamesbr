/**
 * Os Ocos: criaturas de cinza e raiz que saem das fendas à noite e vão atrás do Coração do forte.
 * Quem não consegue passar, arromba (a força de cada golpe é comparada com a dureza do material, e o
 * que não sai acumula dano). As noites ficam mais difíceis: mais pontos para gastar em Ocos e tipos novos.
 *
 *   hp, speed (m/s), dmg (golpe em gente e no Coração), every (s entre golpes), power (força contra
 *   paredes), r/h (tamanho), crystal (cristais que deixa), cost (pontos na composição da noite), from
 *   (primeira noite em que aparece), field ('walk' contorna paredes; 'climb' sobe por elas)
 */
import { localize } from '../i18n.js';

export const ENEMIES = localize(
  [
    { id: 'rastejo', chew: 3, n: 'Rastejo', d: 'Pequeno e rápido. Arranha as paredes devagar.', hp: 40, speed: 4.4, dmg: 7, every: 0.8, power: 2.6, r: 0.34, h: 1.0, crystal: 1, cost: 1, from: 1, field: 'walk', color: 0x5a4a52 },
    { id: 'escalador', chew: 2, n: 'Escalador', d: 'Sobe pelas paredes em vez de arrombar.', hp: 55, speed: 3.6, dmg: 9, every: 0.9, power: 2, r: 0.32, h: 1.5, crystal: 1, cost: 2, from: 2, field: 'climb', climb: 3, color: 0x4a5a48 },
    { id: 'incendiario', chew: 2, n: 'Incendiário', d: 'Joga bolas de fogo de longe: madeira pega fogo.', hp: 65, speed: 3, dmg: 8, every: 1, power: 2, r: 0.36, h: 1.7, crystal: 2, cost: 3, from: 3, field: 'walk', ranged: { every: 3.6, range: 24, speed: 17 }, color: 0x6a3a2a },
    { id: 'estouro', chew: 2, n: 'Estouro', d: 'Corre até a parede e explode.', hp: 45, speed: 4.8, dmg: 0, every: 1, power: 7, r: 0.38, h: 1.3, crystal: 2, cost: 3, from: 4, field: 'walk', bomb: { radius: 2.3, power: 7.5, dmg: 70 }, color: 0x7a5a2a },
    { id: 'bruto', chew: 9, n: 'Bruto', d: 'Grande e lento. Derruba pedra com as mãos.', hp: 280, speed: 2.4, dmg: 26, every: 1.4, power: 7.5, r: 0.62, h: 2.5, crystal: 4, cost: 7, from: 5, field: 'walk', color: 0x4a4048 },
    { id: 'cavador', chew: 5, n: 'Cavador', d: 'Vem por baixo da terra e sai perto do Coração.', hp: 90, speed: 3.3, dmg: 12, every: 0.9, power: 4, r: 0.4, h: 1.4, crystal: 2, cost: 4, from: 6, field: 'walk', burrow: true, color: 0x6a5238 },
    { id: 'colosso', chew: 22, n: 'Colosso', d: 'Uma montanha de cinza: arromba qualquer coisa e joga pedras.', hp: 2600, speed: 1.9, dmg: 55, every: 1.8, power: 11, r: 1.25, h: 5.2, crystal: 30, cost: 40, from: 5, field: 'walk', boss: true, thrower: { every: 6.5, range: 34 }, color: 0x3a3236 }
  ],
  ['n', 'd']
);
export const enemyById = id => ENEMIES.find(e => e.id === id);

export const DIFFICULTY = localize(
  [
    { id: 'facil', n: 'Tranquila', hp: 0.75, dmg: 0.7, count: 0.75 },
    { id: 'normal', n: 'Normal', hp: 1, dmg: 1, count: 1 },
    { id: 'dificil', n: 'Difícil', hp: 1.3, dmg: 1.35, count: 1.3 }
  ],
  ['n']
);
export const DIFFICULTY_IDS = DIFFICULTY.map(d => d.id);
export const difficultyById = id => DIFFICULTY.find(d => d.id === id) || DIFFICULTY[1];

/** Noites da campanha. */
export const CAMPAIGN_NIGHTS = 10;

/**
 * As ondas de uma noite: a noite n tem n·9 + 8 pontos, divididos em 3 ondas (a última maior). Nas noites
 * 5 e 10 vem um Colosso (na 10, dois). Mais gente no multijogador (players).
 */
export function nightWaves(n, rng, opts = {}) {
  const diff = difficultyById(opts.difficulty);
  const players = Math.max(1, opts.players || 1);
  let budget = Math.round((n * 9 + 8) * diff.count * (1 + (players - 1) * 0.45));
  const kinds = ENEMIES.filter(e => !e.boss && e.from <= n);
  const waves = [[], [], []];
  const bosses = opts.endless ? Math.floor(n / 5) : n === 10 ? 2 : n === 5 ? 1 : 0;
  for (let i = 0; i < bosses; i++) waves[2].push('colosso');
  const share = [0.28, 0.32, 0.4];
  for (let w = 0; w < 3; w++) {
    let left = Math.round(budget * share[w]);
    let guard = 0;
    while (left > 0 && guard++ < 400) {
      // os mais novos aparecem um pouco mais
      const options = kinds.filter(k => k.cost <= left);
      if (!options.length) break;
      const weights = options.map(k => 1 + (k.from >= n - 1 ? 0.6 : 0) + (k.id === 'rastejo' ? 1.2 : 0));
      let r = rng() * weights.reduce((a, b) => a + b, 0);
      let pick = options[0];
      for (let i = 0; i < options.length; i++) {
        r -= weights[i];
        if (r <= 0) {
          pick = options[i];
          break;
        }
      }
      waves[w].push(pick.id);
      left -= pick.cost;
    }
  }
  return waves;
}
