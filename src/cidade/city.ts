/**
 * O que muda de uma cidade para outra. O motor (src/cidade/) é o mesmo para todas: cada jogo de cidade
 * (src/games/<jogo>/cidade.ts) entrega um City com os dados do mapa, o sol, o ponto de partida, as marcas
 * inventadas dos letreiros e cartazes, as matrículas e os interiores especiais.
 */
import type { ShopKind } from './render/interiors.ts';

export interface Shop {
  name: string;
  bg: string;
  fg: string;
  /** O interior que abre quando se chega à porta. */
  kind: ShopKind;
}

export interface Ad {
  brand: string;
  /** Slogan (\n quebra a linha). */
  line: string;
  sub: string;
  bg: string;
  fg: string;
  accent: string;
}

/** Átrio grande (a estação de São Bento…): a fachada de a a b (metros do mundo), a sala para dentro. */
export interface Hall {
  id: string;
  a: [number, number];
  b: [number, number];
  depth: number;
  height: number;
  /** Lado da fachada que dá para a rua: o sinal da componente x da normal para fora. */
  outward: -1 | 1;
}

export interface City {
  /** O jogo (telemetria, chave das definições). */
  id: string;
  /** Chave das definições no navegador. */
  settingsKey: string;
  /** A pasta dos dados do mapa em public/ (manifest.json, map.bin, chunk_X_Z.bin). */
  data: string;
  /** O sol: latitude, longitude, fuso (com a hora de verão, se houver) e dia do ano. */
  sun: { lat: number; lon: number; utc: number; day: number };
  /** O lugar de partida destacado (começa de carro, na faixa da direita). */
  start: { id: string; name: string; x: number; z: number; y: number; yaw: number };
  /** 16 lojas (letreiros) e 8 cartazes, de marcas que não existem. */
  shops: Shop[];
  ads: Ad[];
  /** O modelo das matrículas. */
  plates: 'pt' | 'br' | 'be';
  halls: Hall[];
  /** Textos já traduzidos (o dicionário do jogo carrega antes do motor). */
  text: { back: string; swimming: string; sunk: string };
  /** As espécies de árvore (índices de SPECIES em render/trees.ts) que o mapa pede como folhosa, pinheiro e palmeira;
   * cada árvore escolhe uma da lista pelo sítio onde está. Sem isto: plátano, pinheiro-manso e coqueiro. */
  trees?: { broad: number[]; conifer: number[]; palm: number[]; shrub?: number[] };
  /** A cor da água funda (linear; sem isto, o verde-escuro do Douro). */
  waterTint?: [number, number, number];
  /** A cor da água rasa sobre a areia das praias (linear). */
  shallowTint?: [number, number, number];
  /** A cor da relva (multiplica a foto; 1 = como está). */
  grassTint?: [number, number, number];
  /** Areia clara mesmo à beira da água (as praias de mar); sem isto, a areia baixa é pedra e lodo (as margens do Douro).
   * Com `westOf` (uma longitude), só a oeste dela: as praias do Atlântico, e não as margens do rio. */
  seaBeaches?: boolean | { westOf: number };
  /** Horas do relógio no arranque. */
  hour?: number;
  /** Os passeios: 'calcada' (calçada portuguesa branca) ou 'granito' (cubos e lajes de granito, alguma calçada); e
   * onde a calçada tem as ondas de basalto (até 4 círculos: longitude, latitude, raio em m). */
  walk?: { style: 'calcada' | 'granito'; waves?: [number, number, number][]; cycleYellow?: boolean };
  /** O tempo: `rain` é a parte das mudanças (a cada 3 horas do jogo) que trazem chuva; outro tanto fica nublado. */
  weather?: { rain: number };
  /** As cores dos transportes sobre carris (0xRRGGBB) e se os elétricos são modernos e articulados (o VLT). */
  rail?: { metro?: number; train?: number; tram?: number; modernTram?: boolean };
  /** Quantos carros do trânsito à volta do jogador (o Rio tem as ruas mais cheias que o Porto). */
  trafficCars?: number;
}
