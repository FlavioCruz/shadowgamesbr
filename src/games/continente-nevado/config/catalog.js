/** Tudo o que pode ser comprado na loja, com preços e atributos. */
export const TOOLS = [
  { n: 'Mãos', rate: 0.05, r: 0.8, c: 0, d: 'Neve na luva. Devagar, mas é de graça.' },
  { n: 'Pá', rate: 0.15, r: 1, c: 20, d: 'Três vezes mais rápido que as mãos.' },
  { n: 'Pá larga', rate: 0.4, r: 1.4, c: 150, d: 'Lâmina larga, pazadas grandes.' },
  { n: 'Soprador de neve', rate: 1.2, r: 2, c: 1200, d: 'Suga a neve para o trenó.' },
  { n: 'Soprador industrial', rate: 3, r: 2.6, c: 7000, d: 'O máximo que dá para carregar nas mãos.' }
];
export const SLEDS = [
  { n: 'Trenó de criança', v: 0.5, c: 0 },
  { n: 'Trenó de carga', v: 1.5, c: 25 },
  { n: 'Trenó grande', v: 5, c: 180 },
  { n: 'Trenó de expedição', v: 15, c: 1000 },
  { n: 'Trenó polar', v: 50, c: 5000 }
];
export const VEHICLES = [
  {
    n: 'Moto de neve',
    rate: 4,
    cap: 40,
    r: 1.7,
    sp: 24,
    c: 3000,
    len: 3,
    w: 1.4,
    seat: [0, 1.5, 0.4],
    trk: 0.12,
    d: 'Rápida, com caçamba. Boa para explorar.'
  },
  {
    n: 'Trator limpa-neve',
    rate: 25,
    cap: 300,
    r: 3.2,
    sp: 12,
    c: 3e4,
    len: 6.5,
    w: 3.6,
    seat: [0, 3.2, 0.7],
    trk: 0.3,
    d: 'Lâmina larga que empurra a neve para a caçamba.'
  },
  {
    n: 'Escavadeira de esteira',
    rate: 150,
    cap: 2000,
    r: 5.5,
    sp: 8,
    c: 3e5,
    len: 8,
    w: 3.8,
    seat: [-0.8, 4.5, -0.3],
    trk: 0.4,
    d: 'Cava fundo: abre poços de dezenas de metros.'
  },
  {
    n: 'Fresadora ártica',
    rate: 1200,
    cap: 2e4,
    r: 9,
    sp: 18,
    c: 3e6,
    len: 13,
    w: 4.6,
    seat: [0, 4.1, -3],
    trk: 0.5,
    d: 'Um caminhão com tambor giratório que mói a neve.'
  },
  {
    n: 'Draga de neve colossal',
    rate: 1.2e4,
    cap: 3e5,
    r: 22,
    sp: 10,
    c: 4e7,
    len: 34,
    w: 18,
    seat: [0, 15.5, -9.5],
    trk: 1.2,
    d: 'Abre trincheiras do tamanho de rios.'
  },
  {
    n: 'Dirigível aspirador',
    rate: 1.5e5,
    cap: 5e6,
    r: 55,
    sp: 70,
    c: 6e8,
    len: 60,
    w: 24,
    seat: [0, 2.1, -4],
    fly: 1,
    trk: 0,
    d: 'Voa e suga a neve por baixo. Espaço sobe, X desce.'
  },
  {
    n: 'Fortaleza-mineradora polar',
    rate: 2e6,
    cap: 1e8,
    r: 130,
    sp: 28,
    c: 1.2e10,
    len: 95,
    w: 60,
    seat: [0, 38, -35],
    trk: 2.5,
    d: 'Uma cidade sobre esteiras que devora montanhas de neve.'
  }
];
export const FLEET = [
  { n: 'Vizinhos com pás', k: 0.05, c: 40 },
  { n: 'Robôs escavadores', k: 0.5, c: 600 },
  { n: 'Tratores autônomos', k: 6, c: 8000 },
  { n: 'Enxame de drones', k: 80, c: 1.2e5 },
  { n: 'Dragas automáticas', k: 1200, c: 2e6 },
  { n: 'Comboio polar', k: 2e4, c: 4e7 },
  { n: 'Estação orbital de sucção', k: 4e5, c: 1e9 },
  { n: 'Engenho da primavera', k: 1e7, c: 3e10 },
  { n: 'Sol artificial', k: 3e8, c: 1e12 }
];
export const DECORATIONS = [
  { n: 'Bola simples', v: 2, c: 0 },
  { n: 'Nariz de cenoura', v: 4, c: 60 },
  { n: 'Botões de carvão', v: 8, c: 450 },
  { n: 'Cachecol vermelho', v: 16, c: 3000 },
  { n: 'Cartola', v: 32, c: 2e4 },
  { n: 'Vassoura', v: 64, c: 1.4e5 },
  { n: 'Família de bonecos', v: 128, c: 1e6 },
  { n: 'Escultura de gelo', v: 256, c: 8e6 },
  { n: 'Coroa de ouro', v: 512, c: 7e7 },
  { n: 'Cristal brilhante', v: 1024, c: 7e8 }
];
