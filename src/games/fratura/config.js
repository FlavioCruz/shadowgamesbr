/**
 * Todos os números de Fratura: minérios, tipos de rocha, o laser de mineração, a refinaria, as peças e as
 * ordens de serviço (os níveis), o equipamento da bancada, o mapa e o jogador. Massas em kg; cargas de 0 a 1.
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
 * size: faixa de tamanho (m de raio); color, speck e vein: cores da pedra, das pintas e dos veios;
 * style: o formato (boulder: pedra redonda; slab: achatada; crystal: com cristais; cubic: cubos; pitted:
 * meteorito com crateras).
 */
const rock = (n, style, color, speck, vein, resistance, instability, window, fracture, ores, yieldRange, purity, size) => ({
  n,
  style,
  color,
  speck,
  vein,
  resistance,
  instability,
  window,
  fracture,
  ores,
  yield: yieldRange,
  purity,
  size
});
export const ROCKS = {
  arenito: rock('Arenito', 'boulder', 0xc9a26b, 0xa88552, 0xd9783a, 0.15, 0.06, [0.42, 0.72], 2.2, { ferro: 5, cobre: 3, quartzo: 2 }, [3, 5.5], [0.25, 0.6], [0.8, 1.4]),
  hematita: rock('Hematita', 'boulder', 0x8a3b2e, 0x5e2620, 0xc9c2c0, 0.22, 0.08, [0.45, 0.7], 2.4, { ferro: 8, titanio: 1 }, [3, 6], [0.45, 0.8], [0.8, 1.4]),
  malaquita: rock('Malaquita', 'boulder', 0x2f8a62, 0x1d5e43, 0x8fe0b4, 0.2, 0.1, [0.44, 0.7], 2.4, { cobre: 7, prata: 1 }, [2.5, 5], [0.35, 0.7], [0.75, 1.3]),
  quartzito: rock('Quartzito', 'crystal', 0xd8cdd8, 0xb8a8bc, 0xf6f0ff, 0.3, 0.22, [0.48, 0.68], 2.6, { quartzo: 7, ouro: 0.5 }, [2, 4], [0.4, 0.85], [0.8, 1.3]),
  basalto: rock('Basalto', 'slab', 0x565a66, 0x3c3f49, 0x9fc0dc, 0.35, 0.12, [0.5, 0.7], 2.8, { ferro: 3, titanio: 5, cobre: 1 }, [3.5, 6.5], [0.25, 0.62], [1, 1.7]),
  pirita: rock('Pirita', 'cubic', 0xd8b648, 0x9a8430, 0xfff0a0, 0.42, 0.15, [0.52, 0.7], 3, { ferro: 5, ouro: 2 }, [2.5, 5], [0.3, 0.65], [0.8, 1.3]),
  granito: rock('Granito', 'boulder', 0xb8a0a0, 0x7e6a6e, 0xe8eef6, 0.5, 0.2, [0.55, 0.72], 3.3, { titanio: 3, prata: 4, ouro: 2, quartzo: 1 }, [4, 8], [0.3, 0.75], [1.1, 1.9]),
  obsidiana: rock('Obsidiana', 'boulder', 0x2a2440, 0x15121f, 0x5ff2ff, 0.65, 0.3, [0.6, 0.74], 3.8, { ouro: 4, prata: 2, lumenita: 3 }, [4, 9], [0.35, 0.9], [1.1, 2]),
  geodo: rock('Geodo', 'crystal', 0x6a5a7a, 0x4a3e58, 0x9ff8ff, 0.6, 0.38, [0.58, 0.7], 3.2, { lumenita: 5, quartzo: 3 }, [2, 4], [0.6, 0.95], [0.7, 1.1]),
  meteorito: rock('Meteorito', 'pitted', 0x3a3a40, 0x1e1e22, 0xb0b8c8, 0.7, 0.18, [0.62, 0.76], 4.2, { titanio: 3, prata: 3, ouro: 3 }, [6, 12], [0.5, 0.95], [1, 1.6])
};

/*
 * ---------- laser de mineração ----------
 * A carga da rocha sobe com a potência e escapa sozinha: carga' = ganho × potência × (1 − resistência) − leak × carga.
 * Parada numa potência, ela vai até ganho × potência × (1 − resistência) / leak. Dentro da faixa certa a
 * fratura enche. Acima dela (sobrecarga) o minério vai se perdendo (overLoss por s) e, passando de `grace` s
 * (ou chegando em `burst`), a rocha estoura: some de vez, sem minério nenhum, e deixa uma cratera.
 */
export const LASER = {
  gain: 0.65,
  leak: 0.6,
  range: 9, // m
  wobble: 0.25, // quanto a instabilidade balança a carga (fração da carga)
  grace: 1, // s acima da faixa antes de estourar
  burst: 0.97, // carga que estoura na hora
  fractureDecay: 0.15, // a fratura volta devagar abaixo da faixa (por s)
  overDecay: 0.5, // e mais depressa na sobrecarga
  overLoss: 0.4, // fração do minério que se perde por s na sobrecarga
  powerStep: 0.05, // cada clique da roda do mouse
  powerRate: 0.6, // por s segurando Q/E (ou os botões na tela)
  startPower: 0.5
};
export const TRACTOR = { range: 7, speed: 2.5 }; // m; quão rápido o fragmento vem
/* a cratera de uma rocha que estourou: raio e fundura (vezes o tamanho da rocha) */
export const CRATER = { radius: 1.8, depth: 0.6 };

/*
 * ---------- refinaria ----------
 * A mochila descarregada entra na fila e é refinada aos poucos (rate kg de minério bruto por s, vezes a
 * melhoria do forno); rende massa × pureza. Continua com o jogo fechado (até `offlineHours`).
 */
export const REFINERY = { rate: 0.08, offlineHours: 8 };

/*
 * ---------- peças (fabricadas na bancada e entregues nas ordens de serviço) ----------
 * cost: kg de minério refinado (ferro, cobre…) ou peças (parafuso, fio…). level: a partir de que nível aparece.
 */
export const PARTS = [
  { id: 'parafuso', n: 'Parafusos de ferro', cost: { ferro: 1.5 }, level: 1 },
  { id: 'fio', n: 'Bobina de fio de cobre', cost: { cobre: 2 }, level: 2 },
  { id: 'lente', n: 'Lente de quartzo', cost: { quartzo: 1.5 }, level: 3 },
  { id: 'chapa', n: 'Chapa de ferro', cost: { ferro: 3 }, level: 4 },
  { id: 'motor', n: 'Motor elétrico', cost: { fio: 2, chapa: 1, parafuso: 2 }, level: 5 },
  { id: 'placa', n: 'Placa de titânio', cost: { titanio: 2.5 }, level: 6 },
  { id: 'circuito', n: 'Placa de circuito', cost: { cobre: 1, prata: 1, quartzo: 0.5 }, level: 7 },
  { id: 'conector', n: 'Conectores de ouro', cost: { ouro: 1, cobre: 0.5 }, level: 8 },
  { id: 'sensor', n: 'Sensor óptico', cost: { lente: 1, circuito: 1 }, level: 8 },
  { id: 'casco', n: 'Painel de casco', cost: { placa: 2, parafuso: 2 }, level: 9 },
  { id: 'navegacao', n: 'Módulo de navegação', cost: { circuito: 2, conector: 1, sensor: 1 }, level: 9 },
  { id: 'celula', n: 'Célula de lumenita', cost: { lumenita: 1.5, quartzo: 1 }, level: 10 },
  { id: 'reator', n: 'Mini-reator', cost: { celula: 2, placa: 2, conector: 2 }, level: 11 }
];

/*
 * ---------- ordens de serviço: os níveis ----------
 * Cada nível é uma ordem: as peças pedidas (items) e o pagamento em créditos (pay). Depois da última, vêm
 * pedidos livres, cada vez maiores.
 */
export const ORDERS = [
  { client: 'Oficina do Posto', text: 'A antena soltou: precisamos de parafusos para prender de novo.', items: { parafuso: 2 }, pay: 60 },
  { client: 'Rede elétrica do posto', text: 'Fio novo para ligar os postes de luz.', items: { fio: 2, parafuso: 2 }, pay: 120 },
  { client: 'Observatório Lunar', text: 'Lentes para o telescópio, e um pouco de fio.', items: { lente: 2, fio: 1 }, pay: 180 },
  { client: 'Estaleiro Órbita Baixa', text: 'Chapas e parafusos para o casco de um cargueiro.', items: { chapa: 3, parafuso: 4 }, pay: 260 },
  { client: 'Oficina de drones', text: 'Um motor elétrico para o drone de carga.', items: { motor: 1 }, pay: 380 },
  { client: 'Estaleiro Órbita Baixa', text: 'Placas de titânio e um motor para o guindaste.', items: { placa: 2, motor: 1 }, pay: 520 },
  { client: 'Laboratório Cratera Sul', text: 'Circuitos e lentes para o espectrômetro.', items: { circuito: 2, lente: 2 }, pay: 700 },
  { client: 'Torre de comunicações', text: 'Um sensor óptico e conectores de ouro para a antena grande.', items: { sensor: 1, conector: 2 }, pay: 950 },
  { client: 'Frota de patrulha', text: 'Painéis de casco e um módulo de navegação para a nave nova.', items: { casco: 2, navegacao: 1 }, pay: 1300 },
  { client: 'Usina do Mar da Calma', text: 'Células de lumenita para a usina, com conectores.', items: { celula: 2, conector: 2 }, pay: 1800 },
  { client: 'Cargueiro Andorinha', text: 'Um mini-reator e dois painéis de casco.', items: { reator: 1, casco: 2 }, pay: 2500 },
  { client: 'Projeto Aurora', text: 'A grande encomenda: reatores, navegação e motores para a primeira nave do posto.', items: { reator: 2, navegacao: 2, motor: 2 }, pay: 4000 }
];

/*
 * ---------- equipamento (fabricado na bancada para você) ----------
 * cost: kg de minério refinado; credits: créditos. effect: o que muda no equipamento (vale o melhor de cada um).
 */
export const RECIPES = [
  { id: 'mochila1', n: 'Mochila reforçada', d: 'Leva 35 kg de minério em vez de 20.', cost: { ferro: 3, cobre: 2 }, credits: 40, effect: { bag: 35 } },
  { id: 'scanner', n: 'Scanner de mão', d: 'Mostra os minérios, a pureza e a faixa certa de uma rocha só de mirar nela.', cost: { cobre: 2, quartzo: 1.5 }, credits: 40, effect: { scanner: 1 } },
  { id: 'bussola', n: 'Bússola de veios', d: 'Uma seta no alto da tela aponta para a rocha mais perto com o minério que falta para a ordem.', cost: { cobre: 3, quartzo: 2 }, credits: 120, effect: { compass: 1 } },
  { id: 'forno2', n: 'Forno de indução', d: 'A refinaria trabalha 2 vezes mais rápido.', cost: { ferro: 6, cobre: 4 }, credits: 150, effect: { refine: 2 } },
  { id: 'faisca2', n: 'Cabeça de laser Faísca II', d: '+40% de potência: já dá para quebrar granito e geodo.', cost: { ferro: 5, cobre: 4, quartzo: 2 }, credits: 350, effect: { gain: 1.4 } },
  { id: 'trator', n: 'Feixe trator longo', d: 'Puxa fragmentos de até 12 m, e mais rápido.', cost: { cobre: 4, titanio: 3 }, credits: 200, effect: { tractor: 12 } },
  { id: 'estabilizador', n: 'Estabilizador de feixe', d: 'A carga da rocha balança só metade.', cost: { titanio: 6, quartzo: 4 }, credits: 400, effect: { stability: 0.5 } },
  { id: 'botas', n: 'Botas de salto', d: 'Pulos mais altos e corrida mais rápida.', cost: { titanio: 8, prata: 2 }, credits: 500, effect: { jump: 1.5, run: 1.3 } },
  { id: 'mochila2', n: 'Mochila de carga', d: 'Leva 60 kg de minério.', cost: { titanio: 10, prata: 4 }, credits: 600, effect: { bag: 60 } },
  { id: 'forno3', n: 'Forno de plasma', d: 'A refinaria trabalha 4 vezes mais rápido que no começo.', cost: { titanio: 8, prata: 3 }, credits: 900, effect: { refine: 4 } },
  { id: 'faisca3', n: 'Cabeça de laser Faísca III', d: '+90% de potência e uma faixa certa mais larga: obsidiana e meteorito ao alcance.', cost: { titanio: 10, prata: 6, quartzo: 4 }, credits: 1400, effect: { gain: 1.9, window: 0.03 } },
  { id: 'amortecedor', n: 'Amortecedor de sobrecarga', d: 'Aguenta o dobro do tempo acima da faixa antes de a rocha estourar.', cost: { prata: 6, ouro: 3 }, credits: 700, effect: { grace: 2 } },
  { id: 'forno4', n: 'Refinaria de arco solar', d: 'A refinaria trabalha 8 vezes mais rápido que no começo.', cost: { ouro: 6, lumenita: 2 }, credits: 3000, effect: { refine: 8 } },
  { id: 'lanca', n: 'Cabeça de laser Lança Solar', d: 'Potência 2,6 vezes a do começo e uma faixa certa bem mais larga.', cost: { ouro: 8, lumenita: 4, titanio: 6 }, credits: 3000, effect: { gain: 2.6, window: 0.06 } },
  { id: 'nucleo', n: 'Núcleo de fusão', d: 'A peça final: um reator de bolso que acende o posto inteiro.', cost: { lumenita: 12, ouro: 12, titanio: 15, prata: 10 }, credits: 5000, effect: { core: 1 } }
];
/* o equipamento do começo (as receitas só melhoram) */
export const BASE_GEAR = { bag: 20, scanner: 0, gain: 1, tractor: TRACTOR.range, stability: 1, jump: 1, run: 1, window: 0, grace: 1, compass: 0, core: 0, refine: 1 };

/* ---------- mapa ---------- */
export const WORLD = {
  radius: 340, // até onde dá para andar
  seed: 11,
  rocks: 360, // quantas rochas no mapa
  minFromBase: 16,
  respawn: [150, 260], // s até uma rocha nova aparecer no lugar de uma quebrada (as que estouram não voltam)
  // de que distância do posto até qual cada rocha aparece (e quanto pesa no sorteio)
  bands: [
    { kind: 'arenito', from: 0, to: 170, weight: 1 },
    { kind: 'hematita', from: 25, to: 210, weight: 0.8 },
    { kind: 'malaquita', from: 25, to: 220, weight: 0.8 },
    { kind: 'quartzito', from: 50, to: 260, weight: 0.6 },
    { kind: 'basalto', from: 60, to: 280, weight: 1 },
    { kind: 'pirita', from: 100, to: 300, weight: 0.6 },
    { kind: 'granito', from: 140, to: 340, weight: 1 },
    { kind: 'obsidiana', from: 220, to: 340, weight: 0.8 },
    { kind: 'geodo', from: 170, to: 340, weight: 0.3 },
    { kind: 'meteorito', from: 120, to: 340, weight: 0.25 }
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
localize(PARTS);
localize(ORDERS, ['client', 'text']);
