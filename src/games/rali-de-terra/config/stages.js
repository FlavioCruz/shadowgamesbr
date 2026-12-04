/**
 * As seis etapas do campeonato (cada uma sai de uma semente: o mesmo traçado em todo navegador), os
 * carros, os rivais, a pontuação e a dificuldade. Circuito = voltas fechadas; especial = de um ponto a
 * outro, contra o relógio.
 */
import { localize } from '../i18n.js';

export const STAGES = localize(
  [
    { id: 'vale', n: 'Vale do Barro', d: 'Circuito curto com poças de lama e um riacho para atravessar.', seed: 11, loop: true, laps: 2, hills: 18, forest: 0.8, features: { lama: 4, cascalho: 1, riacho: 1, saltos: 2 }, sky: 'dia' },
    { id: 'serra', n: 'Serra Seca', d: 'Especial de cascalho pelas cristas, com saltos nas lombadas.', seed: 23, loop: false, points: 16, hills: 34, forest: 0.45, features: { lama: 0, cascalho: 4, riacho: 0, saltos: 4 }, sky: 'tarde' },
    { id: 'pinheiral', n: 'Pinheiral', d: 'Circuito apertado no meio do mato: árvore não perdoa.', seed: 37, loop: true, laps: 2, hills: 22, forest: 1.3, features: { lama: 2, cascalho: 2, riacho: 1, saltos: 2 }, sky: 'nublado' },
    { id: 'travessia', n: 'Travessia', d: 'Especial que cruza o mesmo rio três vezes.', seed: 41, loop: false, points: 18, hills: 20, forest: 0.7, features: { lama: 2, cascalho: 1, riacho: 3, saltos: 2 }, sky: 'dia' },
    { id: 'morro', n: 'Morro do Salto', d: 'Circuito de morros grandes: salto atrás de salto.', seed: 53, loop: true, laps: 2, hills: 44, forest: 0.6, features: { lama: 1, cascalho: 2, riacho: 0, saltos: 6 }, sky: 'tarde' },
    { id: 'final', n: 'Grande Final', d: 'A especial mais longa: tem de tudo, e o fim de tarde chegando.', seed: 67, loop: false, points: 22, hills: 30, forest: 0.9, features: { lama: 3, cascalho: 3, riacho: 2, saltos: 4 }, sky: 'aurora' }
  ],
  ['n', 'd']
);
export const stageById = id => STAGES.find(s => s.id === id) || STAGES[0];

export const CAR_INFO = localize(
  [
    { id: 'hatch', n: 'Faísca', d: 'Hatch leve e ágil, tração dianteira.' },
    { id: 'seda', n: 'Trovão', d: 'Sedã de tração nas quatro: o mais equilibrado.' },
    { id: 'picape', n: 'Mula', d: 'Picape pesada: forte na lama, lenta nas curvas.' },
    { id: 'buggy', n: 'Gafanhoto', d: 'Buggy de suspensão longa, tração traseira: voa nos saltos e derrapa fácil.' }
  ],
  ['n', 'd']
);
export const RIVALS = ['Lia Ventura', 'Beto Cascalho', 'Nina Poeira', 'Duda Lama', 'Rui Barranco', 'Téo Serra', 'Ana Curva'];
export const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
export const DIFFICULTY = localize(
  [
    { id: 'facil', n: 'Fácil', skill: 0.8 },
    { id: 'normal', n: 'Normal', skill: 0.88 },
    { id: 'dificil', n: 'Difícil', skill: 0.96 }
  ],
  ['n']
);
export const difficultyById = id => DIFFICULTY.find(d => d.id === id) || DIFFICULTY[1];
