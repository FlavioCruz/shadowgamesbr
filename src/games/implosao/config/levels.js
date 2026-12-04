/**
 * As fases. Cada uma: o prédio (tipo e medidas em voxels de 0,5 m), a área onde o entulho tem que cair
 * (retângulo em metros em volta do centro: [x0, z0, x1, z1]), os vizinhos que não podem ser atingidos
 * (posição em metros), quantas cargas dá para usar e a meta para as três estrelas (par).
 *
 * Estrelas: 1 = derrubou (85% no chão), quase tudo na área e quase nada nos vizinhos; 2 = isso usando
 * até o `par` de cargas; 3 = isso, sem arranhar os vizinhos e com 95% na área.
 */
import { localize } from '../i18n.js';

export const LEVELS = localize(
  [
    {
      id: 'l1',
      n: 'A chaminé da olaria',
      d: 'Derrube a chaminé para o lado do pátio vazio. Cargas de um lado só: ela tomba para o lado do corte.',
      building: { type: 'chamine', r: 3, h: 44 },
      zone: [-4, -6, 26, 6],
      neighbors: [{ kind: 'casa', at: [-16, 0], rot: 1 }],
      charges: 4,
      par: 3
    },
    {
      id: 'l2',
      n: 'O galpão do porto',
      d: 'Um galpão largo e baixo. Tire os pilares e o telhado vem abaixo dentro do terreno.',
      building: { type: 'galpao', w: 32, d: 20, floors: 1, span: 10 },
      zone: [-11, -8, 11, 8],
      neighbors: [
        { kind: 'sobrado', at: [-22, -2], rot: 1 },
        { kind: 'sobrado', at: [22, -2], rot: 3 }
      ],
      charges: 15,
      par: 12
    },
    {
      id: 'l3',
      n: 'A caixa-d’água',
      d: 'Quatro pernas e um tanque pesado. Faça cair para o norte, longe das casas da rua.',
      building: { type: 'caixa', leg: 10, h: 30 },
      zone: [-7, -30, 7, 6],
      neighbors: [
        { kind: 'casa', at: [-12, 14], rot: 0 },
        { kind: 'casa', at: [12, 14], rot: 0 }
      ],
      charges: 6,
      par: 4
    },
    {
      id: 'l4',
      n: 'Três andares',
      d: 'Um prédio pequeno com vizinhos dos dois lados. Implosão: tudo tem que cair no próprio lugar.',
      building: { type: 'predio', w: 20, d: 16, floors: 3 },
      zone: [-7.5, -6.5, 7.5, 6.5],
      neighbors: [
        { kind: 'sobrado', at: [-15, 0], rot: 1 },
        { kind: 'sobrado', at: [15, 0], rot: 3 }
      ],
      charges: 18,
      par: 16
    },
    {
      id: 'l5',
      n: 'A torre do relógio',
      d: 'Fina e alta, com casas coladas dos dois lados. Ponha abaixo sem encostar nelas.',
      building: { type: 'torre', w: 12, d: 12, floors: 9 },
      zone: [-5.5, -5.5, 5.5, 5.5],
      neighbors: [
        { kind: 'sobrado', at: [-12, 0], rot: 1 },
        { kind: 'sobrado', at: [12, 0], rot: 3 },
        { kind: 'casa', at: [0, -13], rot: 0 }
      ],
      charges: 11,
      par: 9
    },
    {
      id: 'l6',
      n: 'Chaminé entre vizinhos',
      d: 'A chaminé grande da fábrica. Só tem espaço na direção da rua.',
      building: { type: 'chamine', r: 4, h: 56, taper: 0.03 },
      zone: [-4, -4, 4, 32],
      neighbors: [
        { kind: 'sobrado', at: [-13, 2], rot: 1 },
        { kind: 'sobrado', at: [13, 2], rot: 3 },
        { kind: 'casa', at: [0, -14], rot: 0 }
      ],
      street: 30,
      charges: 5,
      par: 3
    },
    {
      id: 'l7',
      n: 'O bloco comprido',
      d: 'Quatro andares e muitos pilares: ele só vem abaixo de vez quando quase todos se forem.',
      building: { type: 'predio', w: 36, d: 14, floors: 4, span: 8 },
      zone: [-11, -5.5, 11, 5.5],
      neighbors: [
        { kind: 'sobrado', at: [-21, 0], rot: 1 },
        { kind: 'sobrado', at: [21, 0], rot: 3 }
      ],
      charges: 20,
      par: 18
    },
    {
      id: 'l8',
      n: 'A torre fina',
      d: 'Quatorze andares num terreno estreito: ela tem que deitar para oeste, em cima do estacionamento.',
      building: { type: 'torre', w: 10, d: 10, floors: 14 },
      zone: [-46, -4, 4, 4],
      neighbors: [
        { kind: 'sobrado', at: [0, -11], rot: 0 },
        { kind: 'sobrado', at: [0, 11], rot: 2 },
        { kind: 'casa', at: [13, 0], rot: 3 }
      ],
      charges: 11,
      par: 9
    },
    {
      id: 'l9',
      n: 'O hotel',
      d: 'Seis andares e vizinhos em volta: tudo tem que cair no próprio lugar.',
      building: { type: 'predio', w: 26, d: 22, floors: 6, span: 8 },
      zone: [-8.5, -7.5, 8.5, 7.5],
      neighbors: [
        { kind: 'sobrado', at: [-18, -4], rot: 1 },
        { kind: 'sobrado', at: [18, -4], rot: 3 },
        { kind: 'casa', at: [-6, -17], rot: 0 },
        { kind: 'casa', at: [8, -17], rot: 0 }
      ],
      charges: 18,
      par: 16
    },
    {
      id: 'l10',
      n: 'O arranha-céu',
      d: 'Dezesseis andares. A última da lista: implosão perfeita ou nada.',
      building: { type: 'torre', w: 16, d: 16, floors: 16 },
      zone: [-7, -7, 7, 7],
      neighbors: [
        { kind: 'sobrado', at: [-15, 0], rot: 1 },
        { kind: 'sobrado', at: [15, 0], rot: 3 },
        { kind: 'sobrado', at: [0, -15], rot: 0 }
      ],
      charges: 18,
      par: 16
    }
  ],
  ['n', 'd']
);
export const levelById = id => LEVELS.find(l => l.id === id);

/** As cargas. */
export const CHARGES = localize(
  [
    { id: 'dinamite', n: 'Dinamite', d: 'Uma explosão redonda: estoura um pilar ou abre um buraco na parede.', radius: 1.2, power: 12 },
    { id: 'corte', n: 'Carga de corte', d: 'Abre uma cunha reta de 1,3 m de fundo: corta um pilar, ou um lado da chaminé para ela tombar.', power: 9.5, depth: 1.3, width: 0.9 }
  ],
  ['n', 'd']
);
export const DELAYS = [0, 0.25, 0.5, 1, 1.5, 2, 3];

/** Prédios do modo livre. */
export const FREE = localize(
  [
    { id: 'chamine', n: 'Chaminé', building: { type: 'chamine', r: 4, h: 60, taper: 0.03 }, zone: [-6, -6, 40, 6] },
    { id: 'predio', n: 'Prédio', building: { type: 'predio', w: 24, d: 18, floors: 6, span: 8 }, zone: [-9, -7, 9, 7] },
    { id: 'torre', n: 'Torre', building: { type: 'torre', w: 14, d: 14, floors: 16 }, zone: [-6, -6, 6, 6] },
    { id: 'galpao', n: 'Galpão', building: { type: 'galpao', w: 40, d: 24, floors: 1, span: 8 }, zone: [-13, -9, 13, 9] },
    { id: 'caixa', n: 'Caixa-d’água', building: { type: 'caixa', leg: 12, h: 40 }, zone: [-8, -8, 8, 8] }
  ],
  ['n']
);
