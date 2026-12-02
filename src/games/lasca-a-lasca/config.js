/**
 * Tudo o que pode ser comprado em Lasca a Lasca, com preços e atributos, e os números do mundo.
 * Madeira em kg; cada kg vira PALITOS_PER_KG palitos na fábrica.
 */
import { localize } from './i18n.js';

export const PALITOS_PER_KG = 10000; // um palito tem ~0,1 g

/* ---------- a pé: ferramentas (rate = kg/s arrancados; reach = alcance em m; kind = como se usa) ---------- */
export const TOOLS = [
  { id: 'maos', n: 'Mãos', rate: 0.015, reach: 2.2, c: 0, kind: 'rip', d: 'Arranca lascas da casca com os dedos.' },
  { id: 'canivete', n: 'Canivete', rate: 0.04, reach: 2.2, c: 2, kind: 'stab', d: 'Uma lâmina pequena tira lascas finas.' },
  { id: 'formao', n: 'Formão e martelo', rate: 0.1, reach: 2.2, c: 15, kind: 'stab', d: 'Bate e tira lascas grossas.' },
  { id: 'machadinha', n: 'Machadinha', rate: 0.25, reach: 2.4, c: 80, kind: 'swing', d: 'Golpes curtos e rápidos.' },
  { id: 'machado', n: 'Machado de lenhador', rate: 0.6, reach: 2.6, c: 350, kind: 'swing', d: 'O clássico: cada golpe arranca um naco.' },
  { id: 'serrote', n: 'Serrote', rate: 1.5, reach: 2.6, c: 1500, kind: 'saw', d: 'Corta fundo, sem parar.' },
  { id: 'motosserra', n: 'Motosserra', rate: 4, reach: 2.8, c: 6000, kind: 'buzz', d: 'Derruba uma árvore em um minuto.' },
  { id: 'motosserraPro', n: 'Motosserra profissional', rate: 12, reach: 3, c: 60000, kind: 'buzz', d: 'Sabre longo e corrente reforçada.' },
  { id: 'serraDupla', n: 'Serra de corrente dupla', rate: 35, reach: 3.2, c: 350000, kind: 'buzz', d: 'Duas correntes girando ao mesmo tempo.' }
];
/* Força: as mãos, as ferramentas e a garra dos veículos arrancam `mult` vezes mais rápido por nível (sem teto). */
export const STRENGTH = { mult: 1.25, c0: 10, g: 2.2 };

/* ---------- carga a pé (kg) e o Reforço, que aumenta a carga a pé e a caçamba dos veículos ---------- */
export const BAGS = [
  { id: 'bolso', n: 'Bolso', cap: 0.3, c: 0 },
  { id: 'sacola', n: 'Sacola de pano', cap: 1.5, c: 5 },
  { id: 'cesto', n: 'Cesto nas costas', cap: 6, c: 40 },
  { id: 'carrinho', n: 'Carrinho de mão', cap: 25, c: 250 },
  { id: 'carroca', n: 'Carroça de puxar', cap: 100, c: 2500 },
  { id: 'reboque', n: 'Reboque de mão', cap: 400, c: 25000 }
];
export const REINFORCE = { mult: 1.4, c0: 15, g: 2.3 };

/*
 * ---------- veículos: arrancam a árvore inteira ----------
 * cap = carga (kg); speed = m/s; pull = s para arrancar; radius = alcance da garra; many = quantas
 * árvores por vez (todas dentro do raio, até esse número).
 */
export const VEHICLES = [
  { id: 'trator', n: 'Trator com guincho', cap: 1500, speed: 9, pull: 3, radius: 5, many: 1, c: 900000, d: 'Engata o cabo e puxa a árvore pela raiz.' },
  { id: 'arrancadora', n: 'Arrancadora florestal', cap: 6000, speed: 11, pull: 1.2, radius: 6, many: 1, c: 40000000, d: 'Uma garra que arranca e empilha em segundos.' },
  { id: 'cortadeira', n: 'Cortadeira múltipla', cap: 30000, speed: 10, pull: 1.6, radius: 8, many: 6, c: 800000000, d: 'Pega várias árvores de uma vez com o disco gigante.' }
];

/* ---------- fábrica ---------- */
export const FACTORY = {
  base: 0.08, // kg/s que a fábrica transforma em palitos sem melhorias
  machine: { mult: 1.12, c0: 10, g: 1.42 }, // Máquina mais rápida: sem teto
  lines: { mult: 2, c0: 200, g: 12 }, // Nova linha de produção: dobra
  rawSale: 0.5, // madeira vendida crua vale metade do palito simples
  autoSeller: 150
};
/* tipos de palito: cada um vale o dobro do anterior (depois do último: ✦1, ✦2…) */
export const PALITOS = [
  { n: 'Palito simples', price: 0.001, c: 0 },
  { n: 'Palito de ponta dupla', price: 0.002, c: 40 },
  { n: 'Palito envernizado', price: 0.004, c: 500 },
  { n: 'Palito de festa', price: 0.008, c: 8000 },
  { n: 'Palito de bambu', price: 0.016, c: 120000 },
  { n: 'Palito sabor menta', price: 0.032, c: 2000000 },
  { n: 'Palito de luxo com estojo', price: 0.064, c: 35000000 }
];
export const PALITO_EXTRA = { mult: 2, g: 20 };

/* ---------- mundo ---------- */
export const WORLD = {
  radius: 420, // a floresta vai até aqui
  clearing: 22, // clareira da fábrica (sem árvores)
  flatten: 36, // terreno plano em volta da fábrica
  cell: 6.5, // uma árvore (no máximo) por célula desta grade
  seed: 7
};
export const FACTORY_SPOT = { x: 0, z: 0, deposit: 13, radius: 8 };
export const SPAWN = { x: 0, z: 18.8, yaw: Math.PI }; // de costas para a fábrica, olhando para a floresta
/* as primeiras árvores, logo na frente de onde se começa (dá para arrancar a primeira lasca sem andar) */
export const STARTERS = [
  [0.2, 21, 'pinheiro'],
  [-3.2, 23.5, 'pinheiro'],
  [3.6, 24.2, 'carvalho']
];
/* espécies: wood = kg de uma árvore adulta (vezes o tamanho³); r = raio do tronco */
export const SPECIES = {
  pinheiro: { n: 'Pinheiro', wood: 300, r: 0.35, height: 8, weight: 5 },
  eucalipto: { n: 'Eucalipto', wood: 600, r: 0.32, height: 12, weight: 3 },
  carvalho: { n: 'Carvalho', wood: 1400, r: 0.6, height: 9, weight: 2 }
};
export const REGROW = { stump: 90, grow: 120 }; // s como toco, s crescendo até adulta

/* ---------- jogador ---------- */
export const PLAYER = { walk: 5, run: 8.5, jump: 5.2, gravity: 16, eye: 1.65, radius: 0.35 };
export const OFFLINE = { hours: 8 };

/* nomes e descrições no idioma da página */
localize(TOOLS);
localize(BAGS);
localize(VEHICLES);
localize(PALITOS);
localize(SPECIES);
