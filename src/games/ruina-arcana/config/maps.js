/**
 * Os mapas. Cada um é uma receita para o gerador (world/gen.js): semente, tamanho em voxels, nível da
 * água, quanto de montanha e de floresta, rios e as povoações (posições em fração do mapa). O mesmo
 * mapa sai igual em todo navegador.
 *
 * Arenas: com as bases (onde se nasce e se troca de magias). História: um mapa por capítulo.
 */
import { localize } from '../i18n.js';
import { M } from '../../../shared/voxel/materials.js';

export const ARENAS = [
  {
    id: 'vale',
    n: 'Vale do Moinho',
    d: 'Uma vila no meio do vale, com moinho, campos de trigo e um rio. Floresta dos dois lados.',
    seed: 1101,
    size: [384, 112, 384],
    water: 28,
    mountains: 0.35,
    forest: 0.45,
    river: [{ horizontal: false, at: 0.34 }],
    villages: [{ at: [0.55, 0.5], houses: 9, r: 40 }],
    bases: [
      { at: [0.2, 0.25], team: 0 },
      { at: [0.82, 0.75], team: 1 },
      { at: [0.8, 0.22], team: 2 },
      { at: [0.22, 0.8], team: 3 }
    ],
    sky: 'dia',
    snow: 999
  },
  {
    id: 'ruinas',
    n: 'Ruínas de Corvalto',
    d: 'Um castelo abandonado num morro, ruínas e montanhas em volta. Muita pedra para derrubar.',
    seed: 2207,
    size: [384, 112, 384],
    water: 26,
    mountains: 0.6,
    peak: 70,
    forest: 0.35,
    rivers: 1,
    castles: [{ at: [0.5, 0.5], r: 30 }],
    ruins: [{ at: [0.25, 0.6], r: 14 }, { at: [0.7, 0.3], r: 12 }],
    bases: [
      { at: [0.2, 0.2], team: 0 },
      { at: [0.8, 0.8], team: 1 },
      { at: [0.82, 0.2], team: 2 },
      { at: [0.18, 0.82], team: 3 }
    ],
    sky: 'tarde',
    banner: M.clothRed,
    snow: 999
  },
  {
    id: 'floresta',
    n: 'Floresta Funda',
    d: 'Árvores para todo lado (que queimam e caem), um acampamento de bandidos e um riacho.',
    seed: 3313,
    size: [352, 112, 352],
    water: 27,
    mountains: 0.3,
    forest: 0.85,
    rivers: 1,
    camps: [{ at: [0.5, 0.5], r: 18 }],
    bases: [
      { at: [0.2, 0.5], team: 0 },
      { at: [0.8, 0.5], team: 1 },
      { at: [0.5, 0.18], team: 2 },
      { at: [0.5, 0.82], team: 3 }
    ],
    sky: 'nublado',
    autumn: 0.2,
    snow: 999
  },
  {
    id: 'passo',
    n: 'Passo Gelado',
    d: 'Um lago entre montanhas nevadas e a torre de um bruxo. Gelo vira ponte; fogo vira água.',
    seed: 4421,
    size: [384, 120, 384],
    water: 32,
    base: 40,
    mountains: 0.8,
    peak: 90,
    forest: 0.4,
    rivers: 0,
    lake: [0.5, 0.52, 0.16],
    towers: [{ at: [0.5, 0.35], r: 12 }],
    villages: [{ at: [0.5, 0.7], houses: 5, r: 26, windmill: false, fields: false }],
    bases: [
      { at: [0.22, 0.5], team: 0 },
      { at: [0.78, 0.5], team: 1 },
      { at: [0.5, 0.15], team: 2 },
      { at: [0.5, 0.86], team: 3 }
    ],
    sky: 'dia',
    snow: 62
  },
  {
    id: 'cidade',
    n: 'Pedra-Alta',
    d: 'Uma cidade murada com igreja, feira e sobrados de telha. Para quem gosta de derrubar paredes.',
    seed: 5531,
    size: [416, 112, 416],
    water: 27,
    mountains: 0.4,
    forest: 0.3,
    rivers: 1,
    towns: [{ at: [0.5, 0.5], r: 52 }],
    bases: [
      { at: [0.16, 0.5], team: 0 },
      { at: [0.84, 0.5], team: 1 },
      { at: [0.5, 0.14], team: 2 },
      { at: [0.5, 0.86], team: 3 }
    ],
    sky: 'tarde',
    snow: 999
  }
];
localize(ARENAS);
export const arenaById = id => ARENAS.find(a => a.id === id) || ARENAS[0];

/** Mapas da história (um por capítulo). */
export const STORY_MAPS = {
  pedravale: {
    id: 'pedravale',
    n: 'Vale de Pedravale',
    seed: 7001,
    size: [512, 112, 512],
    water: 28,
    mountains: 0.4,
    forest: 0.6,
    river: [{ horizontal: true, at: 0.5 }],
    villages: [{ at: [0.62, 0.3], houses: 10, r: 42, name: 'Pedravale' }],
    towers: [{ at: [0.35, 0.72], r: 12, height: 30, name: 'Torre de Alarico' }],
    camps: [{ at: [0.24, 0.3], r: 20, name: 'Acampamento do Corvo' }],
    ruins: [{ at: [0.7, 0.7], r: 13 }],
    sky: 'dia',
    snow: 999
  },
  baronia: {
    id: 'baronia',
    n: 'Baronia de Ulrico',
    seed: 7102,
    size: [544, 112, 544],
    water: 27,
    mountains: 0.35,
    forest: 0.35,
    river: [{ horizontal: false, at: 0.55 }],
    villages: [{ at: [0.3, 0.35], houses: 9, r: 40, name: 'Trigal' }, { at: [0.3, 0.75], houses: 7, r: 34, name: 'Moinhos' }],
    castles: [{ at: [0.78, 0.5], r: 30, name: 'Forte do Barão' }],
    sky: 'tarde',
    banner: M.clothRed,
    snow: 999
  },
  rocaferro: {
    id: 'rocaferro',
    n: 'Rocaferro',
    seed: 7203,
    size: [576, 120, 576],
    water: 27,
    mountains: 0.55,
    peak: 78,
    forest: 0.35,
    rivers: 1,
    towns: [{ at: [0.45, 0.45], r: 54, name: 'Rocaferro' }],
    castles: [{ at: [0.75, 0.72], r: 30, name: 'Fortaleza do Martelo' }],
    villages: [{ at: [0.2, 0.75], houses: 6, r: 30 }],
    sky: 'nublado',
    banner: M.clothCream,
    snow: 999
  },
  conclave: {
    id: 'conclave',
    n: 'Picos do Conclave',
    seed: 7304,
    size: [512, 124, 512],
    water: 30,
    base: 42,
    mountains: 0.85,
    peak: 92,
    forest: 0.35,
    rivers: 0,
    towers: [{ at: [0.3, 0.3], r: 12, height: 40, name: 'Torre Leste' }, { at: [0.72, 0.32], r: 12, height: 40, name: 'Torre Oeste' }, { at: [0.5, 0.72], r: 14, height: 52, name: 'Torre do Conclave' }],
    ruins: [{ at: [0.5, 0.45], r: 16 }],
    sky: 'noite',
    snow: 60
  },
  lago: {
    id: 'lago',
    n: 'Lago de Prata',
    seed: 7405,
    size: [512, 112, 512],
    water: 28,
    mountains: 0.45,
    forest: 0.55,
    autumn: 0.15,
    lake: [0.5, 0.5, 0.17],
    rivers: 1,
    villages: [{ at: [0.22, 0.28], houses: 8, r: 36, name: 'Remanso' }],
    camps: [{ at: [0.8, 0.24], r: 20, name: 'Acampamento Cinzento' }],
    towers: [{ at: [0.26, 0.76], r: 12, height: 30, name: 'Torre Afogada' }],
    ruins: [{ at: [0.74, 0.74], r: 15 }],
    sky: 'tarde',
    snow: 999
  },
  valmira: {
    id: 'valmira',
    n: 'Valmira, a capital',
    seed: 7506,
    size: [576, 120, 576],
    water: 27,
    mountains: 0.4,
    forest: 0.3,
    rivers: 1,
    // a capital: muralha de 108 m de lado, catedral, duas praças de mercado e avenidas até os portões
    towns: [{ at: [0.46, 0.4], r: 108, name: 'Valmira', capital: true }],
    castles: [{ at: [0.8, 0.8], r: 30, name: 'Paço Real' }],
    villages: [{ at: [0.17, 0.8], houses: 8, r: 36, name: 'Vau' }],
    sky: 'nublado',
    banner: M.clothRed,
    snow: 999
  }
};
localize(Object.values(STORY_MAPS), ['n']);
