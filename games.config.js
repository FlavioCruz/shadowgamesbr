// Nome do site (aparece nos títulos, no topo da página inicial e no compartilhamento).
// Nos HTML ele entra pelo marcador {{SITE_NAME}}.
export const site = {
  name: 'shadowgames',
};

// Categorias da página inicial (na ordem em que aparecem). Cada jogo diz a sua em `category`.
export const categories = [
  {
    id: 'mundo-aberto',
    name: 'Mundo aberto',
    text: 'Uma cidade de verdade para explorar como quiser: a pé, de carro, de dia ou de noite.',
  },
  {
    id: 'incrementais',
    name: 'Incrementais',
    text: 'Comece com quase nada e vá crescendo: cada compra deixa você mais rápido, até virar uma indústria. O progresso fica salvo.',
  },
  {
    id: 'exploracao',
    name: 'Exploração',
    text: 'Saia pelo mapa em 3D atrás de recursos, junte o que encontrar e fabrique um equipamento melhor a cada viagem.',
  },
  {
    id: 'acao',
    name: 'Ação',
    text: 'Combate em tempo real: escolha o seu estilo, suba de nível e jogue a história, contra bots ou com os amigos.',
  },
  {
    id: 'estrategia',
    name: 'Construção e defesa',
    text: 'Planeje, construa e aguente: o que você levanta de dia é o que segura a noite.',
  },
  {
    id: 'quebra-cabeca',
    name: 'Quebra-cabeça',
    text: 'Pense antes de agir: poucas jogadas, um jeito certo e a física decide se deu.',
  },
  {
    id: 'corrida',
    name: 'Corrida',
    text: 'Acelere, freie na hora certa e bata o tempo: contra rivais, contra o relógio ou contra os amigos.',
  },
  {
    id: 'naves',
    name: 'Naves de fliperama',
    text: 'Partidas rápidas no estilo dos fliperamas clássicos, com os mesmos caças, power-ups e recordes.',
  },
];

// Registro dos jogos do site.
// Cada item vira uma página (/<slug>/) no build e um cartão na página inicial.
// `version` é a versão do jogo (cada jogo tem a sua, com o próprio CHANGELOG em src/games/<slug>/);
// a versão do site é a do package.json. Nos HTML ela entra pelo marcador {{VERSION:<slug>}}.
// Para adicionar um jogo novo, veja a seção "Adicionar um novo jogo" no README.
export const games = [
  {
    slug: 'a-invicta',
    version: '0.25.0',
    category: 'mundo-aberto',
    title: 'A Invicta',
    badge: '3D',
    description:
      'O Porto em 3D, rua a rua, feito a partir do OpenStreetMap: a Ribeira, os Clérigos, a Sé e os dois tabuleiros da Ponte Luiz I. Ande a pé, pegue um carro estacionado e dirija pelas ladeiras de paralelepípedo, de dia e de noite.',
    controls: 'Teclado e mouse',
    image: 'img/a-invicta.jpg',
  },
  {
    slug: 'cidade-maravilhosa',
    version: '0.23.0',
    category: 'mundo-aberto',
    title: 'Cidade Maravilhosa',
    badge: '3D',
    description:
      'O Rio de Janeiro em 3D, rua a rua, feito a partir dos mapas abertos: a cidade inteira, da Zona Norte e do Centro à Zona Sul, à Barra e à Zona Oeste, mais Niterói e São Gonçalo, do Maracanã e da Penha a Copacabana, Ipanema, o Leblon, o Recreio e Icaraí, com o Cristo Redentor no Corcovado, a ponte Rio–Niterói, os Arcos da Lapa, o MAC, as favelas, os estádios e o casario antigo. Ande a pé, pegue um carro e dirija pelas ruas de verdade, de dia e de noite.',
    controls: 'Teclado e mouse',
    image: 'img/cidade-maravilhosa.jpg',
  },
  {
    slug: 'continente-nevado',
    version: '2.8.0',
    category: 'incrementais',
    title: 'Continente Nevado',
    badge: '3D',
    description:
      'Um continente de 1.000 × 1.000 km enterrado na neve, em primeira pessoa. Comece com as mãos, dirija veículos cada vez maiores, monte uma frota e transforme tudo em bonecos de neve. Jogue sem fim ou nível por nível.',
    controls: 'Teclado e mouse ou toque',
    image: 'img/continente-nevado.jpg',
  },
  {
    slug: 'lasca-a-lasca',
    version: '0.3.0',
    category: 'incrementais',
    title: 'Lasca a Lasca',
    badge: '3D',
    description:
      'Uma floresta inteira e uma fábrica de palitos de dente, em primeira pessoa. Comece arrancando lascas com a mão, compre ferramentas e motosserras e termine com veículos que arrancam várias árvores de uma vez.',
    controls: 'Teclado e mouse ou toque',
    image: 'img/lasca-a-lasca.jpg',
  },
  {
    slug: 'bota-abaixo',
    version: '0.1.1',
    category: 'incrementais',
    title: 'Bota-Abaixo',
    badge: '3D',
    description:
      'Ponha abaixo todas as construções do planeta Terra. Comece com uma marreta na sua rua, compre britadeira, bola de demolição, dinamite e implosão, contrate equipes que demolem sozinhas e veja o mapa-múndi ficar cinza: o bairro, a cidade, o Brasil, os continentes e, por fim, a Antártida.',
    controls: 'Mouse ou toque',
    image: 'img/bota-abaixo.jpg',
  },
  {
    slug: 'fratura',
    version: '0.2.0',
    category: 'exploracao',
    title: 'Fratura',
    badge: '3D',
    description:
      'Mineração manual numa lua de poeira, em primeira pessoa: segure a carga do laser na faixa certa até a rocha rachar, colete os fragmentos, refine pela pureza e fabrique o seu equipamento.',
    controls: 'Teclado e mouse ou toque',
    image: 'img/fratura.jpg',
  },
  {
    slug: 'brigada-sombra',
    version: '0.2.0',
    category: 'acao',
    title: 'Brigada Sombra',
    badge: '2D',
    description:
      'Tiroteio de plataforma em 2D com a mira no mouse. Cinco classes, três kits por classe e 50 níveis de especialização que liberam armas melhores. Jogue a campanha contra os Xarn, contra bots ou com os amigos numa sala.',
    controls: 'Teclado e mouse, controle ou toque',
    image: 'img/brigada-sombra.jpg',
  },
  {
    slug: 'ruina-arcana',
    version: '0.5.0',
    category: 'acao',
    title: 'Ruína Arcana',
    badge: '3D',
    description:
      'Bruxaria medieval em 3D com destruição quase total: queime, corte, inunde e derrube um mundo feito de blocos. Cinco escolas de magia de Novato a Mestre, uma história contra ladrões, cavaleiros e bruxos, arenas contra bots e multijogador.',
    controls: 'Teclado e mouse, controle ou toque',
    image: 'img/ruina-arcana.jpg'
  },
  {
    slug: 'bordada',
    version: '0.1.0',
    category: 'acao',
    title: 'Bordada',
    badge: '3D',
    description:
      'Batalhas navais com navios de blocos: as balas abrem rombos de verdade, o porão alaga, mastros caem e o paiol explode. Vento, quatro munições, abordagem, uma campanha de corsário com estaleiro, batalha rápida e multijogador em dois times.',
    controls: 'Teclado e mouse, controle ou toque',
    image: 'img/bordada.jpg'
  },
  {
    slug: 'fortim',
    version: '0.1.0',
    category: 'estrategia',
    title: 'Fortim',
    badge: '3D',
    description:
      'Construa de dia, defenda à noite. Junte madeira, pedra e ferro, levante muralhas, portões e balistas em volta do Coração e aguente os Ocos que saem das fendas. Tudo é feito de blocos: paredes racham, madeira pega fogo e o que fica sem apoio desaba. Sozinho ou com até 4 amigos.',
    controls: 'Teclado e mouse, controle ou toque',
    image: 'img/fortim.jpg'
  },
  {
    slug: 'implosao',
    version: '0.1.2',
    category: 'quebra-cabeca',
    title: 'Implosão',
    badge: '3D',
    description:
      'Quebra-cabeça de demolição: com poucas cargas e o atraso certo de cada uma, derrube o prédio de blocos dentro da área marcada sem arranhar os vizinhos. O que perde o apoio cai, tomba e vira entulho. Chaminés, caixas-d’água, prédios e um arranha-céu.',
    controls: 'Mouse ou toque',
    image: 'img/implosao.jpg'
  },
  {
    slug: 'rali-de-terra',
    version: '0.2.0',
    category: 'corrida',
    title: 'Rali de Terra',
    badge: '3D',
    description:
      'Rali em estradas de terra: a lama afunda e guarda os sulcos, o cascalho e a terra solta põem o carro de lado, riachos e lombadas viram salto. Quatro carros com suspensão de verdade que batem uns nos outros, trilha sonora própria, campeonato de seis etapas, contra o relógio com o fantasma do recorde, corrida rápida e multijogador.',
    controls: 'Teclado, controle ou toque',
    image: 'img/rali-de-terra.jpg'
  },
  {
    slug: 'patrulha-do-canion',
    version: '0.3.1',
    category: 'naves',
    title: 'Patrulha do Cânion',
    badge: 'Arcade',
    description:
      'No estilo River Raid: voe pela fenda de um asteroide, desvie das paredes, abata piratas e Xarn, reabasteça nos tanques e fure as barreiras piratas.',
    controls: 'Teclado, controle ou toque',
    image: 'img/patrulha-do-canion.jpg',
  },
  {
    slug: 'cinturao-perdido',
    version: '0.3.1',
    category: 'naves',
    title: 'Cinturão Perdido',
    badge: 'Arcade',
    description:
      'No estilo Asteroids: gire, acelere e atire num cinturão de rochas que se partem em pedaços, enquanto piratas e caçadores Xarn vêm atrás de você.',
    controls: 'Teclado, controle ou toque',
    image: 'img/cinturao-perdido.jpg',
  },
  {
    slug: 'invasao-xarn',
    version: '0.4.0',
    category: 'naves',
    title: 'Invasão Xarn',
    badge: 'Arcade',
    description:
      'No estilo dos invasores do espaço: a frota Xarn desce em formação. Segure a linha atrás das rochas e não deixe o saqueador pirata escapar.',
    controls: 'Teclado, controle ou toque',
    image: 'img/invasao-xarn.jpg',
  },
];

/** Os outros jogos da mesma categoria (para "Jogos parecidos"). */
export const similarGames = (slug) => {
  const game = games.find((g) => g.slug === slug);
  return game ? games.filter((g) => g.category === game.category && g.slug !== slug) : [];
};

/** Versão de um jogo pelo slug ('dev' se não estiver registrado). */
export const gameVersion = (slug) => games.find((g) => g.slug === slug)?.version ?? 'dev';
