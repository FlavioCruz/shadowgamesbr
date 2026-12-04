/**
 * A campanha "Corsário da Coroa": seis missões contra a Irmandade da Maré Negra. Cada missão: o mar
 * (semente, ilhas, fortes), o tempo (céu, ondas, vento), onde começam o jogador, os aliados e os
 * inimigos (posições em fração do mapa), o objetivo e o ouro de recompensa. A Batalha rápida e o
 * multijogador usam os mares de SEAS.
 *
 * Objetivos: 'sink' (afundar ou render todos), 'escort' (o mercante chega ao porto), 'fort' (calar os
 * canhões do forte), 'capture' (abordar o navio marcado: afundá-lo é falhar), 'boss' (o capitânia).
 */
import { localize } from '../i18n.js';

export const MISSIONS = localize(
  [
    {
      id: 'm1',
      n: 'Primeiro sangue',
      d: 'Duas chalupas da Maré Negra estão saqueando os pescadores da Ilha Verde. A Coroa lhe deu uma carta de corso e uma chalupa: mostre o que sabe.',
      g: 'Afunde ou renda as duas chalupas',
      sea: { seed: 101, islands: 5 },
      sky: 'dia',
      amp: 0.8,
      wind: [Math.PI * 0.5, 0.8],
      player: { at: [0.3, 0.5], yaw: -Math.PI / 2 },
      allies: [],
      enemies: [
        { cls: 'chalupa', at: [0.72, 0.42], pirate: true },
        { cls: 'chalupa', at: [0.74, 0.6], pirate: true }
      ],
      goal: 'sink',
      reward: 400
    },
    {
      id: 'm2',
      n: 'O comboio do sal',
      d: 'O bergantim Salineiro leva o sal de três vilas até o porto. A Irmandade sabe da rota. Leve-o inteiro até a marca do porto.',
      g: 'O Salineiro tem que chegar ao porto',
      sea: { seed: 202, islands: 6 },
      sky: 'dia',
      amp: 1,
      wind: [Math.PI * 0.25, 0.9],
      player: { at: [0.2, 0.75], yaw: -Math.PI * 0.75 },
      allies: [],
      escort: { cls: 'bergantim', at: [0.22, 0.82], to: [0.82, 0.2], name: 'Salineiro' },
      enemies: [
        { cls: 'chalupa', at: [0.55, 0.35], pirate: true },
        { cls: 'chalupa', at: [0.62, 0.55], pirate: true },
        { cls: 'bergantim', at: [0.7, 0.3], pirate: true, late: 50 }
      ],
      goal: 'escort',
      reward: 700
    },
    {
      id: 'm3',
      n: 'O forte da Ponta Negra',
      d: 'A Irmandade tomou o forte da Ponta Negra e afunda quem passa. Cale os oito canhões da muralha. Um bergantim guarda a baía.',
      g: 'Destrua os canhões do forte',
      sea: { seed: 303, islands: 4, forts: [{ at: [0.62, 0.38] }] },
      sky: 'tarde',
      amp: 0.9,
      wind: [Math.PI, 0.8],
      player: { at: [0.2, 0.7], yaw: -Math.PI * 0.8 },
      allies: [],
      enemies: [{ cls: 'bergantim', at: [0.5, 0.5], pirate: true }],
      goal: 'fort',
      reward: 900
    },
    {
      id: 'm4',
      n: 'A presa',
      d: 'O galeão Santa Prata leva o ouro roubado da Coroa. Afundar não serve: derrube a tripulação com metralha e aborde (F). Se tomar o navio, ele é seu.',
      g: 'Aborde e tome o Santa Prata (sem afundá-lo)',
      sea: { seed: 404, islands: 5 },
      sky: 'dia',
      amp: 0.9,
      wind: [Math.PI * 1.5, 0.7],
      player: { at: [0.25, 0.3], yaw: Math.PI * 1.25 },
      allies: [{ cls: 'chalupa' }],
      enemies: [
        { cls: 'galeao', at: [0.7, 0.68], pirate: true, target: true, name: 'Santa Prata', slow: 0.55 },
        { cls: 'chalupa', at: [0.62, 0.62], pirate: true },
        { cls: 'chalupa', at: [0.76, 0.76], pirate: true }
      ],
      goal: 'capture',
      reward: 1500,
      prize: 'galeao'
    },
    {
      id: 'm5',
      n: 'Tempestade',
      d: 'Duas fragatas da Irmandade aproveitam a tempestade para atacar a frota da Coroa. Ondas altas: mire na hora em que o casco deles sobe.',
      g: 'Afunde ou renda as duas fragatas',
      sea: { seed: 505, islands: 4 },
      sky: 'tempestade',
      amp: 2.2,
      wind: [Math.PI * 0.1, 1],
      player: { at: [0.3, 0.6], yaw: -Math.PI / 2 },
      allies: [{ cls: 'bergantim' }],
      enemies: [
        { cls: 'fragata', at: [0.72, 0.4], pirate: true },
        { cls: 'fragata', at: [0.76, 0.62], pirate: true }
      ],
      goal: 'sink',
      reward: 1300
    },
    {
      id: 'm6',
      n: 'A Maré Negra',
      d: 'A capitânia da Irmandade, o galeão Viúva Negra, saiu do esconderijo com toda a frota. Afunde a Viúva e a Maré Negra acaba hoje.',
      g: 'Afunde a Viúva Negra',
      sea: { seed: 606, islands: 6, forts: [{ at: [0.8, 0.8] }] },
      sky: 'tarde',
      amp: 1.2,
      wind: [Math.PI * 0.75, 0.9],
      player: { at: [0.2, 0.4], yaw: -Math.PI / 2 },
      allies: [{ cls: 'fragata' }, { cls: 'bergantim' }],
      enemies: [
        { cls: 'galeao', at: [0.72, 0.5], pirate: true, boss: true, name: 'Viúva Negra' },
        { cls: 'fragata', at: [0.66, 0.36], pirate: true },
        { cls: 'fragata', at: [0.66, 0.64], pirate: true },
        { cls: 'bergantim', at: [0.8, 0.3], pirate: true, late: 60 }
      ],
      goal: 'boss',
      reward: 3000
    }
  ],
  ['n', 'd', 'g']
);
export const missionById = id => MISSIONS.find(m => m.id === id);

/** Os mares da batalha rápida e do multijogador. */
export const SEAS = localize(
  [
    { id: 'arquipelago', n: 'Arquipélago', d: 'Ilhas espalhadas para se esconder e emboscar.', sea: { seed: 911, islands: 8 }, sky: 'dia', amp: 0.9 },
    { id: 'mar-aberto', n: 'Mar aberto', d: 'Quase nada no caminho: só vento, canhão e manobra.', sea: { seed: 922, islands: 2, big: 0.6 }, sky: 'tarde', amp: 1.1 },
    { id: 'baia', n: 'Baía do forte', d: 'Um forte da Irmandade atira em quem chega perto.', sea: { seed: 933, islands: 4, forts: [{ at: [0.5, 0.2] }] }, sky: 'dia', amp: 0.8 },
    { id: 'tempestade', n: 'Tempestade', d: 'Ondas altas e céu fechado.', sea: { seed: 944, islands: 5 }, sky: 'tempestade', amp: 2.1 }
  ],
  ['n', 'd']
);
export const seaById = id => SEAS.find(s => s.id === id) || SEAS[0];
