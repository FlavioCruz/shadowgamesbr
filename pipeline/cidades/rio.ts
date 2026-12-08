/**
 * O Rio de Janeiro: a zona piloto é a Grande Tijuca de baixo (Vila Isabel, Grajaú e Andaraí, até ao
 * Maracanã), com a serra do Grajaú e do Andaraí (Mata Atlântica) e os morros. Depois, as outras zonas.
 */
import { CELL } from '../../src/cidade/data/atlas.ts';
import { project } from '../../src/cidade/data/geo.ts';

/** Onde há prédios altos (a Grande Tijuca, o Méier, o Centro): 1 no meio, 0 fora; nos subúrbios o casario é baixo. */
let tallAt: [number, number, number][] | null = null;
const tallness = (x: number, z: number): number => {
  tallAt ??= [
    [-43.238, -22.922, 2300], // Tijuca, Vila Isabel, Maracanã
    [-43.262, -22.921, 1600], // Grajaú e Andaraí
    [-43.279, -22.902, 1300], // Méier e Cachambi
    [-43.181, -22.905, 1900], // o Centro
    [-43.2, -22.915, 900], // Estácio, Cidade Nova e Rio Comprido
    // a Zona Sul: o Flamengo, Laranjeiras e Botafogo; Copacabana; Ipanema e o Leblon; a Lagoa e a Gávea
    [-43.177, -22.934, 1300],
    [-43.186, -22.95, 1100],
    [-43.178, -22.966, 1300],
    [-43.19, -22.978, 1200],
    [-43.205, -22.984, 1300],
    [-43.222, -22.984, 1200],
    [-43.207, -22.966, 900],
    [-43.228, -22.975, 700],
    // a Barra da Tijuca (as torres na borda do mapa)
    [-43.345, -23.0, 1600],
    // Niterói: Icaraí e o Centro
    [-43.105, -22.905, 1300],
    [-43.122, -22.895, 1000],
    [-43.094, -22.912, 700]
  ].map(([lon, lat, r]) => [...project(lon, lat), r] as [number, number, number]);
  let t = 0;
  for (const [cx, cz, r] of tallAt) t = Math.max(t, 1 - Math.hypot(x - cx, z - cz) / r);
  return Math.max(0, Math.min(1, t * 1.6));
};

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
    // a Zona Norte inteira (da Tijuca e do Centro a Madureira, Deodoro, Pavuna, Penha e Ilha do Governador)
    { id: 'norte', name: 'Zona Norte e Centro', bbox: [-43.42, -22.955, -43.15, -22.775], mapRes: 3 },
    // mais a Zona Sul (do Flamengo e da Urca ao Leblon, à Rocinha e a São Conrado, com a Lagoa e o Corcovado)
    { id: 'sul', name: 'Zona Norte, Centro e Zona Sul', bbox: [-43.42, -23.005, -43.15, -22.775], mapRes: 3 },
    // mais Niterói inteira (do Centro e de Icaraí à Região Oceânica), do outro lado da baía, e o oeste de São Gonçalo;
    // desde 06/12 até -22,735 ao norte, para entrar a Ilha de Paquetá (as barcas da Praça XV vão até lá)
    { id: 'niteroi', name: 'Rio e Niterói', bbox: [-43.42, -23.005, -42.96, -22.735], mapRes: 3 },
    // o município inteiro (a Zona Oeste até Santa Cruz e Guaratiba), Niterói e São Gonçalo inteiros (06/12)
    { id: 'metropole', name: 'Rio, Niterói e São Gonçalo', bbox: [-43.8, -23.09, -42.89, -22.735], mapRes: 4 },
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
    // o Maracanã: o anel do telhado sobre a bancada, aberto por cima do relvado
    { re: /m[áa]rio filho|maracan[ãa]$/i, cell: CELL.betao, minH: 32, bowl: 78 },
    // os estádios dos clubes
    { re: /s[ãa]o janu[áa]rio|engenh[ãa]o|nilton santos|est[áa]dio (ol[íi]mpico )?jo[ãa]o havelange/i, cell: CELL.betao, minH: 24, bowl: 45 },
    // os shoppings: paredes cegas de betão (as lojas são por dentro)
    { re: /shopping|norte shopping|nova am[ée]rica/i, cell: CELL.betao, minH: 14 },
    { re: /gilberto cardoso|maracan[ãa]zinho/i, cell: CELL.betao, minH: 28 },
    { re: /j[úu]lio delamare/i, cell: CELL.betao, minH: 14 },
    // a Catedral Metropolitana (no OSM, "Catedral de São Sebastião"): o tronco de cone de betão de 75 m, com o topo de
    // 16,5 m de raio sobre a base de 54 m (as medidas das partes do OSM)
    { re: /catedral metropolitana|catedral de s[ãa]o sebasti[ãa]o/i, cell: CELL.betao, minH: 74, taper: 0.31 },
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
      // (os de habitação do OSM nunca de escritório, nem no Centro; os outros altos fora do Centro com menos: o par de
      // Santa Teresa, "o prédio de escritórios no lugar do de apartamentos")
      : h > 13 && /^(apartments|residential|dormitory)$/.test(ctx.kind)
        ? r < 0.8 ? CELL.pastilha : CELL.reboco
      : h > 13 && inCentro(ctx.x, ctx.z)
        ? r < 0.45 ? CELL.vidro : r < 0.85 ? CELL.moderno : CELL.granito
      : h > 13
        ? r < 0.82 ? CELL.pastilha : r < 0.94 ? CELL.moderno : CELL.vidro
        : ctx.kind === 'house' || ctx.kind === 'detached' || ctx.kind === 'terrace'
          ? CELL.reboco
          : // azulejo português só em algum sobrado antigo do Centro (no resto do Rio é raro; era 7,5% dos prédios)
            inCentro(ctx.x, ctx.z) && r < 0.02
            ? CELL.azulejo
            : r < 0.6
              ? CELL.reboco
              : CELL.pastilha,
  trims: 'paint',
  bareGround: 'grass',
  // (os pares aéreos dos subúrbios: 0 a 3% de telha nos ortofotos, 9 a 13% no jogo com 0,4)
  tileRoofs: 0.15,
  fill: { width: [7, 11], depth: [12, 18], levels: [2, 4] },
  // o OSM recortado do extrato do Sudeste (Geofabrik); o OSM do Rio tem poucos prédios: os que faltam vêm do
  // Overture (contornos da Microsoft e do Google)
  pbf: 'south-america/brazil/sudeste',
  // o terreno do Lidar 2019 da Prefeitura (5 m, o município do Rio), baixado com pipeline/baixar_mdt_rio.py; fora do
  // município (Niterói, São Gonçalo), o Copernicus
  lidar: { kind: 'lerc', dir: 'lidar/z15', zoom: 15 },
  // os cais e os canais do Rio: betão e pedra clara
  quayColor: 0xc4bfb4,
  lidarCredit: 'Modelo Digital de Terreno do Lidar 2019 © Instituto Pereira Passos (Prefeitura do Rio), Data.Rio, CC BY 4.0, reamostrado',
  overture: true,
  // sem altura nas tags: casas de 1-3 andares nas plantas pequenas, prédios de 6 a 12 nas grandes
  // (só na Grande Tijuca, no Méier e no Centro; nos subúrbios, as plantas grandes são galpões e lojas baixas)
  guessFloors: (area, r, x, z) => {
    const t = tallness(x, z);
    if (area < 50) return 1 + (r < 0.5 ? 1 : 0);
    if (area < 140) return 2 + (r < 0.3 ? 1 : 0);
    if (area < 350) return r < 1 - 0.3 * t - 0.04 ? 2 + Math.floor(r * 3) : 6 + Math.floor((r * 37) % 7);
    return r < 0.6 * t + 0.06 ? 7 + Math.floor((r * 53) % 6) : 2 + Math.floor((r * 29) % 3);
  },
  trees: { palms: 0.22, parkPalms: 0.15, forestNeedles: 0, hillForest: 0.22, street: 0.9, avenue: 0.95, avenuePalms: 0.3, streetScale: 1.9, tightScale: 1.8, palmCoast: [500, 2500, 0.12] },
  // a fiação aérea em postes de concreto: a cara das ruas do Rio
  streetWires: 0.85,
  streetWiresPrimary: 0.6,
  acUnits: 0.75,
  // a pichação nos muros
  graffiti: 0.45,
  fenceRailing: 0.6,
  // as casas do Rio: muro alto ou muro com grade; sebe quase nenhuma
  fronts: { hedge: 0.05, railing: 0.4 },
  // os subúrbios do Rio: as vias principais são de comércio (Madureira, Penha, Méier, Campo Grande)
  shopStreets: 0.8,
  vendorsMain: 0.15,
  // os prédios de apartamentos do Rio dos anos 50 a 80 sobre pilotis (Copacabana, Tijuca, Niterói, Barra)
  pilotis: 0.35,
  // os guarda-sóis de Copacabana, Ipanema, Leblon, Barra (um a cada ~130 m² de areia, em manchas)
  beachUmbrellas: 0.12,
  // os camelôs nas ruas de pedestres (o Saara, o Centro, Madureira)
  vendors: 0.6,
  informalFloors: [1, 4],
  informalAuto: { maxArea: 110, minNeighbours: 10, minSlope: 0.1, flatNeighbours: 17 },
  // condomínios com regra própria: o Tijolinho (Vila Isabel/Andaraí, da Rua Mendes Tavares 121 até em frente ao
  // Boulevard Rio Shopping, com a ASBAC numa ponta e as ruas Via Láctea, Vega e Sideral): blocos de apartamentos
  // revestidos de tijolinho à volta da Praça Professor Darcy Pereira
  zones: [{ area: /^tijolinho$/i, cell: CELL.tijolinho, floors: 12, minArea: 200, maxArea: 1200 }],
  // favelas planas que o OSM só marca pelo nome do bairro
  informalZones: [{ name: 'Jacarezinho', lon: -43.2575, lat: -22.8878, r: 430 }],
  fibroRoofs: 0.45,
  arches: [],
  // a base de edificações do IPP (pipeline/baixar_ipp_edificacoes.py): a altura e as favelas no município
  ipp: 'ipp-edificacoes.geojsonseq',
  // os limites oficiais das favelas (pipeline/baixar_favelas_rio.py): dentro deles, estilo de favela
  favelaLimits: 'favelas.json',
  // os Arcos da Lapa (Aqueduto da Carioca): 270 m, duas ordens de arcos, 17,6 m de altura
  aqueducts: [{ re: /Arcos da Lapa|Aqueduto da Carioca/, height: 17.6 }],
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
    ['quinta', 'Quinta da Boa Vista', -43.2242, -22.9058],
    ['saens-pena', 'Praça Saens Peña (Tijuca)', -43.2326, -22.9244],
    ['feira', 'Feira de São Cristóvão', -43.2215, -22.8975],
    ['sao-januario', 'Estádio de São Januário', -43.2285, -22.891],
    ['engenhao', 'Estádio Nilton Santos (Engenhão)', -43.2922, -22.8932],
    ['madureira', 'Madureira', -43.3389, -22.8723],
    ['penha', 'Igreja da Penha', -43.284, -22.8418],
    ['fundao', 'Ilha do Fundão (UFRJ)', -43.231, -22.859],
    ['galeao', 'Aeroporto do Galeão', -43.2436, -22.81],
    ['ilha', 'Ilha do Governador (Cocotá)', -43.183, -22.803],
    ['pavuna', 'Pavuna', -43.361, -22.809],
    // a Zona Sul
    ['copacabana', 'Copacabana (Copacabana Palace)', -43.1779, -22.9679],
    ['arpoador', 'Arpoador', -43.1915, -22.9885],
    ['ipanema', 'Ipanema (Praça Nossa Senhora da Paz)', -43.2069, -22.9845],
    ['leblon', 'Leblon', -43.2236, -22.9846],
    ['lagoa', 'Lagoa (Corte do Cantagalo)', -43.1985, -22.9745],
    ['jardim-botanico', 'Jardim Botânico', -43.2236, -22.9668],
    ['gavea', 'Gávea (PUC)', -43.2346, -22.9785],
    ['rocinha', 'Rocinha', -43.2481, -22.9881],
    ['vidigal', 'Vidigal', -43.2345, -22.9925],
    ['sao-conrado', 'São Conrado', -43.2675, -22.9995],
    ['botafogo', 'Praia de Botafogo', -43.1798, -22.9465],
    ['urca', 'Urca (Praia Vermelha)', -43.1652, -22.9551],
    ['flamengo', 'Aterro do Flamengo', -43.1735, -22.9305],
    ['laranjeiras', 'Laranjeiras (Palácio Guanabara)', -43.1876, -22.9327],
    ['cristo', 'Cristo Redentor (Corcovado)', -43.2103, -22.9522],
    // Niterói e São Gonçalo
    ['niteroi', 'Niterói (Praça Araribóia)', -43.1243, -22.8935],
    ['icarai', 'Praia de Icaraí', -43.1065, -22.9055],
    ['mac', 'MAC Niterói (Boa Viagem)', -43.1262, -22.9068],
    ['charitas', 'Charitas', -43.1030, -22.9320],
    ['piratininga', 'Piratininga', -43.0810, -22.9520],
    ['itaipu', 'Praia de Itaipu', -43.0455, -22.9720],
    ['sao-goncalo', 'São Gonçalo (Centro)', -43.0540, -22.8270],
    ['alcantara', 'Alcântara (São Gonçalo)', -42.9990, -22.8210],
    // a Ilha de Paquetá, no terminal das barcas
    ['paqueta', 'Ilha de Paquetá', -43.1075, -22.7615],
    // a Zona Oeste
    ['barra', 'Barra da Tijuca (Jardim Oceânico)', -43.3115, -23.0085],
    ['recreio', 'Recreio dos Bandeirantes', -43.4665, -23.0170],
    ['grumari', 'Praia de Grumari', -43.5245, -23.0480],
    ['jacarepagua', 'Freguesia (Jacarepaguá)', -43.3425, -22.9395],
    ['realengo', 'Realengo', -43.4330, -22.8775],
    ['bangu', 'Bangu', -43.4655, -22.8755],
    ['campo-grande', 'Campo Grande', -43.5605, -22.9025],
    ['guaratiba', 'Barra de Guaratiba', -43.5660, -23.0675],
    ['santa-cruz', 'Santa Cruz', -43.6865, -22.9195]
  ],
  // a Ponte Rio–Niterói: começar no tabuleiro, por cima da baía
  deckPlaces: [['ponte', 'Ponte Rio–Niterói', /^ponte rio[ -–]niter[óo]i$/i, 2]],
  // o Cristo Redentor, de frente para a baía e de braços abertos para a Zona Norte e a Zona Sul
  // a PoC do shopping de Vila Isabel (o Boulevard Rio Shopping, OSM 49857359; no letreiro, um nome inventado)
  mall: { osmId: 49857359, name: 'Shopping Aldeia', entrance: [-43.25064, -22.91873], height: 25.8 },
  statues: [
    { kind: 'cristo', lon: -43.2104585, lat: -22.9519173, heading: 90 },
    // o MAC de Niterói (o disco de Niemeyer substitui o contorno do OSM)
    { kind: 'mac', lon: -43.1258748, lat: -22.9079354, heading: 0, clear: 30 }
  ],
  // o bondinho do Pão de Açúcar: da Praia Vermelha ao Morro da Urca, e daí ao Pão de Açúcar
  cables: [
    { name: 'Praia Vermelha – Morro da Urca', a: [-43.1669426, -22.955699], b: [-43.1650846, -22.9517031] },
    { name: 'Morro da Urca – Pão de Açúcar', a: [-43.1635786, -22.951118], b: [-43.1565972, -22.9495298] }
  ]
};
