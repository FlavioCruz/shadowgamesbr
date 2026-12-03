/**
 * A Oficina (perto do Coração, de dia): melhorias compradas com cristal, que valem até o fim da
 * campanha. Cada uma tem níveis (cost[i] = preço do nível i+1). No modo livre, tudo vem no máximo.
 */
import { localize } from '../i18n.js';

export const UPGRADES = localize(
  [
    { id: 'ferramenta', n: 'Ferramenta', d: 'Nível 2 quebra pedra e minério; nível 3, ferro. Cada nível também cava mais rápido.', cost: [8, 22], icon: '⛏️' },
    { id: 'besta', n: 'Besta', d: '+30% de dano por nível.', cost: [6, 14, 26], icon: '🏹' },
    { id: 'recarga', n: 'Recarga', d: 'A besta recarrega 20% mais rápido por nível.', cost: [8, 18], icon: '⏱️' },
    { id: 'vida', n: 'Vida', d: '+35 de vida por nível.', cost: [6, 14, 24], icon: '❤️' },
    { id: 'coracao', n: 'Coração', d: '+40% de vida do Coração por nível, e ele se recupera mais rápido de dia.', cost: [10, 20, 34], icon: '💠' },
    { id: 'balista', n: 'Balistas', d: '+35% de dano e de vida das balistas por nível.', cost: [10, 22], icon: '🎯' },
    { id: 'martelo', n: 'Martelo', d: 'O conserto sai pela metade do preço e mais rápido.', cost: [12], icon: '🔨' }
  ],
  ['n', 'd']
);
export const upgradeById = id => UPGRADES.find(u => u.id === id);
export const maxLevels = () => Object.fromEntries(UPGRADES.map(u => [u.id, u.cost.length]));
export const noLevels = () => Object.fromEntries(UPGRADES.map(u => [u.id, 0]));

/** Os números que as melhorias mudam. */
export function stats(lv = {}) {
  const l = id => lv[id] || 0;
  return {
    toolTier: 1 + l('ferramenta'),
    toolPower: [3, 6.6, 9.5][l('ferramenta')],
    toolSpeed: 1 + l('ferramenta') * 0.45,
    boltDmg: 34 * (1 + l('besta') * 0.3),
    reload: 0.8 * Math.pow(0.8, l('recarga')),
    hp: 100 + l('vida') * 35,
    heart: Math.round(1500 * (1 + l('coracao') * 0.4)),
    heartRegen: 4 + l('coracao') * 4,
    turret: 1 + l('balista') * 0.35,
    repairCost: l('martelo') ? 0.5 : 1,
    repairRate: l('martelo') ? 1.6 : 1
  };
}
