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
  ardosia: 11, // ardósia escura (coruchéus, torres)
  cornija: 12, // cornija de pedra (sem janelas; não está no atlas: o shader desenha-a)
  estacao: 13, // a Estação de São Bento: cantaria, arcadas, janelões com frontão, pilastras (só no shader)
  tijolo: 14, // tijolo à vista com lajes e pilares de betão, ou reboco pintado (favelas; só no shader)
  pastilha: 15, // pastilha cerâmica com varandas de betão (prédios de apartamentos do Rio; só no shader)
  fibro: 16, // telhado de fibrocimento ondulado, cinzento (casas do Rio; só no shader)
  tijolinho: 17, // prédio de apartamentos revestido de tijolinho aparente (as regras dos vãos da pastilha; só no shader)
  mosaico: 18 // mosaico de pastilhas coloridas (a Escadaria Selarón; a cor do vértice é a dominante; só no shader)
} as const;
export const ATLAS_COLS = 4;
export const ATLAS_ROWS = 3;
export const BAY = 3.2;
export const FLOOR = 3.2;
/** A Estação de São Bento: vãos de 4,4 m e andares de 5,6 m (o shader escala o desenho do vão). */
export const ESTACAO_BAY = 4.4;
export const ESTACAO_FLOOR = 5.6;
