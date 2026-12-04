/**
 * As classes de navio, os tipos de munição e as melhorias do estaleiro. As medidas do casco estão em
 * voxels de 0,5 m (L comprimento, B boca, D pontal até o convés); `masts` são os mastros (posição ao longo
 * do casco, de 0 = proa a 1 = popa, e altura); `guns` é quantos canhões por bordo.
 *
 *   speed: velocidade máxima com o vento de través (m/s) · turn: o quanto vira (rad/s na velocidade máxima)
 *   crew: tripulação · reload: segundos para recarregar uma bordada · gold: preço no estaleiro
 */
import { localize } from '../i18n.js';

export const SHIPS = localize(
  [
    { id: 'chalupa', n: 'Chalupa', d: 'Pequena e rápida, vira em qualquer canto. Poucos canhões.', L: 38, B: 11, D: 7, masts: [[0.42, 42]], guns: 4, speed: 11, turn: 0.55, crew: 40, reload: 6, gold: 0, castle: 0 },
    { id: 'bergantim', n: 'Bergantim', d: 'Dois mastros e uma bordada respeitável.', L: 50, B: 14, D: 9, masts: [[0.3, 50], [0.62, 46]], guns: 7, speed: 9.5, turn: 0.42, crew: 80, reload: 7, gold: 900, castle: 3 },
    { id: 'fragata', n: 'Fragata', d: 'Três mastros, rápida para o tamanho, muitos canhões.', L: 66, B: 18, D: 11, masts: [[0.24, 60], [0.5, 66], [0.76, 52]], guns: 11, speed: 8.6, turn: 0.32, crew: 150, reload: 8, gold: 2400, castle: 4 },
    { id: 'galeao', n: 'Galeão', d: 'Um castelo flutuante: lento, enorme e com a maior bordada.', L: 76, B: 22, D: 13, masts: [[0.22, 62], [0.48, 70], [0.74, 56]], guns: 14, speed: 6.8, turn: 0.22, crew: 240, reload: 9, gold: 5200, castle: 7 }
  ],
  ['n', 'd']
);
export const shipById = id => SHIPS.find(s => s.id === id) || SHIPS[0];

/** Munição: dano no casco, no cordame (mastros e velas) e na tripulação; velocidade e alcance. */
export const SHOTS = localize(
  [
    { id: 'bala', n: 'Bala', d: 'Abre rombos no casco. Rombo abaixo da linha d’água alaga o navio.', hull: 7, rig: 3, crew: 2, radius: 0.85, speed: 78, color: 0x2a2a2a, key: '1' },
    { id: 'corrente', n: 'Corrente', d: 'Rasga velas e corta mastros. Alcance menor.', hull: 2, rig: 9, crew: 1, radius: 1.5, speed: 62, color: 0x5a5a60, key: '2' },
    { id: 'metralha', n: 'Metralha', d: 'Derruba a tripulação de perto: menos gente para recarregar, bombear e abordar.', hull: 1.2, rig: 2, crew: 9, radius: 1.8, speed: 58, color: 0x8a8a80, key: '3', short: true },
    { id: 'incendiaria', n: 'Incendiária', d: 'Bala em brasa: põe fogo no convés. Perto do paiol, é o fim do navio.', hull: 3, rig: 3, crew: 2, radius: 0.9, speed: 70, color: 0xff6a20, fire: true, key: '4' }
  ],
  ['n', 'd']
);
export const shotById = id => SHOTS.find(s => s.id === id) || SHOTS[0];

/** Melhorias do estaleiro (valem para qualquer navio da sua frota na campanha). */
export const UPGRADES = localize(
  [
    { id: 'casco', n: 'Casco reforçado', d: 'Tábuas mais grossas: as balas abrem rombos menores.', cost: [500, 1300] },
    { id: 'bombas', n: 'Bombas de porão', d: 'Tiram água 50% mais rápido por nível.', cost: [400, 1000] },
    { id: 'canhoes', n: 'Canhões longos', d: 'Bala 12% mais rápida (mais alcance) e recarga 10% menor por nível.', cost: [600, 1500] },
    { id: 'velas', n: 'Velas de lona fina', d: '+8% de velocidade por nível.', cost: [450, 1100] },
    { id: 'tripulacao', n: 'Tripulação veterana', d: '+20% de tripulação; abordam melhor.', cost: [700] }
  ],
  ['n', 'd']
);
export const noUpgrades = () => Object.fromEntries(UPGRADES.map(u => [u.id, 0]));

export const DIFFICULTY = localize(
  [
    { id: 'facil', n: 'Grumete', aim: 0.55, reload: 1.35, hull: 0.8 },
    { id: 'normal', n: 'Marujo', aim: 0.8, reload: 1, hull: 1 },
    { id: 'dificil', n: 'Lobo do mar', aim: 1, reload: 0.85, hull: 1.2 }
  ],
  ['n']
);
export const difficultyById = id => DIFFICULTY.find(d => d.id === id) || DIFFICULTY[1];
