/**
 * Todos os números de Fratura: minérios, tipos de rocha, o laser de mineração, as receitas da bancada, o
 * mapa e o jogador. Massas em kg; cargas de 0 a 1.
 */
import { localize } from './i18n.js';

/* ---------- minérios (color: cor do veio e do fragmento; glow: brilha no escuro) ---------- */
export const ORES = {
  ferro: { n: 'Ferro', color: 0x9a7a62 },
  cobre: { n: 'Cobre', color: 0xe07a38 },
  quartzo: { n: 'Quartzo', color: 0xf4e8f6 },
  titanio: { n: 'Titânio', color: 0x9fc0dc },
  prata: { n: 'Prata', color: 0xe8eef6 },
  ouro: { n: 'Ouro', color: 0xffc83a },
  lumenita: { n: 'Lumenita', color: 0x5ff2ff, glow: true }
};

/*
 * ---------- rochas ----------
 * resistance: quanto a rocha segura a carga do laser (0 a 1); instability: quanto a carga balança;
 * window: a faixa certa de carga [mín, máx]; fracture: s dentro da faixa para quebrar (vezes o tamanho);
 * ores: peso de cada minério no sorteio; yield: kg de minério numa rocha de tamanho 1; purity: faixa de pureza;
 * size: faixa de tamanho (m de raio); color e speck: cores da pedra.
 */
export const ROCKS = {
  arenito: {
    n: 'Arenito',
    color: 0xc9a26b,
    speck: 0xa88552,
    resistance: 0.15,
    instability: 0.06,
    window: [0.42, 0.72],
    fracture: 2.2,
    ores: { ferro: 5, cobre: 3, quartzo: 2 },
    yield: [3, 5.5],
    purity: [0.25, 0.6],
    size: [0.8, 1.4]
  },
  basalto: {
    n: 'Basalto',
    color: 0x565a66,
    speck: 0x3c3f49,
    resistance: 0.35,
    instability: 0.12,
    window: [0.5, 0.7],
    fracture: 2.8,
    ores: { ferro: 3, cobre: 2, titanio: 4, prata: 1 },
    yield: [3.5, 6.5],
    purity: [0.25, 0.62],
    size: [1, 1.7]
  },
  granito: {
    n: 'Granito',
    color: 0xb8a0a0,
    speck: 0x7e6a6e,
    resistance: 0.5,
    instability: 0.2,
    window: [0.55, 0.72],
    fracture: 3.3,
    ores: { titanio: 3, prata: 4, ouro: 2, quartzo: 1 },
    yield: [4, 8],
    purity: [0.3, 0.75],
    size: [1.1, 1.9]
  },
  obsidiana: {
    n: 'Obsidiana',
    color: 0x2a2440,
    speck: 0x15121f,
    resistance: 0.65,
    instability: 0.3,
    window: [0.6, 0.74],
    fracture: 3.8,
    ores: { ouro: 4, prata: 2, lumenita: 3 },
    yield: [4, 9],
    purity: [0.35, 0.9],
    size: [1.1, 2]
  }
};

/*
 * ---------- laser de mineração ----------
 * A carga da rocha sobe com a potência e escapa sozinha: carga' = ganho × potência × (1 − resistência) − leak × carga.
 * Parada numa potência, ela vai até ganho × potência × (1 − resistência) / leak. Dentro da faixa certa a
 * fratura enche; acima, a sobrecarga conta e, passando de `grace` s (ou chegando em `burst`), a rocha estoura.
 */
export const LASER = {
  gain: 0.65,
  leak: 0.6,
  range: 9, // m
  wobble: 0.25, // quanto a instabilidade balança a carga (fração da carga)
  grace: 1, // s acima da faixa antes de estourar
  burst: 0.97, // carga que estoura na hora
  fractureDecay: 0.15, // a fratura volta devagar fora da faixa (por s)
  powerStep: 0.05, // cada clique da roda do mouse
  powerRate: 0.6, // por s segurando Q/E (ou os botões na tela)
  startPower: 0.5,
  lost: 0.65 // fração do minério perdida quando a rocha estoura
};
export const TRACTOR = { range: 7, speed: 2.5 }; // m; quão rápido o fragmento vem

/*
 * ---------- bancada ----------
 * cost: kg de minério refinado de cada tipo. effect: o que muda no equipamento (vale o melhor de cada um).
 */
export const RECIPES = [
  { id: 'mochila1', n: 'Mochila reforçada', d: 'Leva 35 kg de minério em vez de 20.', cost: { ferro: 3, cobre: 2 }, effect: { bag: 35 } },
  { id: 'scanner', n: 'Scanner de mão', d: 'Mostra os minérios, a pureza e a faixa certa de uma rocha só de mirar nela.', cost: { cobre: 2, quartzo: 1.5 }, effect: { scanner: 1 } },
  { id: 'faisca2', n: 'Cabeça de laser Faísca II', d: '+40% de potência: já dá para quebrar granito.', cost: { ferro: 5, cobre: 4, quartzo: 2 }, effect: { gain: 1.4 } },
  { id: 'trator', n: 'Feixe trator longo', d: 'Puxa fragmentos de até 12 m, e mais rápido.', cost: { cobre: 4, titanio: 3 }, effect: { tractor: 12 } },
  { id: 'estabilizador', n: 'Estabilizador de feixe', d: 'A carga da rocha balança só metade.', cost: { titanio: 6, quartzo: 4 }, effect: { stability: 0.5 } },
  { id: 'botas', n: 'Botas de salto', d: 'Pulos mais altos e corrida mais rápida.', cost: { titanio: 8, prata: 2 }, effect: { jump: 1.5, run: 1.3 } },
  { id: 'mochila2', n: 'Mochila de carga', d: 'Leva 60 kg de minério.', cost: { titanio: 10, prata: 4 }, effect: { bag: 60 } },
  { id: 'faisca3', n: 'Cabeça de laser Faísca III', d: '+90% de potência e uma faixa certa mais larga: a obsidiana fica ao alcance.', cost: { titanio: 10, prata: 6, quartzo: 4 }, effect: { gain: 1.9, window: 0.03 } },
  { id: 'amortecedor', n: 'Amortecedor de sobrecarga', d: 'Aguenta o dobro do tempo acima da faixa antes de a rocha estourar.', cost: { prata: 6, ouro: 3 }, effect: { grace: 2 } },
  { id: 'bussola', n: 'Bússola de veios', d: 'Uma seta no alto da tela aponta para a rocha com ouro ou lumenita mais perto.', cost: { ouro: 5, lumenita: 1 }, effect: { compass: 1 } },
  { id: 'lanca', n: 'Cabeça de laser Lança Solar', d: 'Potência 2,6 vezes a do começo e uma faixa certa bem mais larga.', cost: { ouro: 8, lumenita: 4, titanio: 6 }, effect: { gain: 2.6, window: 0.06 } },
  { id: 'nucleo', n: 'Núcleo de fusão', d: 'A peça final: um reator de bolso que acende o posto inteiro.', cost: { lumenita: 12, ouro: 12, titanio: 15, prata: 10 }, effect: { core: 1 } }
];
/* o equipamento do começo (as receitas só melhoram) */
export const BASE_GEAR = { bag: 20, scanner: 0, gain: 1, tractor: TRACTOR.range, stability: 1, jump: 1, run: 1, window: 0, grace: 1, compass: 0, core: 0 };

/* ---------- mapa ---------- */
export const WORLD = {
  radius: 340, // até onde dá para andar
  seed: 11,
  rocks: 300, // quantas rochas no mapa
  minFromBase: 16,
  respawn: [150, 260], // s até uma rocha nova aparecer no lugar de uma quebrada
  // a partir de que distância do posto cada rocha começa a aparecer (e quanto pesa no sorteio)
  bands: [
    { kind: 'arenito', from: 0, to: 170, weight: 1 },
    { kind: 'basalto', from: 60, to: 260, weight: 1 },
    { kind: 'granito', from: 140, to: 340, weight: 1 },
    { kind: 'obsidiana', from: 220, to: 340, weight: 0.8 }
  ]
};
/* o posto: o domo, a refinaria (onde a mochila é descarregada, a até `deposit` m do centro) e a bancada */
export const BASE = {
  x: 0,
  z: 0,
  radius: 7,
  deposit: 9,
  dome: { x: 0, z: -3.2, radius: 4.6 },
  refinery: { x: -5.2, z: 2.6, radius: 1.5 },
  bench: { x: 4.6, z: 3.2 },
  benchReach: 4
};
export const SPAWN = { x: 0, z: 11, yaw: Math.PI, pitch: -0.05 };

/* ---------- jogador (gravidade de lua: pulos longos) ---------- */
export const PLAYER = { walk: 4.5, run: 7.5, jump: 4.6, gravity: 5.2, eye: 1.65, radius: 0.35 };

/* nomes e descrições no idioma da página */
localize(ORES);
localize(ROCKS);
localize(RECIPES);
