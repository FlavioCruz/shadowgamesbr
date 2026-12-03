/**
 * Recursos, materiais de construção, as peças que dá para construir (com o formato em voxels) e quanto
 * cada bloco arrancado rende. Uma unidade de recurso = um bloco de 1 m (8 voxels de 0,5 m).
 *
 * Apoio (SPAN): quantos voxels de 0,5 m um material aguenta para o lado a partir de algo que o segure
 * por baixo. Madeira vai longe (4 m), pedra pouco (2,5 m, pesada), ferro muito (7 m), terra batida
 * quase nada. Passou disso, o pedaço desaba (world/support.js).
 */
import { M } from '../../../shared/voxel/materials.js';
import { localize } from '../i18n.js';

export const RESOURCES = localize(
  [
    { id: 'madeira', n: 'Madeira', icon: '🪵', color: '#c8955a' },
    { id: 'pedra', n: 'Pedra', icon: '🪨', color: '#a9adb3' },
    { id: 'ferro', n: 'Ferro', icon: '⛓️', color: '#d28a5e' },
    { id: 'terra', n: 'Terra', icon: '🟫', color: '#9a7350' },
    { id: 'cristal', n: 'Cristal', icon: '💎', color: '#7fe6ff' }
  ],
  ['n']
);
export const RESOURCE_IDS = RESOURCES.map(r => r.id);
export const emptyStock = () => Object.fromEntries(RESOURCE_IDS.map(id => [id, 0]));

/** Materiais para as peças comuns (parede, bloco…). */
export const BUILD_MATS = localize(
  [
    { id: 'terra', n: 'Terra batida', m: M.rammed, cost: { terra: 1 } },
    { id: 'madeira', n: 'Madeira', m: M.planks, cost: { madeira: 1 } },
    { id: 'pedra', n: 'Pedra', m: M.cobble, cost: { pedra: 1 } },
    { id: 'ferro', n: 'Ferro', m: M.iron, cost: { ferro: 1, pedra: 1 }, night: 4 }
  ],
  ['n']
);

export const SPAN = new Uint8Array(256);
SPAN[M.rammed] = 2;
SPAN[M.planks] = 8;
SPAN[M.cobble] = 5;
SPAN[M.iron] = 14;
SPAN[M.gate] = 8;
SPAN[M.lamp] = 6;
SPAN[M.powder] = 2;
/** O que conta como construído (o resto é o terreno, que segura). */
export const BUILT = m => SPAN[m] > 0;

/** Quanto cada voxel arrancado pela ferramenta rende: [recurso, quantidade]. */
export const YIELD = {};
const give = (keys, res, amount) => keys.forEach(k => (YIELD[M[k]] = [res, amount]));
give(['log', 'birch', 'darkwood'], 'madeira', 0.25);
give(['planks', 'gate'], 'madeira', 0.1);
give(['leaves', 'pine', 'autumn', 'bush'], 'madeira', 0.015);
give(['stone', 'cobble', 'mossy', 'darkstone', 'castle', 'brick'], 'pedra', 0.125);
give(['gravel'], 'pedra', 0.06);
give(['dirt', 'grass', 'sand', 'rammed', 'burnt', 'path', 'snow'], 'terra', 0.125);
give(['ironOre'], 'ferro', 0.3);
give(['iron', 'lamp', 'powder'], 'ferro', 0.1);
give(['crystalOre'], 'cristal', 0.2);

/* ---------------- peças ---------------- */
/** Um bloco de 1 m = 2×2×2 voxels a partir do canto (x, y, z) em metros da peça. */
function cells(list) {
  const out = [];
  for (const [x, y, z] of list) for (let dy = 0; dy < 2; dy++) for (let dz = 0; dz < 2; dz++) for (let dx = 0; dx < 2; dx++) out.push([x * 2 + dx, y * 2 + dy, z * 2 + dz]);
  return out;
}
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/**
 * Cada peça: as posições em voxels, viradas para +z (a parede corre ao longo de x), com a base em y = 0
 * e o centro em x = 0. `mat`: material fixo (portão, estacas…); sem ele, usa o material escolhido.
 * `cost`: o custo fixo da peça (sem ele, 1 unidade do material por bloco de 1 m). `night`: a noite da
 * campanha em que a peça é liberada.
 */
export const PIECES = localize(
  [
    { id: 'bloco', n: 'Bloco', d: 'Um bloco de 1 metro.', vox: cells([[0, 0, 0]]), key: '1×1' },
    { id: 'parede', n: 'Parede', d: '3 m de largura por 3 m de altura.', vox: cells(range(-1, 1).flatMap(x => range(0, 2).map(y => [x, y, 0]))), key: '3×3' },
    { id: 'muro', n: 'Muro baixo', d: '3 m de largura por 1,5 m: dá para atirar por cima.', vox: cells(range(-1, 1).map(x => [x, 0, 0])).concat(range(-2, 3).flatMap(x => [0, 1].map(z => [x, 2, z]))), key: '3×1,5' },
    { id: 'pilar', n: 'Pilar', d: 'Uma coluna de 4 m. Segura lajes e pontes.', vox: cells(range(0, 3).map(y => [0, y, 0])), key: '1×4' },
    {
      id: 'laje',
      n: 'Laje',
      d: 'Piso de 3 × 3 m e meio metro de espessura: passarelas, telhados e pontes.',
      vox: range(-2, 3).flatMap(x => range(-2, 3).map(z => [x, 0, z])),
      key: '3×3',
      perBlock: 0.5
    },
    {
      id: 'escada',
      n: 'Escada',
      d: 'Sobe 3 m em 3 m, com 1 m de largura.',
      vox: range(0, 5).flatMap(i => range(0, i).flatMap(y => [0, 1].map(x => [x, y, i]))),
      key: '1×3'
    },
    {
      id: 'ameia',
      n: 'Ameia',
      d: 'O topo dentado da muralha: protege quem está em cima.',
      vox: range(-2, 3).flatMap(x => [0, 1].flatMap(z => range(0, x === 0 || x === 1 ? 0 : 2).map(y => [x, y, z]))),
      key: '3×1,5',
      night: 3
    },
    {
      id: 'portao',
      n: 'Portão',
      d: 'Os seus passam, os Ocos têm que arrombar.',
      vox: cells(range(-1, 0).flatMap(x => range(0, 2).map(y => [x, y, 0]))).map(([x, y, z]) => [x + 1, y, z]),
      mat: M.gate,
      cost: { madeira: 6, ferro: 2 },
      key: '2×3',
      night: 2
    },
    {
      id: 'estacas',
      n: 'Estacas',
      d: 'Machucam e seguram os Ocos que passam por cima. Gastam com o uso.',
      vox: range(-2, 3).flatMap(x => [0, 1].map(z => [x, 0, z])),
      mat: M.stakes,
      cost: { madeira: 3 },
      key: '3×1'
    },
    { id: 'lanterna', n: 'Lanterna', d: 'Um poste com luz: ilumina a noite.', vox: [0, 1, 2].map(y => [0, y, 0]).concat([[0, 3, 0]]), mat: M.lamp, post: M.planks, cost: { madeira: 1, ferro: 1 }, key: '0,5×2', night: 3 },
    { id: 'barril', n: 'Barril de pólvora', d: 'Explode com fogo, um tiro ou uma bomba. Cuidado com as próprias paredes.', vox: cells([[0, 0, 0]]), mat: M.powder, cost: { ferro: 2 }, key: '1×1', night: 4 },
    { id: 'balista', n: 'Balista', d: 'Atira sozinha nos Ocos que chegam a 30 m. Ponha num lugar alto.', vox: [], turret: true, cost: { madeira: 10, ferro: 5 }, key: '1×1', night: 2 }
  ],
  ['n', 'd']
);
export const pieceById = id => PIECES.find(p => p.id === id);

/** As posições da peça viradas `rot` vezes 90° (sentido horário visto de cima). */
export function rotate(vox, rot) {
  return vox.map(([x, y, z]) => {
    let a = x,
      b = z;
    for (let i = 0; i < (rot & 3); i++) [a, b] = [-b + 1, a];
    return [a, y, b];
  });
}

/** O custo da peça com o material escolhido (null se o material não serve). */
export function pieceCost(piece, mat, voxels = piece.vox.length) {
  if (piece.cost) return { ...piece.cost };
  const blocks = Math.max(1, Math.ceil((voxels / 8) * (piece.perBlock ?? 1)));
  const out = {};
  for (const [res, n] of Object.entries(mat.cost)) out[res] = n * blocks;
  return out;
}
export const canPay = (stock, cost) => Object.entries(cost).every(([r, n]) => (stock[r] || 0) >= n);
export function pay(stock, cost) {
  for (const [r, n] of Object.entries(cost)) stock[r] = Math.max(0, (stock[r] || 0) - n);
}
