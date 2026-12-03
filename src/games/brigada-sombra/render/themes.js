/**
 * As cores de cada lugar: céu (degradê), camadas de fundo (silhuetas com parallax), blocos, plataformas
 * e o brilho do ácido.
 */
export const THEMES = {
  simulador: {
    sky: ['#0b1626', '#12263b'],
    far: '#0f2236',
    near: '#15304a',
    grid: 'rgba(90,200,255,0.06)',
    rock: '#1d3a55',
    rockDark: '#132a40',
    top: '#4fd0ff',
    plat: '#5ad3ff',
    platDark: '#1f5c78',
    shape: 'blocks',
    stars: false
  },
  refinaria: {
    sky: ['#1b1410', '#3a2414'],
    far: '#2a1b12',
    near: '#3a2617',
    rock: '#4a3a30',
    rockDark: '#30251f',
    top: '#e08a3a',
    plat: '#c9a26b',
    platDark: '#6b4f33',
    shape: 'factory',
    stars: false
  },
  canion: {
    sky: ['#f2a65a', '#f7d9a0'],
    far: '#c46a43',
    near: '#a24d31',
    rock: '#9c4a2e',
    rockDark: '#6e3020',
    top: '#e3a05e',
    plat: '#d9b07a',
    platDark: '#7a5233',
    shape: 'mesas',
    stars: false
  },
  nave: {
    sky: ['#0d0716', '#1e0f2e'],
    far: '#1a0f28',
    near: '#26153a',
    rock: '#2d1d44',
    rockDark: '#1b1129',
    top: '#c35cff',
    plat: '#d77bff',
    platDark: '#5a2d7a',
    shape: 'ribs',
    stars: true
  },
  colonia: {
    sky: ['#070b1a', '#1a2246'],
    far: '#151b36',
    near: '#1e2547',
    rock: '#3a3f55',
    rockDark: '#252a3c',
    top: '#ffb03a',
    plat: '#c9b08a',
    platDark: '#5a4a35',
    shape: 'city',
    stars: true
  },
  minas: {
    sky: ['#06090f', '#101a26'],
    far: '#0c141e',
    near: '#122030',
    rock: '#2b3542',
    rockDark: '#1a222c',
    top: '#5ff2ff',
    plat: '#8a7a5a',
    platDark: '#3f3626',
    shape: 'cave',
    stars: false
  },
  base: {
    sky: ['#140c0a', '#2a1610'],
    far: '#22130e',
    near: '#2f1b13',
    rock: '#4a3328',
    rockDark: '#2e1f18',
    top: '#ff7a4a',
    plat: '#b08a5a',
    platDark: '#5a4028',
    shape: 'factory',
    stars: false
  }
};
export const themeOf = id => THEMES[id] || THEMES.simulador;
