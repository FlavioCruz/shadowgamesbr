/**
 * A campanha (rascunho 1; o texto completo e os personagens estão em HISTORIA.md).
 *
 * Cada missão monta o mapa com os trechos de config/maps.js, em sequência, e diz:
 *   enemies: quem aparece em cada marcador (e: no chão, f: voando, t: torreta)
 *   objective: reach (chegar ao X), interact (segurar E no painel), survive (aguentar as ondas protegendo
 *              a nave), destroy (destruir os alvos), boss (vencer o chefe)
 *   briefing (antes), radio (ao entrar no trecho de número N) e ending (no fim): falas [quem, texto].
 * acid: os buracos do mapa viram poças de ácido (em vez do vazio).
 */
import { localize } from '../i18n.js';

export const SPEAKERS = {
  vega: { n: 'Comandante Vega', color: '#ffb03a' },
  faisca: { n: 'Faísca', color: '#ffd84a' },
  bento: { n: 'Bento', color: '#b89cff' },
  nara: { n: 'Nara', color: '#6fe39a' },
  kai: { n: 'Kai', color: '#7fc3ff' },
  rasga: { n: 'Capitã Rasga', color: '#ff7a4a' },
  matriarca: { n: 'A Matriarca', color: '#ff5adc' }
};

export const CHAPTERS = [
  { n: 'Noite de Cinzas', d: 'Os Xarn atacam Porto Âmbar de madrugada.' },
  { n: 'Veio Profundo', d: 'O que os Xarn querem está nas minas de lumenita.' },
  { n: 'Acordo Sujo', d: 'Alguém vendeu a posição da colônia.' },
  { n: 'Coração da Colmeia', d: 'A luta vai até a nave-mãe Xarn.' }
];

export const MISSIONS = [
  {
    id: '1-1',
    ch: 0,
    n: 'Alarme',
    theme: 'colonia',
    chunks: ['inicio', 'plano', 'degraus', 'tunel', 'fim'],
    enemies: { e: ['lamina'], f: [], t: [] },
    objective: { type: 'reach' },
    briefing: [
      ['vega', 'Sombra Seis, acorde! Os Xarn pousaram em Porto Âmbar.'],
      ['vega', 'O arsenal fica no fim da rua. Chegue lá vivo.']
    ],
    radio: {
      0: ['vega', 'A e D andam, W ou Espaço pula. A mira segue o mouse: clique para atirar.'],
      1: ['faisca', 'Lâmina Xarn à frente! Agache atrás das caixas com S.'],
      2: ['vega', 'Botão direito (ou G) arremessa granada. Q usa a habilidade da sua classe.'],
      3: ['bento', 'Esse túnel leva ao arsenal. Recarregue com R antes de entrar.']
    },
    ending: [['vega', 'Bom trabalho, recruta. Agora você é da Brigada Sombra.']]
  },
  {
    id: '1-2',
    ch: 0,
    n: 'Torre de Rádio',
    theme: 'colonia',
    chunks: ['inicio', 'plano', 'fosso', 'torre', 'sala', 'espinhos', 'radio'],
    enemies: { e: ['lamina'], f: ['zangao'], t: [] },
    objective: { type: 'interact', seconds: 3 },
    briefing: [
      ['vega', 'A torre de rádio caiu e estamos sem pedido de socorro.'],
      ['faisca', 'Religue o painel na base da torre. Eu passo o código pelo rádio.']
    ],
    radio: {
      2: ['nara', 'Zangões! Eles voam: mire para cima.'],
      5: ['faisca', 'Cuidado com os espinhos. Vá pelas plataformas.'],
      6: ['faisca', 'É ali! Segure E no painel até o sinal subir.']
    },
    ending: [['faisca', 'Sinal no ar! A frota da colônia vem buscar o povo.']]
  },
  {
    id: '1-3',
    ch: 0,
    n: 'Pista de Pouso',
    theme: 'colonia',
    chunks: ['inicio', 'defesa'],
    enemies: { e: ['lamina'], f: ['zangao'], t: [] },
    objective: { type: 'survive', seconds: 90, protect: 'nave_resgate', waves: ['lamina', 'zangao', 'rastejador'] },
    briefing: [
      ['vega', 'A nave de resgate pousou. Os colonos estão embarcando.'],
      ['bento', 'Segure a pista até a nave decolar. Não deixe os Xarn chegarem nela.']
    ],
    radio: { 1: ['vega', 'Eles vêm de todos os lados! Proteja a nave.'] },
    ending: [
      ['vega', 'A nave decolou! Todos a salvo... por enquanto.'],
      ['kai', 'Os Xarn não vieram pelos colonos. Eles foram direto para as minas.']
    ]
  },
  {
    id: '2-1',
    ch: 1,
    n: 'Descida',
    theme: 'minas',
    acid: true,
    chunks: ['inicio', 'tunel', 'fosso', 'degraus', 'sala', 'ponte', 'fim'],
    enemies: { e: ['lamina', 'rastejador'], f: ['zangao'], t: ['espinho'] },
    objective: { type: 'reach' },
    briefing: [
      ['kai', 'Os Xarn estão cavando fundo, atrás de lumenita.'],
      ['vega', 'Desça até o veio principal e descubra o que eles querem.']
    ],
    radio: {
      2: ['faisca', 'Ácido de mineração lá embaixo. Não caia!'],
      4: ['nara', 'Rastejadores! Eles correm para morder: mantenha distância.']
    },
    ending: [['kai', 'Achei o veio. Há máquinas Xarn sugando a lumenita.']]
  },
  {
    id: '2-2',
    ch: 1,
    n: 'Extratores',
    theme: 'minas',
    acid: true,
    chunks: ['inicio', 'plano', 'objetivo', 'tunel', 'objetivo', 'sala', 'objetivo'],
    enemies: { e: ['lamina', 'guarda'], f: ['zangao'], t: ['espinho'] },
    objective: { type: 'destroy', prop: 'extrator' },
    briefing: [
      ['faisca', 'Os extratores guardam a lumenita em células de energia.'],
      ['vega', 'Destrua os três antes que encham. Explosivos funcionam bem.']
    ],
    radio: { 2: ['faisca', 'Primeiro extrator! Atire até ele estourar.'] },
    ending: [['faisca', 'Os três foram! Mas... o chão está tremendo.']]
  },
  {
    id: '2-3',
    ch: 1,
    n: 'O Escavador',
    theme: 'minas',
    chunks: ['inicio', 'plano', 'chefe'],
    enemies: { e: ['lamina'], f: [], t: [] },
    objective: { type: 'boss', boss: 'escavador' },
    briefing: [
      ['bento', 'Uma máquina do tamanho de uma casa vem subindo pelo túnel.'],
      ['vega', 'É o Escavador. Derrube-o e as minas voltam a ser nossas.']
    ],
    radio: { 2: ['bento', 'Suba nas plataformas quando ele investir!'] },
    ending: [
      ['vega', 'O Escavador caiu. Faísca, o que tem nos destroços?'],
      ['faisca', 'Um mapa... e coordenadas de piratas. Alguém vendeu a nossa posição.']
    ]
  },
  {
    id: '3-1',
    ch: 2,
    n: 'Cânion Rubro',
    theme: 'canion',
    chunks: ['inicio', 'degraus', 'fosso', 'espinhos', 'ponte', 'sala', 'torre', 'fim'],
    enemies: { e: ['pirata', 'pirata_pesado', 'lamina'], f: ['zangao'], t: [] },
    objective: { type: 'reach' },
    briefing: [
      ['nara', 'As coordenadas apontam para o Cânion Rubro.'],
      ['vega', 'Os piratas da Capitã Rasga se escondem lá. Vá com cuidado.']
    ],
    radio: { 1: ['kai', 'Piratas e Xarn no mesmo cânion. Deixe que briguem entre eles.'] },
    ending: [['nara', 'Achei a entrada do ninho pirata.']]
  },
  {
    id: '3-2',
    ch: 2,
    n: 'Ninho Pirata',
    theme: 'base',
    chunks: ['inicio', 'tunel', 'sala', 'plano', 'torre', 'sala', 'fim'],
    enemies: { e: ['pirata', 'pirata_pesado'], f: [], t: ['espinho'] },
    objective: { type: 'reach' },
    briefing: [
      ['vega', 'Entre no ninho e encontre a Capitã Rasga.'],
      ['faisca', 'Os piratas têm torretas roubadas. Uma granada de pulso desliga tudo.']
    ],
    radio: { 3: ['bento', 'Eles estão em todo lugar! Use as plataformas.'] },
    ending: [['kai', 'A capitã está no hangar dos fundos.']]
  },
  {
    id: '3-3',
    ch: 2,
    n: 'Capitã Rasga',
    theme: 'base',
    chunks: ['inicio', 'sala', 'chefe'],
    enemies: { e: ['pirata'], f: [], t: [] },
    objective: { type: 'boss', boss: 'rasga' },
    briefing: [
      ['rasga', 'A Brigada Sombra? Os Xarn pagaram bem pela sua colônia.'],
      ['vega', 'Derrube-a, recruta. Precisamos do que ela sabe.']
    ],
    radio: { 2: ['rasga', 'Rapazes, ao ataque!'] },
    ending: [
      ['rasga', 'Chega! A nave-mãe Xarn está em órbita baixa. Este é o código de atracação.'],
      ['vega', 'Brigada, preparem a nave. Vamos levar a luta até eles.']
    ]
  },
  {
    id: '4-1',
    ch: 3,
    n: 'Abordagem',
    theme: 'nave',
    chunks: ['inicio', 'tunel', 'ponte', 'sala', 'espinhos', 'torre', 'fim'],
    enemies: { e: ['lamina', 'guarda', 'rastejador'], f: ['zangao'], t: ['espinho'] },
    objective: { type: 'reach' },
    briefing: [
      ['faisca', 'Atracamos no hangar da nave-mãe. O ar aqui tem gosto de metal.'],
      ['vega', 'Avance até o núcleo. Toda a Brigada está com você.']
    ],
    radio: { 3: ['bento', 'Guardas Xarn! Eles aguentam muito: use explosivos.'] },
    ending: [['kai', 'O núcleo fica logo à frente.']]
  },
  {
    id: '4-2',
    ch: 3,
    n: 'Núcleo de Energia',
    theme: 'nave',
    acid: true,
    chunks: ['inicio', 'objetivo', 'tunel', 'objetivo', 'fosso', 'objetivo', 'sala', 'objetivo'],
    enemies: { e: ['lamina', 'guarda'], f: ['zangao'], t: ['espinho'] },
    objective: { type: 'destroy', prop: 'conduto' },
    briefing: [
      ['faisca', 'Quatro condutos alimentam o escudo da Matriarca.'],
      ['vega', 'Derrube os quatro e ela fica exposta.']
    ],
    radio: { 4: ['nara', 'A nave está reagindo! Mais zangões chegando.'] },
    ending: [['faisca', 'Escudo desligado! O caminho até a Matriarca está aberto.']]
  },
  {
    id: '4-3',
    ch: 3,
    n: 'A Matriarca',
    theme: 'nave',
    chunks: ['inicio', 'chefe'],
    enemies: { e: [], f: [], t: [] },
    objective: { type: 'boss', boss: 'matriarca' },
    briefing: [
      ['matriarca', 'Pequenas sombras. A sua luz vai alimentar a colmeia.'],
      ['vega', 'Tudo ou nada, Sombra Seis.']
    ],
    radio: {},
    ending: [
      ['vega', 'A nave-mãe está caindo no deserto! Saia daí!'],
      ['vega', 'Porto Âmbar está livre. Bem-vindo de verdade à Brigada Sombra.']
    ]
  }
];
export const missionById = id => MISSIONS.find(m => m.id === id);
/** A missão liberada: a primeira não concluída (todas, depois da última). */
export const nextMission = done => MISSIONS.find(m => !done.includes(m.id)) || null;
export const missionOpen = (done, id) => {
  const i = MISSIONS.findIndex(m => m.id === id);
  return i === 0 || (i > 0 && done.includes(MISSIONS[i - 1].id));
};

/** Dificuldade da história: o dano e a vida dos inimigos. */
export const STORY_DIFFICULTY = {
  facil: { n: 'Fácil', dmg: 0.55, hp: 0.8 },
  normal: { n: 'Normal', dmg: 1, hp: 1 },
  dificil: { n: 'Difícil', dmg: 1.45, hp: 1.25 }
};

localize(SPEAKERS);
localize(CHAPTERS);
localize(MISSIONS);
localize(STORY_DIFFICULTY);
