/**
 * Modo Níveis: 10 lugares diferentes, cada um maior e com mais neve que o anterior. Todo nível começa
 * do zero (com as mãos e uma fábrica pequena); limpar a neve libera o próximo e multiplica o dinheiro dos
 * seguintes. Sem nevasca: o que foi limpo fica limpo.
 *
 * Cada nível é um mapa próprio (world/level.js e render/levelScene.js): um retângulo de W × L metros de
 * neve, com a fábrica numa faixa sem neve na borda sul (de frente para a neve) e o cenário do tema em
 * volta e enterrado na neve. `vol` é o volume de neve do nível (m³; a profundidade sai dele),
 * `fac` o tamanho da fábrica (1 = a do modo Infinito) e `theme` o cenário.
 * Os volumes foram calibrados com o simulador (npm run balance:niveis).
 *
 * `unlock`: até onde a loja libera em cada nível (índice da última ferramenta, trenó, veículo e tipo
 * de frota; -1 = nenhum). É o que faz cada nível pedir equipamento maior: o Quintal é só na pá, a moto
 * chega no Pátio, o trator na Praça… e a Fortaleza só na Geleira.
 */
import { localize } from '../i18n.js';

const U = (tool, sled, veh, fleet) => ({ tool, sled, veh, fleet });
export const LEVELS = [
  { n: 'Quintal', theme: 'quintal', W: 22, L: 18, vol: 138, fac: 0.3, unlock: U(2, 2, -1, 0) },
  { n: 'Pátio da escola', theme: 'escola', W: 40, L: 32, vol: 649, fac: 0.4, unlock: U(4, 3, 0, 1) },
  { n: 'Rua do mercado', theme: 'rua', W: 26, L: 90, vol: 2410, fac: 0.45, unlock: U(5, 4, 1, 1) },
  { n: 'Praça da vila', theme: 'praca', W: 100, L: 100, vol: 14300, fac: 0.55, unlock: U(6, 5, 2, 2) },
  { n: 'Campo de futebol', theme: 'campo', W: 130, L: 90, vol: 60400, fac: 0.65, unlock: U(7, 6, 4, 2) },
  { n: 'Estacionamento do porto', theme: 'porto', W: 300, L: 220, vol: 335000, fac: 0.8, unlock: U(7, 6, 5, 3) },
  { n: 'Vale gelado', theme: 'vale', W: 700, L: 500, vol: 2430000, fac: 1, unlock: U(8, 7, 7, 4) },
  { n: 'Lago congelado', theme: 'lago', W: 900, L: 900, vol: 6850000, fac: 1, unlock: U(8, 8, 8, 5) },
  { n: 'Planície branca', theme: 'planicie', W: 2400, L: 2400, vol: 122000000, fac: 1, unlock: U(9, 9, 10, 6) },
  { n: 'Geleira eterna', theme: 'geleira', W: 4000, L: 4000, vol: 822000000, fac: 1, unlock: U(9, 9, 11, 8) }
];
/**
 * Multijogador: o mapa da Geleira eterna (o maior, com a mesma neve do nível 10), tudo liberado na loja e
 * dinheiro ×8. Calibrado com o simulador (npm run balance:niveis -- --multi): ~50 min com 4 jogadores,
 * ~57 min com 2 e ~80 min sozinho (cada jogador compra o próprio equipamento com o caixa da sala).
 */
localize(LEVELS);

export const MULTI = {
  n: 'Geleira eterna',
  theme: 'geleira',
  W: 4000,
  L: 4000,
  vol: 8.2e8,
  fac: 1,
  unlock: U(9, 9, 11, 8),
  mult: 8,
  maxPlayers: 4
};
/** Cada nível concluído multiplica o dinheiro dos níveis seguintes por este valor. */
localize([MULTI]);
export const LEVEL_MULT = 1.5;
/** O nível termina com esta fração da neve limpa (o resto some na comemoração). */
export const LEVEL_DONE = 0.995;
