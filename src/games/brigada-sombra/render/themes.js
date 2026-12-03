/**
 * As cores de cada lugar: céu (degradê), camadas de fundo (silhuetas com parallax), blocos, plataformas
 * e o brilho do ácido. E o resto do visual: o material dos blocos (painel, metal enferrujado, arenito,
 * casco alienígena, concreto, rocha, metal da base), a cor do que brilha, a escuridão do lugar (0 = dia
 * claro; as luzes do mapa e dos tiros abrem a escuridão), a correção de cor, o clima (poeira, brasas,
 * chuva, esporos, pingos, partículas de holograma), a névoa e as decorações em cima dos blocos.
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
    stars: false,
    material: 'panel', glow: '#4fd0ff', dark: 0.42, ambient: '#06142a', grade: 'rgba(40,120,200,0.10)', weather: 'holo', fog: 'rgba(40,120,200,0.10)', deco: ['lamp', 'vent', 'cable']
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
    stars: false,
    material: 'rust', glow: '#ff9a3a', dark: 0.5, ambient: '#1a0d05', grade: 'rgba(255,140,60,0.10)', weather: 'embers', fog: 'rgba(120,70,40,0.16)', deco: ['pipe', 'lamp', 'barrel', 'sign']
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
    stars: false,
    material: 'sandstone', glow: '#ffd27a', dark: 0, ambient: '#3a1a0a', grade: 'rgba(255,170,90,0.10)', weather: 'dust', fog: 'rgba(240,170,110,0.18)', deco: ['grass', 'pebbles', 'bones', 'cactus']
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
    stars: true,
    material: 'alien', glow: '#c35cff', dark: 0.55, ambient: '#0d0418', grade: 'rgba(160,60,220,0.12)', weather: 'motes', fog: 'rgba(120,40,180,0.14)', deco: ['pod', 'vein', 'spike']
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
    stars: true,
    material: 'concrete', glow: '#ffb03a', dark: 0.5, ambient: '#050a1c', grade: 'rgba(60,90,180,0.10)', weather: 'rain', fog: 'rgba(60,80,140,0.14)', deco: ['lamp', 'crate', 'sign', 'cable']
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
    stars: false,
    material: 'rock', glow: '#5ff2ff', dark: 0.66, ambient: '#02060c', grade: 'rgba(40,160,200,0.08)', weather: 'drip', fog: 'rgba(30,70,90,0.16)', deco: ['crystal', 'pebbles', 'lamp', 'beam']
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
    stars: false,
    material: 'basemetal', glow: '#ff5a3a', dark: 0.55, ambient: '#140504', grade: 'rgba(200,60,40,0.12)', weather: 'embers', fog: 'rgba(120,40,30,0.15)', deco: ['lamp', 'pipe', 'sign', 'vent']
  }
};
export const themeOf = id => THEMES[id] || THEMES.simulador;
