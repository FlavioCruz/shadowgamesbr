/**
 * As células do atlas de fachadas (o jogo desenha cada uma num canvas; o pipeline só escolhe qual usar).
 * Cada célula tem dois andares de altura: em cima, o andar de cima (janelas); embaixo, o rés-do-chão
 * (portas e montras). Nas paredes, u conta vãos de 3,2 m e v conta andares de 3,2 m a partir da rua.
 * Nos telhados e tabuleiros, u e v são metros / 4.
 */
export const CELL = {
  reboco: 0, // reboco colorido da Ribeira (a cor vem do vértice)
  azulejo: 1, // azulejo azul e branco
  granito: 2, // cantaria de granito escuro (igrejas, palácios, a Baixa antiga)
  moderno: 3, // betão e janelas em banda
  vidro: 4, // pano de vidro (escritórios)
  industrial: 5, // chapa e tijolo (armazéns)
  telha: 6, // telha cerâmica laranja
  terraco: 7, // cobertura plana (gravilha)
  ferro: 8, // treliça de ferro (Luiz I, Maria Pia)
  betao: 9, // betão liso (pontes, túneis)
  muralha: 10, // muralha de pedra (Muralha Fernandina, muros de suporte)
  ardosia: 11 // ardósia escura (coruchéus, torres)
} as const;
export const ATLAS_COLS = 4;
export const ATLAS_ROWS = 3;
export const BAY = 3.2;
export const FLOOR = 3.2;
