// Nome do site (aparece nos títulos, no topo da página inicial e no compartilhamento).
// Nos HTML ele entra pelo marcador {{SITE_NAME}}.
export const site = {
  name: 'shadowgames',
};

// Registro dos jogos do site.
// Cada item vira uma página (/<slug>/) no build e um cartão na página inicial.
// Para adicionar um jogo novo, veja a seção "Adicionando um novo jogo" no README.
export const games = [
  {
    slug: 'continente-nevado',
    title: 'Continente Nevado',
    badge: '3D',
    description:
      'Um continente de 1.000 × 1.000 km enterrado na neve, em primeira pessoa. Comece com as mãos, dirija veículos cada vez maiores, monte uma frota e transforme tudo em bonecos de neve. Jogue sem fim ou nível por nível.',
    controls: 'Teclado e mouse ou toque',
    image: 'img/continente-nevado.jpg',
  }
];
