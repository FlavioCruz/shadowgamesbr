/** Tudo o que pode ser comprado na loja, com preços e atributos. */
import { localize } from '../i18n.js';
/**
 * Ferramentas a pé, da mais simples à mais poderosa. `id` é fixo (o save guarda a posição, convertida
 * pelos ids quando a lista muda). rate = m³/s coletados, r = raio da escavação (m), c = preço.
 */
export const TOOLS = [
  { id: 'maos', n: 'Mãos', rate: 0.05, r: 0.8, c: 0, d: 'Neve na luva. Devagar, mas é de graça.' },
  { id: 'pa', n: 'Pá', rate: 0.12, r: 1, c: 8, d: 'Três vezes mais rápido que as mãos.' },
  { id: 'palarga', n: 'Pá larga', rate: 0.3, r: 1.4, c: 120, d: 'Lâmina larga, pazadas grandes.' },
  { id: 'padupla', n: 'Pá dupla de alumínio', rate: 0.55, r: 1.6, c: 500, d: 'Leve, com dois cabos: força nos dois braços.' },
  { id: 'soprador', n: 'Soprador de neve', rate: 0.8, r: 2, c: 1500, d: 'Suga a neve para o trenó.' },
  { id: 'sopradorind', n: 'Soprador industrial', rate: 2, r: 2.6, c: 20000, d: 'Turbina de mochila: o máximo que um soprador aguenta.' },
  { id: 'fresamao', n: 'Fresa de mão', rate: 5, r: 3, c: 2e5, d: 'Uma rosca giratória com motor, segurada com as duas mãos.' },
  { id: 'lancavapor', n: 'Lança de vapor', rate: 14, r: 3.5, c: 2.5e6, d: 'Derrete a neve na hora e suga a água para um tanque.' },
  { id: 'aspirador', n: 'Aspirador criogênico', rate: 40, r: 4.2, c: 3e7, d: 'Congela, quebra e aspira a neve com um tubo gelado.' },
  { id: 'raio', n: 'Raio de degelo', rate: 120, r: 5, c: 4e8, d: 'Tecnologia de ponta: anéis de energia que dissolvem montes inteiros.' }
];
/** Ordem das ferramentas até o save formato 4 (para converter saves antigos). */
export const LEGACY_TOOL_ORDER = ['maos', 'pa', 'palarga', 'soprador', 'sopradorind'];
/** Trenós (a carga que se leva a pé). Os 5 primeiros são os de sempre; os outros entraram na 1.4.0. */
export const SLEDS = [
  { id: 'crianca', n: 'Trenó de criança', v: 0.5, c: 0 },
  { id: 'carga', n: 'Trenó de carga', v: 1.5, c: 20 },
  { id: 'grande', n: 'Trenó grande', v: 5, c: 250 },
  { id: 'expedicao', n: 'Trenó de expedição', v: 15, c: 3000 },
  { id: 'polar', n: 'Trenó polar', v: 50, c: 40000 },
  { id: 'esquis', n: 'Trenó de esquis largos', v: 150, c: 4e5 },
  { id: 'bau', n: 'Trenó-baú refrigerado', v: 500, c: 4e6 },
  { id: 'capsula', n: 'Cápsula polar', v: 1500, c: 4e7 },
  { id: 'flutuante', n: 'Trenó flutuante', v: 5000, c: 4e8 },
  { id: 'dimensional', n: 'Bolsa dimensional', v: 15000, c: 4e9 }
];
/**
 * Melhorias a pé, sem teto: preço = c0 · g^nível. Força acelera a coleta da ferramenta que estiver em uso;
 * Reforço aumenta a carga do trenó.
 */
export const FOOT_UPGRADES = [
  { id: 'forca', n: 'Força', d: 'coleta mais rápido', mult: 1.25, c0: 150, g: 2.2, max: Infinity },
  { id: 'reforco', n: 'Reforço do trenó', d: 'carrega mais neve', mult: 1.4, c0: 200, g: 2.2, max: Infinity }
];
/**
 * Veículos, do menor ao maior. `id` é fixo (o save guarda por id, não pela posição na lista).
 * rate = m³/s coletados, cap = carga (m³), r = alcance (m), sp = velocidade (m/s), c = preço,
 * len/w = tamanho, seat = onde fica o motorista, trk = profundidade do rastro, fly = voa.
 * Cada etapa custa ~3× a anterior; as melhorias (VEHICLE_UPGRADES) preenchem o meio.
 */
export const VEHICLES = [
  { id: 'moto', n: 'Moto de neve', rate: 1.5, cap: 15, r: 1.7, sp: 24, c: 2500, len: 3, w: 1.4, seat: [0, 1.5, 0.4], trk: 0.12, d: 'Rápida, com caçamba. Boa para explorar.' },
  { id: 'quad', n: 'Quadriciclo com lâmina', rate: 4, cap: 40, r: 2.2, sp: 20, c: 8000, len: 3.4, w: 2, seat: [0, 1.6, 0.3], trk: 0.15, d: 'Quatro rodas balão e uma lâmina na frente.' },
  { id: 'trator', n: 'Trator limpa-neve', rate: 10, cap: 100, r: 3.2, sp: 12, c: 2.5e4, len: 6.5, w: 3.6, seat: [0, 3.2, 0.7], trk: 0.3, d: 'Lâmina larga que empurra a neve para a caçamba.' },
  { id: 'basculante', n: 'Caminhão basculante', rate: 25, cap: 300, r: 3, sp: 22, c: 8e4, len: 8.5, w: 3, seat: [0, 3.4, -2.6], trk: 0.25, d: 'Rápido na estrada e com uma caçamba enorme.' },
  { id: 'escavadeira', n: 'Escavadeira de esteira', rate: 60, cap: 600, r: 5.5, sp: 8, c: 2.5e5, len: 8, w: 3.8, seat: [-0.8, 4.5, -0.3], trk: 0.4, d: 'Cava fundo: abre poços de dezenas de metros.' },
  { id: 'carregadeira', n: 'Pá carregadeira gigante', rate: 160, cap: 1500, r: 6.5, sp: 14, c: 8e5, len: 12, w: 5, seat: [0, 6.2, 1.2], trk: 0.45, d: 'Rodas mais altas que uma pessoa e uma pá do tamanho de um carro.' },
  { id: 'fresadora', n: 'Fresadora ártica', rate: 400, cap: 4000, r: 9, sp: 18, c: 2.5e6, len: 13, w: 4.6, seat: [0, 4.1, -3], trk: 0.5, d: 'Um caminhão com tambor giratório que mói a neve.' },
  { id: 'tuneladora', n: 'Tuneladora de neve', rate: 1200, cap: 1.2e4, r: 12, sp: 9, c: 9e6, len: 22, w: 9, seat: [0, 8.5, 6], trk: 0.7, d: 'Uma cabeça de corte giratória que atravessa montanhas de neve.' },
  { id: 'draga', n: 'Draga de neve colossal', rate: 3000, cap: 3e4, r: 22, sp: 10, c: 3e7, len: 34, w: 18, seat: [0, 15.5, -9.5], trk: 1.2, d: 'Abre trincheiras do tamanho de rios.' },
  { id: 'rodacacambas', n: 'Escavadeira de roda de caçambas', rate: 9000, cap: 1e5, r: 34, sp: 6, c: 1.2e8, len: 60, w: 24, seat: [0, 20, 4], trk: 1.6, d: 'Uma roda de caçambas de prédio girando sem parar.' },
  { id: 'fortaleza', n: 'Fortaleza-mineradora polar', rate: 2.5e4, cap: 3e5, r: 55, sp: 28, c: 4e8, len: 95, w: 60, seat: [0, 38, -35], trk: 2.5, d: 'Uma cidade sobre esteiras que devora montanhas de neve.' },
  // o maior de todos: balão de ~144 m (render/vehicleModels.js); seat acompanha a gôndola, que é 1,4× maior
  { id: 'dirigivel', n: 'Dirigível aspirador', rate: 2e5, cap: 3e6, r: 130, sp: 60, c: 6e9, len: 144, w: 58, seat: [0, 2.9, -5.6], fly: 1, trk: 0, d: 'Um dirigível colossal que voa e suga a neve por baixo. Espaço sobe, X desce.' }
];
/** Índice de cada veículo pelo id. */
export const VEH_INDEX = Object.fromEntries(VEHICLES.map((v, i) => [v.id, i]));
/** Ordem dos veículos até o save v2 (antes dos veículos intermediários), para converter saves antigos. */
export const LEGACY_VEHICLE_ORDER = ['moto', 'trator', 'escavadeira', 'fresadora', 'draga', 'dirigivel', 'fortaleza'];
/**
 * Velocidade máxima de cada veículo: VEHICLE_TOP_SPEED × a velocidade de fábrica (sp). O Motor chega
 * lá em 7 níveis (1,15^7 ≈ 2,66, cortado em 2,5×) e para.
 */
export const VEHICLE_TOP_SPEED = 2.5;
/**
 * Melhorias de cada veículo. O preço é uma fração do preço do veículo e cresce a cada nível:
 * preço = veículo × c0 × g^nível. Caçamba e Ferramenta não têm teto; o Motor para na velocidade máxima.
 */
export const VEHICLE_UPGRADES = [
  { id: 'motor', n: 'Motor', d: 'anda mais rápido', mult: 1.15, c0: 0.2, g: 1.9, max: 7 },
  { id: 'cacamba', n: 'Caçamba', d: 'carrega mais neve', mult: 1.5, c0: 0.25, g: 1.9, max: Infinity },
  { id: 'ferramenta', n: 'Ferramenta', d: 'coleta mais rápido', mult: 1.3, c0: 0.3, g: 1.9, max: Infinity }
];
/**
 * Ajudantes (2.6.0). Os seis primeiros andam de verdade pelo terreno: saem da fábrica, escolhem um lugar
 * com neve entre `ring` metros dela, cavam (dig m³/s, raio r) até encher a bolsa (bag m³), voltam e
 * descarregam no funil (un s). sp = velocidade (m/s); fly = voa. Até `max` de cada tipo.
 * Os três últimos são estruturas da base (uma de cada): sugam k m³/s do continente inteiro.
 * c = preço da primeira unidade (as seguintes custam UPGRADES.fleetGrowth vezes mais cada uma).
 */
export const FLEET = [
  { n: 'Vizinhos com pás', c: 35, max: 5, sp: 2.2, dig: 0.05, bag: 1.2, r: 1.2, ring: [20, 70], un: 2 },
  { n: 'Robôs escavadores', c: 450, max: 5, sp: 3.5, dig: 0.3, bag: 6, r: 1.6, ring: [25, 90], un: 2 },
  { n: 'Tratores autônomos', c: 6500, max: 5, sp: 8, dig: 1.5, bag: 35, r: 3, ring: [30, 130], un: 3 },
  { n: 'Enxame de drones', c: 98000, max: 5, sp: 16, dig: 9, bag: 150, r: 2.5, ring: [40, 220], un: 2, fly: 1 },
  { n: 'Dragas automáticas', c: 1500000, max: 5, sp: 7, dig: 60, bag: 2000, r: 7, ring: [50, 200], un: 4 },
  { n: 'Comboio polar', c: 22000000, max: 5, sp: 13, dig: 400, bag: 8000, r: 9, ring: [60, 300], un: 4 },
  { n: 'Estação orbital de sucção', c: 330000000, max: 1, k: 930 },
  { n: 'Engenho da primavera', c: 4900000000, max: 1, k: 5600 },
  { n: 'Sol artificial', c: 74000000000, max: 1, k: 34000 }
];
/** Quantos tipos de ajudante andam pelo terreno (os outros são estruturas da base). */
export const WALKERS = 6;
/**
 * Velocidade dos ajudantes: a única melhoria deles, por tipo (vale para todas as unidades do tipo).
 * Cada nível faz andar, cavar e descarregar `mult` vezes mais rápido, até a velocidade máxima
 * (`max` níveis ≈ 2,5×, como o Motor dos veículos). Preço = primeira unidade × c0 × g^nível.
 */
export const HELPER_SPEED = { n: 'Velocidade', mult: 1.2, max: 5, c0: 2.5, g: 2.4 };
export const DECORATIONS = [
  { n: 'Bola simples', v: 2, c: 0 },
  { n: 'Nariz de cenoura', v: 4, c: 70 },
  { n: 'Botões de carvão', v: 8, c: 900 },
  { n: 'Cachecol vermelho', v: 16, c: 18000 },
  { n: 'Cartola', v: 32, c: 360000 },
  { n: 'Vassoura', v: 64, c: 7200000 },
  { n: 'Família de bonecos', v: 128, c: 140000000 },
  { n: 'Escultura de gelo', v: 256, c: 2900000000 },
  { n: 'Coroa de ouro', v: 512, c: 58000000000 },
  { n: 'Cristal brilhante', v: 1024, c: 1200000000000 }
];
/** Melhorias com vários níveis: preço inicial (c0), crescimento do preço (g), efeito e máximo. */
export const UPGRADES = {
  factoryBase: 0.15, // m³/s que a fábrica processa sem melhorias
  motor: { c0: 40, g: 1.45, mult: 1.1, max: Infinity },
  lines: { c0: 400, g: 14, mult: 2, max: Infinity },
  boots: { c0: 90, g: 3, max: 5 },
  posto: { c0: 45, g: 2.5, max: 30 },
  fleetGrowth: 1.15, // cada ajudante do mesmo tipo custa 15% a mais
  // venda do funil: o botão vende toda a neve do funil, de uma vez, por esta fração do preço de um boneco
  // sem decoração (neve crua; ver hopperValue em economy.js)
  hopperSale: 0.5,
  // depois da última decoração, níveis ✦1, ✦2…: valor ×mult e preço ×g por nível
  decoExtra: { mult: 2, g: 20 },
  auto: 300,
  det: 5000,
  tele: 2e6
};
/**
 * Novo inverno (prestígio): recomeça o continente e ganha Cristais de Gelo, que aumentam
 * toda a renda para sempre. Cristais possíveis = floor(k · (ganho total / min)^exp).
 */
/*
 * Expoente dos cristais (exp): o ganho de uma temporada de duração fixa cresce como M^4, sendo M o bônus
 * de renda dos cristais (medido com scripts/sim/elasticity.mjs). Com cristais ∝ total^exp e M ∝ cristais,
 * o ganho fica ∝ total^(4·exp): com exp = 0,2 (<1/4) cada temporada é um pouco mais longa que a anterior,
 * em vez de encolher (com √, exp = 0,5, as temporadas caíam para menos de 1 minuto).
 */
export const PRESTIGE = { min: 4000000, k: 10, exp: 0.2, bonus: 0.1 };
/**
 * Lembranças do inverno: benefícios permanentes liberados ao juntar Cristais de Gelo (não se gastam).
 * São de conforto: não mudam a curva da economia, só poupam as primeiras compras e ampliam o offline.
 */
export const PERKS = [
  { at: 20, id: 'auto', n: 'Vendedor automático desde o início' },
  { at: 40, id: 'offline12', n: 'Ganhos offline de até 12 h' },
  { at: 80, id: 'kit', n: 'Começa com Pá larga e Trenó grande' },
  { at: 150, id: 'det', n: 'Começa com o Detector de baús' },
  { at: 300, id: 'tele', n: 'Começa com o Teletransporte de carga' },
  { at: 600, id: 'offline24', n: 'Ganhos offline de até 24 h' },
  { at: 1200, id: 'moto', n: 'Começa com a Moto de neve' }
];
/** Ganhos enquanto o jogo está fechado: a frota e a fábrica continuam, até um limite de horas. */
export const OFFLINE = { hours: 8, minSeconds: 60 };

/* nomes e descrições no idioma da página */
for (const list of [TOOLS, SLEDS, FOOT_UPGRADES, VEHICLES, VEHICLE_UPGRADES, FLEET, [HELPER_SPEED], DECORATIONS, PERKS]) localize(list);
