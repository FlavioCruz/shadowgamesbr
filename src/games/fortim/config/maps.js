/**
 * Os mapas: receitas para o gerador de terreno comum (src/shared/voxel/gen.js), com o Coração no meio
 * (a "base" do gerador abre a clareira) e o céu de cada lugar. O que muda de um para o outro: quanto de
 * floresta (madeira), de serra (pedra e minério), rios e lagos.
 */
import { localize } from '../i18n.js';

const common = { size: [384, 104, 384], edge: 52, bases: [{ at: [0.5, 0.5], team: 0, r: 14 }], plainBases: true };

export const MAPS = localize(
  [
    {
      id: 'clareira',
      n: 'Clareira do Carvalho',
      d: 'Floresta fechada, um rio de um lado e colinas suaves. Muita madeira, pouco ferro.',
      seed: 4101,
      water: 28,
      mountains: 0.3,
      hills: 11,
      forest: 0.58,
      river: [{ horizontal: false, at: 0.24 }],
      ore: 0.6,
      snow: 999
    },
    {
      id: 'pedreira',
      n: 'Serra da Pedreira',
      d: 'Morros de pedra com veios de ferro e de cristal. Pouca madeira.',
      seed: 4207,
      water: 24,
      mountains: 0.7,
      peak: 62,
      hills: 16,
      forest: 0.26,
      rivers: 0,
      ore: 1.6,
      snow: 999
    },
    {
      id: 'lagoa',
      n: 'Lagoa Funda',
      d: 'Um lago perto do forte e um bosque de outono. A água segura os Ocos.',
      seed: 4313,
      water: 28,
      mountains: 0.4,
      hills: 10,
      forest: 0.45,
      autumn: -1,
      rivers: 0,
      lake: [0.66, 0.36, 0.11],
      ore: 0.9,
      snow: 999
    },
    {
      id: 'inverno',
      n: 'Vale Gelado',
      d: 'Neve, pinheiros e serras altas. Noites mais escuras.',
      seed: 4419,
      water: 26,
      mountains: 0.55,
      peak: 70,
      hills: 13,
      forest: 0.42,
      river: [{ horizontal: true, at: 0.72 }],
      ore: 1.1,
      snow: 24,
      dark: true
    }
  ].map(m => ({ ...common, ...m })),
  ['n', 'd']
);
export const mapById = id => MAPS.find(m => m.id === id) || MAPS[0];
