// Nome do site (aparece nos títulos, no topo da página inicial e no compartilhamento).
// Nos HTML ele entra pelo marcador {{SITE_NAME}}.
export const site = {
  name: 'shadowgames',
};

// Registro dos jogos do site.
// Cada item vira uma página (/<slug>/) no build e um cartão na página inicial.
// `version` é a versão do jogo (cada jogo tem a sua, com o próprio CHANGELOG em src/games/<slug>/);
// a versão do site é a do package.json. Nos HTML ela entra pelo marcador {{VERSION:<slug>}}.
// Para adicionar um jogo novo, veja a seção "Adicionar um novo jogo" no README.
export const games = [
  {
    slug: 'continente-nevado',
    version: '2.6.0',
    title: 'Continente Nevado',
    badge: '3D',
    description:
      'Um continente de 1.000 × 1.000 km enterrado na neve, em primeira pessoa. Comece com as mãos, dirija veículos cada vez maiores, monte uma frota e transforme tudo em bonecos de neve. Jogue sem fim ou nível por nível.',
    controls: 'Teclado e mouse ou toque',
    image: 'img/continente-nevado.jpg',
  },
  {
    slug: 'patrulha-do-canion',
    version: '0.1.0',
    title: 'Patrulha do Cânion',
    badge: 'Arcade',
    description:
      'No estilo River Raid: voe pela fenda de um asteroide, desvie das paredes, abata piratas e Vandull, reabasteça nos tanques e fure as barreiras piratas.',
    controls: 'Teclado, controle ou toque',
    image: 'img/patrulha-do-canion.jpg',
  },
  {
    slug: 'cinturao-perdido',
    version: '0.1.0',
    title: 'Cinturão Perdido',
    badge: 'Arcade',
    description:
      'No estilo Asteroids: gire, acelere e atire num cinturão de rochas que se partem em pedaços, enquanto piratas e caçadores Vandull vêm atrás de você.',
    controls: 'Teclado, controle ou toque',
    image: 'img/cinturao-perdido.jpg',
  },
  {
    slug: 'invasao-vandull',
    version: '0.1.0',
    title: 'Invasão Vandull',
    badge: 'Arcade',
    description:
      'No estilo dos invasores do espaço: a frota Vandull desce em formação. Segure a linha atrás das rochas e não deixe o saqueador pirata escapar.',
    controls: 'Teclado, controle ou toque',
    image: 'img/invasao-vandull.jpg',
  },
];

/** Versão de um jogo pelo slug ('dev' se não estiver registrado). */
export const gameVersion = (slug) => games.find((g) => g.slug === slug)?.version ?? 'dev';
