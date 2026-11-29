/** Tudo o que pode ser comprado na loja, com preços e atributos. */
export const TOOLS = [
  { n: 'Mãos', rate: 0.05, r: 0.8, c: 0, d: 'Neve na luva. Devagar, mas é de graça.' },
  { n: 'Pá', rate: 0.12, r: 1, c: 8, d: 'Três vezes mais rápido que as mãos.' },
  { n: 'Pá larga', rate: 0.3, r: 1.4, c: 120, d: 'Lâmina larga, pazadas grandes.' },
  { n: 'Soprador de neve', rate: 0.8, r: 2, c: 1500, d: 'Suga a neve para o trenó.' },
  { n: 'Soprador industrial', rate: 2, r: 2.6, c: 20000, d: 'O máximo que dá para carregar nas mãos.' }
];
export const SLEDS = [
  { n: 'Trenó de criança', v: 0.5, c: 0 },
  { n: 'Trenó de carga', v: 1.5, c: 20 },
  { n: 'Trenó grande', v: 5, c: 250 },
  { n: 'Trenó de expedição', v: 15, c: 3000 },
  { n: 'Trenó polar', v: 50, c: 40000 }
];
export const VEHICLES = [
  {
    n: 'Moto de neve',
    rate: 1.5,
    cap: 15,
    r: 1.7,
    sp: 24,
    c: 2500,
    len: 3,
    w: 1.4,
    seat: [0, 1.5, 0.4],
    trk: 0.12,
    d: 'Rápida, com caçamba. Boa para explorar.'
  },
  {
    n: 'Trator limpa-neve',
    rate: 10,
    cap: 100,
    r: 3.2,
    sp: 12,
    c: 25000,
    len: 6.5,
    w: 3.6,
    seat: [0, 3.2, 0.7],
    trk: 0.3,
    d: 'Lâmina larga que empurra a neve para a caçamba.'
  },
  {
    n: 'Escavadeira de esteira',
    rate: 60,
    cap: 600,
    r: 5.5,
    sp: 8,
    c: 250000,
    len: 8,
    w: 3.8,
    seat: [-0.8, 4.5, -0.3],
    trk: 0.4,
    d: 'Cava fundo: abre poços de dezenas de metros.'
  },
  {
    n: 'Fresadora ártica',
    rate: 400,
    cap: 4000,
    r: 9,
    sp: 18,
    c: 2500000,
    len: 13,
    w: 4.6,
    seat: [0, 4.1, -3],
    trk: 0.5,
    d: 'Um caminhão com tambor giratório que mói a neve.'
  },
  {
    n: 'Draga de neve colossal',
    rate: 3000,
    cap: 30000,
    r: 22,
    sp: 10,
    c: 30000000,
    len: 34,
    w: 18,
    seat: [0, 15.5, -9.5],
    trk: 1.2,
    d: 'Abre trincheiras do tamanho de rios.'
  },
  {
    n: 'Dirigível aspirador',
    rate: 25000,
    cap: 300000,
    r: 55,
    sp: 70,
    c: 400000000,
    len: 60,
    w: 24,
    seat: [0, 2.1, -4],
    fly: 1,
    trk: 0,
    d: 'Voa e suga a neve por baixo. Espaço sobe, X desce.'
  },
  {
    n: 'Fortaleza-mineradora polar',
    rate: 200000,
    cap: 3000000,
    r: 130,
    sp: 28,
    c: 6000000000,
    len: 95,
    w: 60,
    seat: [0, 38, -35],
    trk: 2.5,
    d: 'Uma cidade sobre esteiras que devora montanhas de neve.'
  }
];
export const FLEET = [
  { n: 'Vizinhos com pás', k: 0.02, c: 35 },
  { n: 'Robôs escavadores', k: 0.12, c: 450 },
  { n: 'Tratores autônomos', k: 0.72, c: 6500 },
  { n: 'Enxame de drones', k: 4.3, c: 98000 },
  { n: 'Dragas automáticas', k: 26, c: 1500000 },
  { n: 'Comboio polar', k: 160, c: 22000000 },
  { n: 'Estação orbital de sucção', k: 930, c: 330000000 },
  { n: 'Engenho da primavera', k: 5600, c: 4900000000 },
  { n: 'Sol artificial', k: 34000, c: 74000000000 }
];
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
  motor: { c0: 40, g: 1.45, mult: 1.1, max: 60 },
  lines: { c0: 400, g: 15, mult: 2, max: 30 },
  boots: { c0: 90, g: 3, max: 5 },
  posto: { c0: 45, g: 2.5, max: 30 },
  fleetGrowth: 1.15, // cada unidade da mesma frota custa 15% a mais
  auto: 300,
  det: 5000,
  tele: 2e6
};
/**
 * Novo inverno (prestígio): recomeça o continente e ganha Cristais de Gelo, que aumentam
 * toda a renda para sempre. Cristais = floor(k · √(ganho na temporada / min)).
 */
export const PRESTIGE = { min: 4000000, k: 10, bonus: 0.1 };
/** Ganhos enquanto o jogo está fechado: a frota e a fábrica continuam, até um limite de horas. */
export const OFFLINE = { hours: 8, minSeconds: 60 };
