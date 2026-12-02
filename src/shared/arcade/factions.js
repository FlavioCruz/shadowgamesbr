/**
 * Os inimigos dos jogos de arcade: os Vandull (clãs alienígenas de naves-lâmina) e os Piratas.
 * Aqui ficam nome, facção e desenho; quanto cada um aguenta, vale e como se move é de cada jogo.
 */
import { DESIGNS } from './designs.js';
import { localize } from './i18n.js';

export const FACTIONS = {
  vandull: { name: 'Vandull', color: '#ff3d5a', text: 'Clãs alienígenas de naves-lâmina. Atacam em bando e não recuam.' },
  piratas: { name: 'Piratas', color: '#ffb02e', text: 'Bandos de naves remendadas, armadas com o que conseguiram roubar.' }
};

export const ENEMIES = {
  lamina: { faction: 'vandull', name: 'Lâmina', design: DESIGNS.lamina },
  ceifador: { faction: 'vandull', name: 'Ceifador', design: DESIGNS.ceifador },
  enxame: { faction: 'vandull', name: 'Enxame', design: DESIGNS.enxame },
  saqueador: { faction: 'piratas', name: 'Saqueador', design: DESIGNS.saqueador },
  caveira: { faction: 'piratas', name: 'Caveira', design: DESIGNS.caveira },
  corsario: { faction: 'piratas', name: 'Corsário', design: DESIGNS.corsario }
};
localize(FACTIONS, ['name', 'text']);
localize(ENEMIES, ['name']);
