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
  lines: { mult: 2, c0: 200, g: 11 }, // Nova linha de produção: dobra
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

/*
 * ---------- ajudantes: lenhadores que andam pela floresta, cortam e levam a madeira ao funil ----------
 * rate = kg/s cortando; bag = kg que levam por viagem; speed = m/s andando; kind = como usam a ferramenta
 * (o mesmo jeito das mãos do jogador); shirt e hat = cores do boneco. Até HELPER_MAX de cada tipo; cada um
 * a mais custa HELPER_GROWTH vezes o anterior. O Treino da equipe deixa todos mais rápidos (sem teto).
 */
export const HELPERS = [
  { id: 'aprendiz', n: 'Aprendiz com canivete', rate: 0.04, bag: 0.5, speed: 2.4, c: 25, kind: 'stab', shirt: 0x6fa8dc, hat: 0x3d6e9c, d: 'Tira lascas pequenas e leva no bolso.' },
  { id: 'lenhador', n: 'Lenhador com machado', rate: 0.45, bag: 6, speed: 2.8, c: 700, kind: 'swing', shirt: 0xc0392b, hat: 0x7d2219, d: 'Camisa xadrez, machado e um cesto nas costas.' },
  { id: 'serrador', n: 'Serrador', rate: 1.6, bag: 30, speed: 3, c: 9000, kind: 'saw', shirt: 0xe67e22, hat: 0x8a4a12, d: 'Serra o tronco e leva um fardo de toras.' },
  { id: 'motosserrista', n: 'Motosserrista', rate: 6, bag: 120, speed: 3.2, c: 150000, kind: 'buzz', shirt: 0xf1c40f, hat: 0xe5483d, d: 'Capacete, protetor de ouvido e uma motosserra.' },
  { id: 'mestre', n: 'Mestre lenhador', rate: 25, bag: 600, speed: 3.6, c: 3500000, kind: 'buzz', shirt: 0x2c3e50, hat: 0xffd166, d: 'Derruba e carrega como uma equipe inteira.' }
];
export const HELPER_MAX = 5;
export const HELPER_GROWTH = 1.7;
export const TRAINING = { mult: 1.25, c0: 250, g: 2.6 };
/* a Força e o Reforço do jogador valem para os ajudantes pela metade (em níveis) */
export const HELPER_SHARE = { strength: 0.5, reinforce: 0.5 };
/* o vai e vem: s descarregando no funil, m de ida até as árvores (média, para a conta com o jogo fechado),
   onde descarregam (na frente do funil) e até onde vão buscar árvore (m da fábrica) */
export const CREW = { unload: 1.5, distance: 45, hopper: { x: 4.2, z: 10.4 }, search: [40, 90, 160], maxFromFactory: 220 };

/* ---------- reflorestamento: recomeça a floresta e ganha Sementes douradas (cada uma +10% de renda) ---------- */
export const REFOREST = { unit: 1e6, perSeed: 0.1 }; // sementes = raiz cúbica do que ganhou na rodada / unit

/* ---------- árvores douradas: raras; derrubar uma paga GOLDEN.seconds da fábrica no máximo (pelo menos min) ---------- */
export const GOLDEN = { chance: 0.012, seconds: 90, min: 25 };

/*
 * ---------- conquistas: cada uma dá +2% de renda para sempre ----------
 * stat = contador das estatísticas (meta.stats) que precisa chegar em `at`; ou have = o que precisa ter agora.
 * Descrições com {money} ou {n} são preenchidas na tela.
 */
export const ACHIEVEMENT_BONUS = 0.02;
export const ACHIEVEMENTS = [
  { id: 'lasca', n: 'Primeira lasca', d: 'Arranque a primeira lasca de madeira.', stat: 'ripped', at: 0.001 },
  { id: 'arvore', n: 'Madeira!', d: 'Derrube a primeira árvore.', stat: 'trees', at: 1 },
  { id: 'clareira', n: 'Clareira aberta', d: 'Derrube {n} árvores.', stat: 'trees', at: 50 },
  { id: 'maoPesada', n: 'Mão pesada', d: 'Derrube {n} árvores.', stat: 'trees', at: 500 },
  { id: 'florestaVolta', n: 'A floresta sempre volta', d: 'Derrube {n} árvores.', stat: 'trees', at: 5000 },
  { id: 'motor', n: 'Ronco de motor', d: 'Compre a motosserra.', have: 'chainsaw' },
  { id: 'raiz', n: 'Pela raiz', d: 'Compre o primeiro veículo.', have: 'vehicle' },
  { id: 'vendedor', n: 'Negócio próprio', d: 'Contrate o vendedor automático.', have: 'auto' },
  { id: 'luxo', n: 'Requinte', d: 'Fabrique o palito de luxo com estojo.', have: 'luxury' },
  { id: 'milhaoPalitos', n: 'Um milhão de palitos', d: 'Fabrique {n} palitos.', stat: 'palitos', at: 1e6 },
  { id: 'bilhaoPalitos', n: 'Palito para o mundo inteiro', d: 'Fabrique {n} palitos.', stat: 'palitos', at: 1e9 },
  { id: 'milhar', n: 'Primeiro milhar', d: 'Ganhe {money} no total.', stat: 'earned', at: 1e3 },
  { id: 'milhao', n: 'Milionário da madeira', d: 'Ganhe {money} no total.', stat: 'earned', at: 1e6 },
  { id: 'bilhao', n: 'Barão do palito', d: 'Ganhe {money} no total.', stat: 'earned', at: 1e9 },
  { id: 'dourada', n: 'Brilho na mata', d: 'Derrube uma árvore dourada.', stat: 'golden', at: 1 },
  { id: 'cacador', n: 'Caçador de ouro', d: 'Derrube {n} árvores douradas.', stat: 'golden', at: 10 },
  { id: 'contratando', n: 'Contratando', d: 'Contrate o primeiro ajudante.', have: 'helper' },
  { id: 'equipe', n: 'Equipe completa', d: 'Tenha {n} ajudantes trabalhando.', have: 'crew', at: 15 },
  { id: 'ciclo', n: 'Ciclo da floresta', d: 'Reflorestar pela primeira vez.', stat: 'reforests', at: 1 },
  { id: 'guardiao', n: 'Guardião da floresta', d: 'Reflorestar {n} vezes.', stat: 'reforests', at: 5 }
];

/*
 * ---------- metas: uma de cada vez, com prêmio em dinheiro ----------
 * stat = contador (conta a partir do começo da meta); have = o que precisa ter (como nas conquistas).
 * prize = dinheiro fixo, ou seconds = tantos segundos da renda do momento (o que for maior).
 * Depois da última, as metas sem fim (ENDLESS_GOALS) se repetem, cada vez maiores.
 */
export const GOALS = [
  { n: 'Arranque {kg} de madeira', stat: 'ripped', at: 0.1, prize: 1 },
  { n: 'Leve {kg} de madeira ao funil', stat: 'deposited', at: 0.3, prize: 2 },
  { n: 'Compre o canivete', have: 'tool', at: 1, prize: 3 },
  { n: 'Compre a sacola de pano', have: 'bag', at: 1, prize: 4 },
  { n: 'Contrate um ajudante', have: 'helper', prize: 10 },
  { n: 'Compre o formão e martelo', have: 'tool', at: 2, prize: 15 },
  { n: 'Contrate o vendedor automático', have: 'auto', prize: 30, seconds: 30 },
  { n: 'Tenha {n} ajudantes', have: 'crew', at: 3, prize: 40, seconds: 60 },
  { n: 'Compre o machado de lenhador', have: 'tool', at: 4, prize: 80, seconds: 60 },
  { n: 'Derrube uma árvore', stat: 'trees', at: 1, prize: 120, seconds: 90 },
  { n: 'Tenha {n} linhas de produção', have: 'lines', at: 2, prize: 200, seconds: 90 },
  { n: 'Contrate um lenhador com machado', have: 'helperType', at: 1, prize: 300, seconds: 90 },
  { n: 'Compre a motosserra', have: 'tool', at: 6, prize: 1000, seconds: 120 },
  { n: 'Derrube {n} árvores', stat: 'trees', at: 10, prize: 1500, seconds: 120 },
  { n: 'Derrube uma árvore dourada', stat: 'golden', at: 1, prize: 2000, seconds: 120 },
  { n: 'Compre um veículo', have: 'vehicle', prize: 5000, seconds: 180 },
  { n: 'Tenha {n} ajudantes', have: 'crew', at: 10, prize: 10000, seconds: 180 },
  { n: 'Reflorestar (na aba Reflorestar da loja)', stat: 'reforests', at: 1, prize: 100, seconds: 60 }
];
export const ENDLESS_GOALS = [
  { n: 'Derrube {n} árvores', stat: 'trees', at: 20, grow: 10, prize: 100, seconds: 150 },
  { n: 'Fabrique {n} palitos', stat: 'palitos', factorySeconds: 240, prize: 100, seconds: 150 },
  { n: 'Derrube uma árvore dourada', stat: 'golden', at: 1, prize: 100, seconds: 240 }
];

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
localize(HELPERS);
localize(ACHIEVEMENTS, ['n']); // as descrições têm {n} ou {money}: a tela traduz e preenche
