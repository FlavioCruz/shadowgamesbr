/**
 * Os materiais do mundo. Cada voxel (cubo de 0,5 m) guarda só o número do material; o resto vem daqui:
 *   color  cor base (o shader varia um pouco a cor de cada voxel e desenha o padrão do material)
 *   hard   dureza: a força que uma explosão precisa ter ali para arrancar o voxel (Infinity = rocha-mãe)
 *   cut    resistência ao corte: a força que uma lâmina precisa ter (Infinity = não corta)
 *   flam   chance de pegar fogo (0 = não queima) · burn = segundos queimando · into = no que vira depois
 *   kind   'solid' (cubo), 'plant' (duas folhas cruzadas, dá para atravessar), 'water'
 *   pattern  desenho no shader: 0 liso, 1 grama, 2 tábua, 3 tijolo, 4 folha, 5 palha, 6 pedra, 7 pedra
 *            de muro, 8 tronco, 10 telha, 11 vidro, 12 neve, 13 carvão, 14 trigo, 15 capim, 16 flores,
 *            17 rocha derretida (brilha), 18 minério (pintas da cor do material na pedra), 19 chapa com
 *            rebites, 20 portão (tábuas em pé com cintas de ferro), 21 lanterna (brilha)
 *   weak   explosões e ondas arrancam com metade da força (solo solto, folhas, palha)
 */
/**
 * Metros por voxel. Fica 0,5 em todo jogo; o Ruína Arcana troca para 0,25 no computador (mais detalhe),
 * antes de gerar o mundo, com setVoxelSize. Quem usa lê VOXEL na hora (não guarde em constante no topo).
 */
export let VOXEL = 0.5;
/** Troca o tamanho do voxel (antes de gerar o mundo e montar as malhas). */
export function setVoxelSize(m) {
  VOXEL = m;
}

const RAW = [
  // id, chave, nome, cor, dureza, corte, inflamável, queima (s), vira, tipo, padrão
  [0, 'air', 'Ar', 0x000000, 0, 0, 0, 0, 0, 'air', 0],
  [1, 'bedrock', 'Rocha-mãe', 0x34343a, Infinity, Infinity, 0, 0, 0, 'solid', 6],
  [2, 'stone', 'Pedra', 0x8b8e92, 6, 7, 0, 0, 0, 'solid', 6],
  [3, 'dirt', 'Terra', 0x7a5536, 1.6, 2.5, 0, 0, 0, 'solid', 0],
  [4, 'grass', 'Grama', 0x527f32, 1.6, 2.5, 0.28, 2.8, 18, 'solid', 1],
  [5, 'sand', 'Areia', 0xdac58c, 1.1, 2, 0, 0, 0, 'solid', 0],
  [6, 'gravel', 'Cascalho', 0x8d8780, 1.8, 3, 0, 0, 0, 'solid', 6],
  [7, 'log', 'Tronco', 0x6a4a2c, 3, 1.4, 0.3, 16, 17, 'solid', 8],
  [8, 'leaves', 'Folhas', 0x4e8c34, 0.5, 0.4, 0.75, 3, 0, 'solid', 4],
  [9, 'planks', 'Tábuas', 0xa97b4a, 2.4, 1.5, 0.4, 11, 17, 'solid', 2],
  [10, 'thatch', 'Palha', 0xcaa653, 0.9, 0.7, 0.95, 5, 0, 'solid', 5],
  [11, 'cobble', 'Pedra de muro', 0x7d7e80, 5, 6, 0, 0, 0, 'solid', 7],
  [12, 'brick', 'Tijolo', 0x9d5039, 4, 5, 0, 0, 0, 'solid', 3],
  [13, 'tile', 'Telha', 0xae553a, 2.2, 3, 0, 0, 0, 'solid', 10],
  [14, 'plaster', 'Reboco', 0xe6dcc6, 1.8, 2.4, 0, 0, 0, 'solid', 0],
  [15, 'water', 'Água', 0x2f7fa8, 0, 0, 0, 0, 0, 'water', 0],
  [16, 'snow', 'Neve', 0xf1f4f8, 0.9, 1, 0, 0, 0, 'solid', 12],
  [17, 'char', 'Carvão', 0x2f2723, 0.7, 0.6, 0, 0, 0, 'solid', 13],
  [18, 'burnt', 'Terra queimada', 0x4a3a2c, 1.6, 2.5, 0, 0, 0, 'solid', 0],
  [19, 'iron', 'Ferro', 0x4c5158, 9, 9, 0, 0, 0, 'solid', 19],
  [20, 'glass', 'Vidro', 0x9fd3e6, 0.3, 0.4, 0, 0, 0, 'solid', 11],
  [21, 'clothRed', 'Pano vermelho', 0xb33a30, 0.3, 0.2, 0.9, 3, 0, 'solid', 0],
  [22, 'clothBlue', 'Pano azul', 0x34588f, 0.3, 0.2, 0.9, 3, 0, 'solid', 0],
  [23, 'clothCream', 'Lona', 0xd9ccaa, 0.3, 0.2, 0.9, 3, 0, 'solid', 0],
  [24, 'hay', 'Feno', 0xd9b94a, 0.5, 0.4, 1, 6, 0, 'solid', 5],
  [25, 'crop', 'Trigo', 0xd0b24c, 0.2, 0.1, 0.9, 1.6, 0, 'plant', 14],
  [26, 'tallgrass', 'Capim', 0x5e9338, 0.2, 0.1, 0.7, 1.2, 0, 'plant', 15],
  [27, 'flowers', 'Flores', 0x7fb04a, 0.2, 0.1, 0.6, 1.2, 0, 'plant', 16],
  [28, 'castle', 'Cantaria', 0x9b968b, 7, 7.5, 0, 0, 0, 'solid', 7],
  [29, 'mossy', 'Pedra com musgo', 0x6e7b5c, 5, 6, 0, 0, 0, 'solid', 7],
  [30, 'ice', 'Gelo', 0xbfe5f7, 1.4, 2, 0, 0, 0, 'solid', 11],
  [31, 'conjured', 'Pedra conjurada', 0x6c7fb0, 4.5, 5, 0, 0, 0, 'solid', 7],
  [32, 'path', 'Estrada', 0x9a7a50, 1.8, 3, 0, 0, 0, 'solid', 0],
  [33, 'slate', 'Ardósia', 0x4e5866, 3, 3.5, 0, 0, 0, 'solid', 10],
  [34, 'birch', 'Tronco de bétula', 0xd9d4c6, 2.6, 1.2, 0.3, 14, 17, 'solid', 8],
  [35, 'pine', 'Folhas de pinheiro', 0x2e6638, 0.5, 0.4, 0.8, 3, 0, 'solid', 4],
  [36, 'autumn', 'Folhas secas', 0xc4752c, 0.5, 0.4, 0.85, 3, 0, 'solid', 4],
  [37, 'darkstone', 'Rocha escura', 0x5d5f66, 6.5, 7.5, 0, 0, 0, 'solid', 6],
  [38, 'magma', 'Rocha derretida', 0xff6a1a, 2, 2, 0, 0, 0, 'solid', 17],
  [39, 'darkwood', 'Madeira escura', 0x5a3a24, 2.6, 1.6, 0.4, 12, 17, 'solid', 2],
  [40, 'gold', 'Ouro', 0xe2b33c, 6, 6, 0, 0, 0, 'solid', 0],
  [41, 'bush', 'Arbusto', 0x4a8432, 0.5, 0.4, 0.7, 3, 0, 'solid', 4],
  // Fortim e Bordada
  [42, 'rammed', 'Terra batida', 0x8c6c4a, 2.2, 3, 0, 0, 0, 'solid', 0],
  [43, 'ironOre', 'Minério de ferro', 0xc0784a, 6.5, 7, 0, 0, 0, 'solid', 18],
  [44, 'crystalOre', 'Veio de cristal', 0x6fdcff, 5, 6, 0, 0, 0, 'solid', 18],
  [45, 'gate', 'Portão', 0x6b4a2c, 3.2, 2.2, 0.25, 12, 17, 'solid', 20],
  [46, 'stakes', 'Estacas', 0x8a6a42, 0.9, 0.6, 0.5, 6, 0, 'plant', 15],
  [47, 'lamp', 'Lanterna', 0xffc35a, 1.2, 1.2, 0, 0, 0, 'solid', 21],
  [48, 'powder', 'Pólvora', 0x3b2c20, 1, 1, 1, 0.6, 0, 'solid', 19],
  [49, 'hull', 'Casco', 0x4a3322, 3, 2, 0.35, 12, 17, 'solid', 2],
  [50, 'deck', 'Convés', 0xb08a5c, 2.4, 1.5, 0.4, 11, 17, 'solid', 2],
  [51, 'sail', 'Vela', 0xe8dfc6, 0.3, 0.2, 0.9, 3, 0, 'solid', 0],
  [52, 'brass', 'Bronze', 0xb8893a, 8, 8, 0, 0, 0, 'solid', 19],
  [53, 'redPaint', 'Madeira pintada', 0x8e2f26, 2.6, 1.6, 0.4, 11, 17, 'solid', 2],
  [54, 'bluePaint', 'Madeira pintada de azul', 0x2c4f86, 2.6, 1.6, 0.4, 11, 17, 'solid', 2],
  [55, 'blackSail', 'Vela negra', 0x2a2a2e, 0.3, 0.2, 0.9, 3, 0, 'solid', 0],
  // Implosão: o prédio que vai abaixo
  [56, 'concrete', 'Concreto', 0xa8a49c, 6.5, 7, 0, 0, 0, 'solid', 0],
  [57, 'oldBrick', 'Tijolo velho', 0x8a4a36, 3.6, 4.5, 0, 0, 0, 'solid', 3],
  [58, 'rubble', 'Entulho', 0x8f877c, 1.4, 2, 0, 0, 0, 'solid', 6],
  // Bota-Abaixo: a cidade de hoje
  [59, 'paintBlue', 'Parede azul', 0x7fa8d4, 1.8, 2.4, 0, 0, 0, 'solid', 24],
  [60, 'paintYellow', 'Parede amarela', 0xe6c66a, 1.8, 2.4, 0, 0, 0, 'solid', 24],
  [61, 'paintGreen', 'Parede verde', 0x96c8a2, 1.8, 2.4, 0, 0, 0, 'solid', 24],
  [62, 'paintPink', 'Parede rosa', 0xe2a2a8, 1.8, 2.4, 0, 0, 0, 'solid', 24],
  [63, 'asphalt', 'Asfalto', 0x3e3f43, 3, 4, 0, 0, 0, 'solid', 23],
  [64, 'sidewalk', 'Calçada', 0xbdb7ab, 3, 4, 0, 0, 0, 'solid', 7],
  [65, 'mirror', 'Vidro espelhado', 0x4a7596, 0.5, 0.6, 0, 0, 0, 'solid', 22],
  [66, 'steel', 'Aço', 0x7d858e, 7, 8, 0, 0, 0, 'solid', 19],
  [67, 'brickRubble', 'Entulho de tijolo', 0x98705c, 1.4, 2, 0, 0, 0, 'solid', 6],
  [68, 'paintWhite', 'Parede branca', 0xeeeae2, 1.8, 2.4, 0, 0, 0, 'solid', 24],
  // Ruína Arcana: a gaiola das Artes das Trevas
  [69, 'bone', 'Osso conjurado', 0xd8cfb8, 4, 4.5, 0, 0, 0, 'solid', 0]
];

export const MATERIALS = RAW.map(([id, key, n, color, hard, cut, flam, burn, into, kind, pattern]) => ({
  id,
  key,
  n,
  color,
  hard,
  cut,
  flam,
  burn,
  into,
  kind,
  pattern,
  weak: ['dirt', 'grass', 'sand', 'gravel', 'leaves', 'thatch', 'snow', 'char', 'burnt', 'hay', 'pine', 'autumn', 'path', 'bush'].includes(key)
}));
/** M.stone → 2 … (atalhos pelos nomes) */
export const M = Object.fromEntries(MATERIALS.map(m => [m.key, m.id]));
export const MAT_COUNT = MATERIALS.length;

/* tabelas planas (rápidas nos laços do mundo e no worker da malha) */
export const SOLID = new Uint8Array(256); // ocupa espaço e colide
export const OPAQUE = new Uint8Array(256); // esconde a face do vizinho
export const PLANT = new Uint8Array(256);
export const FLAM = new Float32Array(256);
export const HARD = new Float32Array(256);
export const CUT = new Float32Array(256);
export const WEAK = new Uint8Array(256);
/** Folhas de árvore: não seguram peso; ficam no lugar enquanto houver tronco perto (LOGS). */
export const LEAF = new Uint8Array(256);
export const LOGS = new Uint8Array(256);
for (const m of MATERIALS) {
  LEAF[m.id] = ['leaves', 'pine', 'autumn'].includes(m.key) ? 1 : 0;
  LOGS[m.id] = ['log', 'birch'].includes(m.key) ? 1 : 0;
  SOLID[m.id] = m.kind === 'solid' ? 1 : 0;
  OPAQUE[m.id] = m.kind === 'solid' && m.key !== 'glass' && m.key !== 'ice' ? 1 : 0;
  PLANT[m.id] = m.kind === 'plant' ? 1 : 0;
  FLAM[m.id] = m.flam;
  HARD[m.id] = m.hard;
  CUT[m.id] = m.cut;
  WEAK[m.id] = m.weak ? 1 : 0;
}
/** Paleta em bytes (r, g, b) para a malha. */
export const PALETTE = new Uint8Array(256 * 3);
for (const m of MATERIALS) {
  PALETTE[m.id * 3] = (m.color >> 16) & 255;
  PALETTE[m.id * 3 + 1] = (m.color >> 8) & 255;
  PALETTE[m.id * 3 + 2] = m.color & 255;
}
export const PATTERN = new Uint8Array(256);
for (const m of MATERIALS) PATTERN[m.id] = m.pattern;

export const WATER = M.water;
/** Água correndo: os ids 241 a 247 são a mesma água com nível 1 a 7 (a fonte, parada, é M.water). */
export const FLOW0 = 240;
export const isWater = m => m === 15 || (m > FLOW0 && m < FLOW0 + 8);
export const waterLevel = m => (m === 15 ? 8 : m > FLOW0 && m < FLOW0 + 8 ? m - FLOW0 : 0);
for (let l = 1; l < 8; l++) {
  PALETTE[(FLOW0 + l) * 3] = 0x2f;
  PALETTE[(FLOW0 + l) * 3 + 1] = 0x7f;
  PALETTE[(FLOW0 + l) * 3 + 2] = 0xa8;
}
export const AIR = 0;
export const BEDROCK = M.bedrock;

