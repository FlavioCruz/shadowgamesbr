/**
 * Os caças do jogador, os mesmos nos três jogos de arcade. Cada um lembra um caça famoso de Star Citizen
 * no jeito de voar e na silhueta, com desenho e nome próprios.
 *
 * speed e agility vão de 0 a 1 (cada jogo transforma em velocidade e manobra do seu jeito);
 * fireRate = tiros por segundo; damage = dano por tiro; pierce = naves que o tiro atravessa;
 * shields = golpes que o escudo segura em cada vida antes de a nave explodir.
 */
import { DESIGNS } from './designs.js';
import { clamp } from './math.js';
import { t, localize } from './i18n.js';

export const FIGHTERS = [
  {
    id: 'gladio',
    name: 'Gládio',
    role: 'Caça leve',
    text: 'Ágil e equilibrado, com dois canhões nas pontas das asas.',
    design: DESIGNS.gladio,
    shotColor: '#7fe9ff',
    speed: 0.75,
    agility: 0.8,
    fireRate: 6,
    damage: 1,
    pierce: 0,
    shields: 0
  },
  {
    id: 'vespa',
    name: 'Vespa',
    role: 'Caça médio',
    text: 'Pesado e blindado: escudo extra e três canhões em leque.',
    design: DESIGNS.vespa,
    shotColor: '#ffd84a',
    speed: 0.5,
    agility: 0.55,
    fireRate: 3.6,
    damage: 1,
    pierce: 0,
    shields: 1
  },
  {
    id: 'flecha',
    name: 'Flecha',
    role: 'Interceptador',
    text: 'O mais rápido de todos, com um canhão de tiro rápido no nariz.',
    design: DESIGNS.flecha,
    shotColor: '#ff9a4a',
    speed: 1,
    agility: 1,
    fireRate: 8.5,
    damage: 1,
    pierce: 0,
    shields: 0
  },
  {
    id: 'sabre',
    name: 'Sabre',
    role: 'Caça furtivo',
    text: 'Tiro pesado e lento que atravessa a primeira nave que destrói.',
    design: DESIGNS.sabre,
    shotColor: '#b49bff',
    speed: 0.8,
    agility: 0.7,
    fireRate: 3.2,
    damage: 2,
    pierce: 1,
    shields: 0
  }
];

localize(FIGHTERS, ['name', 'role', 'text']);

export const fighterById = id => FIGHTERS.find(fighter => fighter.id === id) || FIGHTERS[0];

/** Dano por segundo, contando todos os canhões e o tiro que atravessa. */
export const damagePerSecond = fighter => fighter.fireRate * fighter.damage * fighter.design.guns.length * (1 + fighter.pierce * 0.5);

const MAX_DPS = 12;
const MAX_SHIELDS = 1;
/** Barras da tela de escolha (0 a 1). */
export const fighterStats = fighter => [
  { label: t('Velocidade'), value: fighter.speed },
  { label: t('Manobra'), value: fighter.agility },
  { label: t('Poder de fogo'), value: clamp(damagePerSecond(fighter) / MAX_DPS, 0.1, 1) },
  { label: t('Escudo'), value: (fighter.shields + 1) / (MAX_SHIELDS + 1) }
];
