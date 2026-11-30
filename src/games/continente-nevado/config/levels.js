/**
 * Modo Níveis: mapas fechados, cada um maior e mais fundo que o anterior. Todo nível começa do zero
 * (com as mãos e a fábrica pequena); limpar 100% da neve libera o próximo e soma um multiplicador de
 * dinheiro que vale para os níveis seguintes. Sem nevasca: o que foi limpo fica limpo.
 *
 * O campo de neve é um quadrado de `side` metros ao norte da base (atrás da fábrica), cercado por um
 * barranco que não se escava. `depth` é a profundidade média da neve (m); o volume do nível é calculado
 * no jogo (world/level.js). Os números foram calibrados com o simulador (npm run balance:niveis).
 *
 * `unlock`: até onde a loja libera em cada nível (índice da última ferramenta, trenó, veículo e tipo
 * de frota; -1 = nenhum). É o que faz cada nível pedir equipamento maior: o Quintal é só na pá, a moto
 * chega no Pátio, o trator na Praça… e a Fortaleza só na Geleira.
 */
const U = (tool, sled, veh, fleet) => ({ tool, sled, veh, fleet });
export const LEVELS = [
  { n: 'Quintal', side: 16, depth: 0.25, unlock: U(2, 2, -1, 0) },
  { n: 'Pátio da escola', side: 32, depth: 0.5, unlock: U(4, 3, 0, 1) },
  { n: 'Rua do mercado', side: 55, depth: 0.8, unlock: U(5, 4, 1, 1) },
  { n: 'Praça da vila', side: 100, depth: 1.4, unlock: U(6, 5, 2, 2) },
  { n: 'Campo de futebol', side: 155, depth: 2.4, unlock: U(7, 6, 4, 2) },
  { n: 'Estacionamento do porto', side: 280, depth: 4.2, unlock: U(7, 6, 5, 3) },
  { n: 'Vale gelado', side: 540, depth: 8, unlock: U(8, 7, 7, 4) },
  { n: 'Lago congelado', side: 780, depth: 11, unlock: U(8, 8, 8, 5) },
  { n: 'Planície branca', side: 2000, depth: 30, unlock: U(9, 9, 10, 6) },
  { n: 'Geleira eterna', side: 3800, depth: 56, unlock: U(9, 9, 11, 8) }
];
/** Cada nível concluído multiplica o dinheiro dos níveis seguintes por este valor. */
export const LEVEL_MULT = 1.5;
/** O nível termina com esta fração da neve limpa (o resto some na comemoração). */
export const LEVEL_DONE = 0.995;
/** Raio da base (sem neve) e distância da base até o começo do campo. */
export const BASE_R = 60;
export const FIELD_Z0 = 58;
