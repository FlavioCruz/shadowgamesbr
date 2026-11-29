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
    badge: 'Novo · 3D',
    description:
      'Um continente de 1.000 × 1.000 km enterrado na neve, em primeira pessoa. Comece com as mãos, dirija veículos cada vez maiores, monte uma frota e transforme tudo em bonecos de neve.',
    controls: 'Teclado e mouse ou toque',
    image: 'img/continente-nevado.jpg',
  },
  {
    slug: 'jardim-3d',
    title: 'Jardim Nevado 3D',
    badge: '3D',
    description:
      'Ande por morros, vales e um lago congelado, cave a neve com a mochila nas costas e transforme tudo em bonecos de neve para vender na banca.',
    controls: 'Teclado e mouse ou toque',
    image: 'img/jardim-3d.jpg',
  },
  {
    slug: 'jardim-2d',
    title: 'Jardim Nevado',
    badge: '2D',
    description:
      'A versão original, vista de cima: arraste sobre o jardim para limpar a neve, encha o depósito e deixe a máquina moldar os bonecos.',
    controls: 'Mouse ou toque',
    image: 'img/jardim-2d.jpg',
  },
];
