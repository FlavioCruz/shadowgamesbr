/**
 * O Rio de Janeiro: a zona piloto é a Grande Tijuca de baixo (Vila Isabel, Grajaú e Andaraí, até ao
 * Maracanã), com a serra do Grajaú e do Andaraí (Mata Atlântica) e os morros. Depois, as outras zonas.
 */
import { CELL } from '../../src/cidade/data/atlas.ts';
import { project } from '../../src/cidade/data/geo.ts';

/** O Centro de negócios (Av. Rio Branco, Presidente Vargas, Praça Mauá): torres de escritórios de vidro e betão. */
let centro: [number, number] | null = null;
const inCentro = (x: number, z: number): boolean => {
  centro ??= project(-43.181, -22.904);
  return Math.hypot(x - centro[0], z - centro[1]) < 1500;
};
import type { CityDef } from '../cidade/city.ts';

export const CITY: CityDef = {
  id: 'rio',
  game: 'cidade-maravilhosa',
  name: 'Rio de Janeiro',
  origin: { lon: -43.2508, lat: -22.9167 }, // a Praça Barão de Drummond (Vila Isabel)
  scales: [
    { id: 'piloto', name: 'Vila Isabel, Grajaú e Andaraí', bbox: [-43.287, -22.945, -43.226, -22.905], mapRes: 2 },
    // a zona norte até ao Méier, com o Jacarezinho, Engenho Novo, Sampaio, Rocha e Riachuelo
    { id: 'zona-norte', name: 'Zona Norte: de Vila Isabel ao Méier e ao Jacarezinho', bbox: [-43.3, -22.945, -43.226, -22.872], mapRes: 2 },
    // mais São Cristóvão, o Centro, a Lapa, Santa Teresa, a Zona Portuária e o Rio Comprido
    { id: 'centro', name: 'Zona Norte e Centro', bbox: [-43.3, -22.945, -43.165, -22.872], mapRes: 2 },
    // a seguir: a Grande Tijuca inteira, São Cristóvão, o Centro e a Zona Sul (até Ipanema e à Urca)
    { id: 'grande', name: 'Grande Tijuca, Centro e Zona Sul', bbox: [-43.3, -22.99, -43.15, -22.88], mapRes: 4 }
  ],
  // as ruas antigas de Vila Isabel e do Andaraí (casario de 1900-1940)
  cores: [
    { lon: -43.2508, lat: -22.9167, r: 700 },
    { lon: -43.2535, lat: -22.9255, r: 500 },
    // o Centro antigo (Praça XV, Saara, Lapa) e Santa Teresa: sobrados, igrejas e casario do século XIX
    { lon: -43.18, lat: -22.903, r: 1000 },
    { lon: -43.188, lat: -22.919, r: 600 }
  ],
  landmarks: [
    { re: /m[áa]rio filho|maracan[ãa]$/i, cell: CELL.betao, minH: 32 },
    { re: /gilberto cardoso|maracan[ãa]zinho/i, cell: CELL.betao, minH: 28 },
    { re: /j[úu]lio delamare/i, cell: CELL.betao, minH: 14 },
    // a Catedral Metropolitana: um cone de betão de 75 m
    { re: /catedral metropolitana/i, cell: CELL.betao, maxH: 8, spire: 67, spireCell: CELL.betao },
    { re: /igreja|par[óo]quia|capela|santu[áa]rio|bas[íi]lica|candel[áa]ria|mosteiro|convento/i, cell: CELL.reboco, minH: 14 },
    // o casario e os palácios do Centro antigo
    { re: /theatro municipal|pal[áa]cio|pa[çc]o imperial|biblioteca nacional|museu nacional de belas/i, cell: CELL.granito, minH: 18 }
  ],
  // as cores das casas do Rio: branco, creme, amarelo, ocre, salmão, terracota, azul, verde, lilás
  palette: [0xf0ebe0, 0xe8d3a0, 0xe9c46a, 0xe0a98f, 0x9fc3d6, 0xa8c9a0, 0xd98c6a, 0xf0e0c0, 0xc6b9a6, 0xe8b04f, 0x8db6a4, 0xd6c2e0, 0xf2d0b0, 0xb7cfe0],
  // favelas de tijolo e laje; prédios de apartamentos de pastilha com varandas (alguns de betão ou com pano
  // de vidro); casas de reboco
  facade: (r, _hw, h, ctx) =>
    ctx.informal
      ? CELL.tijolo
      : h > 13 && inCentro(ctx.x, ctx.z)
        ? r < 0.45 ? CELL.vidro : r < 0.85 ? CELL.moderno : CELL.granito
      : h > 13
        ? r < 0.72 ? CELL.pastilha : r < 0.9 ? CELL.moderno : CELL.vidro
        : ctx.kind === 'house' || ctx.kind === 'detached' || ctx.kind === 'terrace'
          ? CELL.reboco
          : r < 0.55 ? CELL.reboco : r < 0.62 ? CELL.azulejo : CELL.pastilha,
  trims: 'paint',
  bareGround: 'grass',
  tileRoofs: 0.4,
  fill: { width: [7, 11], depth: [12, 18], levels: [2, 4] },
  // o OSM recortado do extrato do Sudeste (Geofabrik); o OSM do Rio tem poucos prédios: os que faltam vêm do
  // Overture (contornos da Microsoft e do Google)
  pbf: 'south-america/brazil/sudeste',
  overture: true,
  // sem altura nas tags: casas de 1-3 andares nas plantas pequenas, prédios de 6 a 12 nas grandes
  guessFloors: (area, r) =>
    area < 50
      ? 1 + (r < 0.5 ? 1 : 0)
      : area < 140
        ? 2 + (r < 0.3 ? 1 : 0)
        : area < 350
          ? r < 0.7 ? 2 + Math.floor((r / 0.7) * 3) : 6 + Math.floor(((r - 0.7) / 0.3) * 7)
          : r < 0.6 ? 7 + Math.floor((r / 0.6) * 6) : 3 + Math.floor(((r - 0.6) / 0.4) * 3),
  trees: { palms: 0.22, parkPalms: 0.15, forestNeedles: 0, hillForest: 0.22, street: 0.7, avenue: 0.9 },
  informalFloors: [1, 4],
  informalAuto: { maxArea: 110, minNeighbours: 10, minSlope: 0.1, flatNeighbours: 17 },
  // favelas planas que o OSM só marca pelo nome do bairro
  informalZones: [{ name: 'Jacarezinho', lon: -43.2575, lat: -22.8878, r: 430 }],
  fibroRoofs: 0.45,
  arches: [],
  places: [
    ['drummond', 'Praça Barão de Drummond', -43.2508, -22.9167],
    ['boulevard', 'Boulevard 28 de Setembro', -43.2445, -22.9147],
    ['maracana', 'Estádio do Maracanã', -43.2302, -22.9135],
    ['grajau', 'Praça Edmundo Rêgo (Grajaú)', -43.2615, -22.9205],
    ['andarai', 'Andaraí', -43.2535, -22.9285],
    ['meier', 'Méier', -43.2797, -22.9022],
    ['jacarezinho', 'Jacarezinho', -43.2575, -22.8878],
    ['engenho-novo', 'Engenho Novo', -43.2667, -22.9045],
    ['praca-xv', 'Praça XV', -43.1737, -22.9033],
    ['lapa', 'Arcos da Lapa', -43.1802, -22.9129],
    ['central', 'Central do Brasil', -43.1915, -22.9035],
    ['maua', 'Praça Mauá', -43.1806, -22.8966],
    ['santa-teresa', 'Santa Teresa', -43.1885, -22.9205],
    ['quinta', 'Quinta da Boa Vista', -43.2242, -22.9058]
  ]
};
