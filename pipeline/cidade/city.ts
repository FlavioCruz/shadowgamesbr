/**
 * A definição de uma cidade para o gerador (pipeline/cidades/<cidade>.ts): o que muda de uma cidade para
 * outra. O resto do gerador (pipeline/cidade/) é o mesmo para todas.
 *
 * Uso: node pipeline/cidade/build.ts <cidade> <escala>   (ex.: porto piloto)
 */
import type { BBox } from '../../src/cidade/data/geo.ts';
import { setOrigin } from '../../src/cidade/data/geo.ts';

export interface CityScale {
  id: string;
  name: string;
  bbox: BBox;
  /** Resolução do mapa em raster (m por pixel). */
  mapRes: number;
}

export interface Landmark {
  re: RegExp;
  cell: number;
  minH?: number;
  /** Altura máxima das paredes (o resto da altura é do coruchéu: a Catedral do Rio é quase só cone). */
  maxH?: number;
  /** Estádio aberto: a largura da bancada (do muro de fora ao relvado), coberta em boa parte pelo anel do telhado. */
  bowl?: number;
  /** Tronco de cone ou de pirâmide: o topo é a planta encolhida para o centro por este fator (a Catedral do Rio, 0,31).
   * As partes do OSM abaixo do topo ficam de fora (o jogo desenha o marco pelo contorno). */
  taper?: number;
  /** Poliedro de faces inclinadas (a Casa da Música). As partes do OSM abaixo do topo ficam de fora. */
  facet?: boolean;
  /** Tipos de prédio (building=*) que não são o marco, mesmo com o nome dele (a cobertura da estação de autocarros
   * chamada Casa da Música). */
  skip?: RegExp;
  /** A cor da parede (0xRRGGBB), se não é a do sorteio (o reboco branco do Paço Episcopal). */
  color?: number;
  spire?: number;
  spireCell?: number;
  mansard?: number;
  bay?: number;
  floor?: number;
}

/** O que se sabe de um prédio para escolher a fachada. */
export interface FacadeContext {
  /** O tipo do OSM (building=*). */
  kind: string;
  area: number;
  /** Num bairro informal (favela). */
  informal: boolean;
  /** Onde fica (m, no referencial do mapa). */
  x: number;
  z: number;
}

export interface CityDef {
  /** Pasta do cache (pipeline/cache/<id>/). */
  id: string;
  /** O jogo: os dados vão para public/<game>/<escala>/. */
  game: string;
  name: string;
  /** A origem do mundo (lon, lat): perto do centro do que se joga primeiro. */
  origin: { lon: number; lat: number };
  scales: CityScale[];
  /** Zonas históricas (lon, lat, raio em m): mais reboco e azulejo, ruas de pedra, candeeiros de parede. */
  cores: { lon: number; lat: number; r: number }[];
  landmarks: Landmark[];
  /** Cores do reboco (0xRRGGBB). */
  palette: number[];
  /**
   * A fachada de um prédio comum (sem material no OSM): r em [0, 1) sorteado por prédio, hw o peso histórico do
   * sítio, h a altura. Devolve a célula do atlas (CELL.*).
   */
  facade: (r: number, hw: number, h: number, ctx: FacadeContext) => number;
  /** Pontes de arco (o arco por baixo do tabuleiro) e quais são de ferro. */
  arches: { key: string; re: RegExp; iron?: boolean }[];
  /** Ponte com modelo próprio no jogo (só o piso, a colisão e o grafo saem daqui). */
  customBridge?: string;
  /** Pontes a mostrar no relatório do gerador. */
  reportBridges?: RegExp;
  /**
   * As árvores: a parte de palmeiras nas árvores do OSM sem espécie e nos parques, e a de pinheiros nas matas
   * (as do OSM com espécie seguem a espécie).
   */
  /**
   * Árvores: parte de palmeiras (nas do OSM sem espécie e nos parques), de pinheiros nas matas, mato nas encostas
   * sem nada a partir deste declive e árvores de alinhamento nos passeios (`street`: a parte das ruas que as
   * têm; `avenue`: a das avenidas; uma a cada ~11 m). `palmCoast` [d0, d1, resto]: as palmeiras (as três partes) ficam
   * inteiras até d0 metros do mar e descem até `resto` delas a d1 (no Rio, a orla tem palmeiras e o interior, a Zona
   * Norte, quase nenhumas).
   */
  trees?: { palms?: number; parkPalms?: number; forestNeedles?: number; hillForest?: number; street?: number; avenue?: number; avenuePalms?: number; streetScale?: number; tightScale?: number; palmCoast?: [number, number, number] };
  /** A parte das ruas de pedestres com camelôs (bancas com guarda-sol). */
  vendors?: number;
  /** A parte das ruas de comércio (secundárias e terciárias) com camelôs no passeio. */
  vendorsMain?: number;
  /** A parte dos muros da frente com pichação ou grafite (o Rio muito mais que o Porto). */
  graffiti?: number;
  /** A parte das cercas do OSM sem tipo que é gradil de ferro (o resto é rede de arame). */
  fenceRailing?: number;
  /** A parte dos prédios baixos e médios virados para uma via principal com o rés-do-chão todo de lojas. */
  shopStreets?: number;
  /** A densidade dos guarda-sóis nas praias de mar (a parte dos pontos de 4 m entre 12 e 55 m da água; 0: nenhum). */
  beachUmbrellas?: number;
  /** A parte dos prédios de apartamentos altos (15 m ou mais) sobre pilotis (o rés-do-chão aberto, com colunas). */
  pilotis?: number;
  /** A frente das casas recuadas: a parte com sebe e a parte com muro baixo e gradil de ferro (o resto: muro alto). */
  fronts?: { hedge: number; railing: number };
  /** A cor das placas de direção (verde no Brasil, azul em Portugal). */
  guideSigns?: 'green' | 'blue';
  /** A parte das ruas (secundárias, terciárias, residenciais) com fiação aérea em postes de betão (o Rio quase todas). */
  streetWires?: number;
  /** A parte das vias principais (classe 2) com fiação: nos subúrbios do Rio as avenidas também a têm (as avenidas da
   * orla não: lá os cabos vão enterrados). */
  streetWiresPrimary?: number;
  /** A parte dos prédios de habitação com ar condicionado de janela (o Rio quase todos, o Porto poucos). */
  acUnits?: number;
  /** Quantos andares têm as casas dos bairros informais (favelas) sem altura no OSM: mínimo e máximo. */
  informalFloors?: [number, number];
  /**
   * Favelas que o OSM não marca como área: casas pequenas (até maxArea m²), muito juntas (pelo menos
   * minNeighbours outras a menos de 20 m) e na encosta (declive de pelo menos minSlope).
   */
  informalAuto?: { maxArea: number; minNeighbours: number; minSlope: number; /** No plano: casas ainda mais juntas (favelas planas, como o Jacarezinho). */ flatNeighbours?: number };
  /** Favelas conhecidas que o OSM não marca como área: círculos (lon, lat, raio em m); as casas pequenas lá dentro são informais. */
  informalZones?: { name: string; lon: number; lat: number; r: number }[];
  /**
   * Preencher os quarteirões onde o OSM não tem prédios (pipeline/cidade/fill.ts): frente e fundo dos lotes
   * (m) e os andares.
   */
  fill?: { width: [number, number]; depth: [number, number]; levels: [number, number] };
  /**
   * O extrato do OpenStreetMap da Geofabrik de onde se recortam as escalas (em vez do Overpass): o caminho em
   * download.geofabrik.de, por exemplo 'europe/portugal' (o ficheiro fica em pipeline/cache/osm/).
   */
  pbf?: string;
  /**
   * Áreas com regra própria (pelo nome da área no OSM, por exemplo um condomínio): os prédios sem altura nas tags
   * com `minArea` a `maxArea` m² ganham este estilo e estes andares; os maiores (clubes, garagens) dois andares e os
   * pequenos (guaritas, quiosques) um.
   */
  zones?: { area: RegExp; cell: number; floors: number; minArea: number; maxArea?: number }[];
  /** Juntar os prédios do Overture Maps que o OSM não tem (pipeline/cidade/overture.ts). */
  overture?: boolean;
  /** Andares dos prédios sem tags de altura (pela área da planta, um sorteio 0-1 e o sítio x, z); sem isto, a
   * regra comum. */
  guessFloors?: (area: number, r: number, x: number, z: number) => number;
  /** O chão onde o OSM não diz nada: cidade (pavimento, o normal) ou mato (cidades tropicais, morros). */
  bareGround?: 'urban' | 'grass';
  /** A parte das casas e prédios baixos (comuns) com telhado de telha; o resto tem laje. Sem isto, como no Porto. */
  tileRoofs?: number;
  /** A parte das casas baixas sem telha que tem telhado de fibrocimento ondulado (o resto: laje). */
  fibroRoofs?: number;
  /** A parte dos prédios altos (15 m ou mais) do centro histórico com telhado de ardósia (a Baixa do Porto, do
   * princípio do século XX). */
  slateRoofs?: number;
  /** As cantarias em relevo (cunhais e cinta): de pedra (o granito do Porto) ou de reboco (mais claro). */
  trims?: 'stone' | 'paint';
  /**
   * Relevo de levantamento Lidar (terreno sem prédios), usado onde há dado; no resto fica o Copernicus, com uma
   * transição (pipeline/cidade/lidar.ts). A pasta dos blocos dentro de pipeline/cache/<cidade>/: GeoTIFF em
   * EPSG:3763 (uma string ou `kind: 'tiff'`) ou blocos LERC em Web Mercator de um nível (`kind: 'lerc'`).
   */
  lidar?: string | { kind: 'tiff'; dir: string } | { kind: 'lerc'; dir: string; zoom?: number };
  /** A cor dos muros de cais (0xRRGGBB): o granito do Porto por omissão. */
  quayColor?: number;
  /** O crédito do Lidar para o manifesto (a licença pede a atribuição). */
  lidarCredit?: string;
  /** A superfície Lidar com pontes e prédios (o MDS da DGT no Porto): a altura verdadeira dos tabuleiros. */
  lidarSurface?: string | { kind: 'tiff'; dir: string } | { kind: 'lerc'; dir: string; zoom?: number };
  /** Lugares de partida e de viagem rápida. */
  places: [id: string, name: string, lon: number, lat: number][];
  /** Lugares nos tabuleiros das pontes: [id, nome, ponte, camada]. */
  deckPlaces?: [id: string, name: string, re: RegExp, layer: number][];
  /** Monumentos com modelo próprio (src/cidade/render/monuments.ts): o tipo, onde e para onde olham (graus, 0 = norte). */
  /** O shopping com modelo próprio por dentro e por fora (a PoC de auditoria/POC-BOULEVARD.md): o prédio do OSM com este
   * id sai, e o jogo monta o modelo (src/cidade/world/mall.ts) no contorno dele; `entrance` é a entrada principal (lon,
   * lat), à cota da rua, que dá a cota do piso térreo. */
  mall?: { osmId: number; name: string; entrance: [number, number]; height: number };
  statues?: { kind: string; lon: number; lat: number; heading: number; /** Raio (m) onde os prédios do OSM e do Overture saem: o modelo substitui-os. */ clear?: number }[];
  /** Teleféricos: as duas estações (lon, lat); os cabos saem 9 m acima do chão. */
  cables?: { name: string; a: [number, number]; b: [number, number] }[];
  /** A base de edificações da Prefeitura (o arquivo no cache da cidade; Rio: ipp-edificacoes.geojsonseq). */
  ipp?: string;
  /** Os limites oficiais das favelas (o arquivo no cache da cidade; Rio: favelas.json, de baixar_favelas_rio.py). */
  favelaLimits?: string;
  /** Aquedutos de arcos com a altura conhecida (o OSM não a dá): o nome e a altura do topo acima do chão (m). */
  aqueducts?: { re: RegExp; height: number }[];
  /** A pedra dos degraus das escadas: granito (o Porto) ou betão (por omissão: o Rio, as favelas). */
  stairs?: 'granito' | 'betao';
}

let current: CityDef | null = null;

/** A cidade que se está a gerar (build.ts escolhe-a pelo nome). */
export function city(): CityDef {
  if (!current) throw new Error('nenhuma cidade escolhida (useCity)');
  return current;
}

export async function useCity(id: string): Promise<CityDef> {
  const mod = (await import(`../cidades/${id}.ts`)) as { CITY: CityDef };
  current = mod.CITY;
  setOrigin(current.origin.lon, current.origin.lat);
  return current;
}
