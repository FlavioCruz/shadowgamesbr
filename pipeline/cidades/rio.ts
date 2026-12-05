/**
 * O Rio de Janeiro: a zona piloto é a Grande Tijuca de baixo (Vila Isabel, Grajaú e Andaraí, até ao
 * Maracanã), com a serra do Grajaú e do Andaraí (Mata Atlântica) e os morros. Depois, as outras zonas.
 */
import { CELL } from '../../src/cidade/data/atlas.ts';
import type { CityDef } from '../cidade/city.ts';

export const CITY: CityDef = {
  id: 'rio',
  game: 'cidade-maravilhosa',
  name: 'Rio de Janeiro',
  origin: { lon: -43.2508, lat: -22.9167 }, // a Praça Barão de Drummond (Vila Isabel)
  scales: [{ id: 'piloto', name: 'Vila Isabel, Grajaú e Andaraí', bbox: [-43.287, -22.945, -43.226, -22.905], mapRes: 2 }],
  // as ruas antigas de Vila Isabel e do Andaraí (casario de 1900-1940)
  cores: [
    { lon: -43.2508, lat: -22.9167, r: 700 },
    { lon: -43.2535, lat: -22.9255, r: 500 }
  ],
  landmarks: [
    { re: /m[áa]rio filho|maracan[ãa]$/i, cell: CELL.betao, minH: 32 },
    { re: /gilberto cardoso|maracan[ãa]zinho/i, cell: CELL.betao, minH: 28 },
    { re: /j[úu]lio delamare/i, cell: CELL.betao, minH: 14 },
    { re: /igreja|par[óo]quia|capela|santu[áa]rio|bas[íi]lica/i, cell: CELL.reboco, minH: 14 }
  ],
  // as cores do Rio: brancos, cremes, amarelo-claro, rosa-salmão, azul e verde desbotados
  palette: [0xf2ede2, 0xe9dcc0, 0xf0d9a8, 0xe8c6b0, 0xc9dbe3, 0xd8e4cf, 0xf3e6c4, 0xe6b8a2, 0xffffff, 0xd9d2c5, 0xf2c48a, 0xb8d8c8],
  // favelas de tijolo e laje; prédios de apartamentos de betão (alguns com pano de vidro); casas de reboco
  facade: (r, _hw, h, ctx) =>
    ctx.informal ? CELL.tijolo : h > 13 ? (r < 0.82 ? CELL.moderno : CELL.vidro) : ctx.kind === 'house' || ctx.kind === 'detached' || ctx.kind === 'terrace' ? CELL.reboco : r < 0.55 ? CELL.reboco : r < 0.62 ? CELL.azulejo : CELL.moderno,
  trims: 'paint',
  bareGround: 'grass',
  tileRoofs: 0.4,
  fill: { width: [7, 11], depth: [12, 18], levels: [2, 4] },
  trees: { palms: 0.22, parkPalms: 0.15, forestNeedles: 0, hillForest: 0.22 },
  informalFloors: [1, 4],
  informalAuto: { maxArea: 110, minNeighbours: 10, minSlope: 0.1 },
  arches: [],
  places: [
    ['drummond', 'Praça Barão de Drummond', -43.2508, -22.9167],
    ['boulevard', 'Boulevard 28 de Setembro', -43.2445, -22.9147],
    ['maracana', 'Estádio do Maracanã', -43.2302, -22.9135],
    ['grajau', 'Praça Edmundo Rêgo (Grajaú)', -43.2615, -22.9205],
    ['andarai', 'Andaraí', -43.2535, -22.9285]
  ]
};
