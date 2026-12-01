/**
 * Desenhos vetoriais das naves (dados puros, sem canvas): os caças do jogador, os Vandull e os Piratas.
 * Desenhos próprios, só inspirados na silhueta e no papel de naves famosas de Star Citizen.
 *
 * Coordenadas em unidades da nave: o nariz aponta para y = -1 e a nave cabe em [-1, 1]; quem desenha
 * multiplica pelo raio. Cada parte é um polígono com preenchimento (e contorno, se tiver `line`).
 *   engines: [x, y, tamanho] dos bocais (a chama sai para +y)
 *   guns:    [x, y, desvio do ângulo] dos canhões (de onde saem os tiros)
 */

/** Polígono simétrico a partir do lado direito (x ≥ 0, do nariz para a cauda). */
function mirror(rightSide) {
  const leftSide = rightSide
    .filter(([x]) => x !== 0)
    .reverse()
    .map(([x, y]) => [-x, y]);
  return [...rightSide, ...leftSide];
}
/** O mesmo polígono dos dois lados (asas, motores laterais). */
const pair = (points, fill, line) => [
  { points, fill, line },
  { points: points.map(([x, y]) => [-x, y]), fill, line }
];
export function circle(cx, cy, radius, sides = 12) {
  return Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2;
    return [cx + Math.cos(a) * radius, cy + Math.sin(a) * radius];
  });
}

/* ---------- caças do jogador (UEE): cinza-claro, vidro ciano, brilho azul ---------- */
const PLAYER_FLAME = ['#e9fbff', '#38b6ff'];

/** Caça leve e equilibrado: asas largas com canhões nas pontas e dois motores (inspirado no Gladius). */
const gladio = {
  id: 'gladio',
  glow: '#38d7ff',
  line: '#d9f6ff',
  flame: PLAYER_FLAME,
  parts: [
    ...pair([[0.2, -0.08], [0.84, 0.16], [0.97, 0.36], [0.9, 0.52], [0.26, 0.52]], '#6f7e98'),
    ...pair([[0.82, -0.3], [0.93, -0.3], [0.95, 0.46], [0.8, 0.46]], '#c9d3e3'),
    { points: mirror([[0, -1], [0.13, -0.78], [0.2, -0.4], [0.25, 0.1], [0.3, 0.62], [0.2, 0.88], [0, 0.8]]), fill: '#c9d3e3' },
    ...pair([[0.3, 0.2], [0.78, 0.3], [0.78, 0.36], [0.3, 0.3]], '#2f8fff'),
    { points: mirror([[0, -0.7], [0.09, -0.52], [0.08, -0.28], [0, -0.22]]), fill: '#8ff8ff' }
  ],
  engines: [[-0.14, 0.86, 0.13], [0.14, 0.86, 0.13]],
  guns: [[-0.875, -0.32], [0.875, -0.32]]
};

/** Caça médio blindado: corpo largo, lemes duplos, torre no dorso (inspirado no Hornet). */
const vespa = {
  id: 'vespa',
  glow: '#ffd23d',
  line: '#fff3c9',
  flame: ['#fffbe9', '#ffb238'],
  parts: [
    ...pair([[0.3, -0.18], [0.97, 0.02], [1, 0.38], [0.34, 0.5]], '#6d7a6a'),
    ...pair([[0.84, 0.03], [0.97, 0.05], [0.99, 0.36], [0.85, 0.36]], '#ffcc33'),
    { points: mirror([[0, -0.92], [0.2, -0.84], [0.3, -0.5], [0.35, 0.2], [0.4, 0.74], [0.22, 0.95], [0, 0.92]]), fill: '#a9b7a4' },
    ...pair([[0.4, 0.34], [0.5, 0.34], [0.55, 0.94], [0.43, 0.94]], '#58654f'),
    { points: circle(0, -0.08, 0.17, 10), fill: '#4b5546', line: '#fff3c9' },
    { points: mirror([[0, -0.8], [0.13, -0.62], [0, -0.47]]), fill: '#8ff8ff' }
  ],
  engines: [[-0.17, 0.95, 0.15], [0.17, 0.95, 0.15]],
  guns: [[-0.9, 0, -0.2], [0, -0.95, 0], [0.9, 0, 0.2]]
};

/** Interceptador: agulha fina com canards e asas recuadas, um motor (inspirado no Arrow). */
const flecha = {
  id: 'flecha',
  glow: '#ff8a3d',
  line: '#fff0e6',
  flame: ['#fff6e9', '#ff7b2e'],
  parts: [
    ...pair([[0.13, 0.02], [0.9, 0.6], [0.93, 0.76], [0.15, 0.62]], '#7d8697'),
    ...pair([[0.1, -0.52], [0.38, -0.38], [0.38, -0.3], [0.12, -0.3]], '#ff6a3d'),
    { points: mirror([[0, -1], [0.08, -0.7], [0.13, -0.2], [0.15, 0.5], [0.1, 0.96], [0, 0.9]]), fill: '#e3e9f2' },
    ...pair([[0.5, 0.36], [0.82, 0.6], [0.82, 0.66], [0.5, 0.44]], '#ff6a3d'),
    { points: mirror([[0, -0.64], [0.06, -0.46], [0, -0.32]]), fill: '#8ff8ff' }
  ],
  engines: [[0, 0.96, 0.15]],
  guns: [[0, -1]]
};

/** Caça furtivo: delta facetado e escuro, canhão pesado no nariz (inspirado no Sabre). */
const sabre = {
  id: 'sabre',
  glow: '#8f6bff',
  line: '#cfc2ff',
  flame: ['#f2edff', '#8f6bff'],
  parts: [
    { points: mirror([[0, -1], [0.2, -0.55], [0.5, -0.05], [0.96, 0.55], [0.72, 0.63], [0.55, 0.5], [0.38, 0.84], [0.16, 0.7], [0, 0.86]]), fill: '#4f5b76' },
    { points: mirror([[0, -0.86], [0.11, -0.5], [0.13, 0.6], [0, 0.76]]), fill: '#36405a' },
    ...pair([[0.5, 0.02], [0.92, 0.52], [0.86, 0.55], [0.47, 0.08]], '#8f6bff'),
    { points: mirror([[0, -0.62], [0.07, -0.42], [0, -0.3]]), fill: '#8ff8ff' }
  ],
  engines: [[-0.14, 0.74, 0.11], [0.14, 0.74, 0.11]],
  guns: [[0, -0.96]]
};

/* ---------- Vandull: naves-lâmina vermelho-escuras com olho laranja ---------- */
const VANDULL_FLAME = ['#ffe3c4', '#ff5a2e'];

/** Caça de uma lâmina só, assimétrico (inspirado no Scythe). */
const lamina = {
  id: 'lamina',
  glow: '#ff3d5a',
  line: '#ff6f86',
  flame: VANDULL_FLAME,
  parts: [
    { points: [[0.16, -0.36], [0.55, -0.86], [0.97, -1], [0.72, -0.55], [0.63, 0.1], [0.78, 0.72], [0.35, 0.42], [0.2, 0.26]], fill: '#4a1323' },
    { points: [[-0.17, -0.12], [-0.5, 0.04], [-0.53, 0.32], [-0.2, 0.36]], fill: '#4a1323' },
    { points: mirror([[0, -0.78], [0.19, -0.5], [0.23, 0.2], [0.15, 0.7], [0, 0.82]]), fill: '#2a0b16' },
    { points: [[0.56, -0.6], [0.88, -0.9], [0.68, -0.58], [0.6, 0]], fill: '#ff3d5a' },
    { points: mirror([[0, -0.58], [0.08, -0.42], [0, -0.26]]), fill: '#ffb03d' }
  ],
  engines: [[0, 0.82, 0.13]],
  guns: [[0, -0.8]]
};

/** Caça pesado de duas lâminas (inspirado no Glaive). */
const ceifador = {
  id: 'ceifador',
  glow: '#ff3d5a',
  line: '#ff6f86',
  flame: VANDULL_FLAME,
  parts: [
    ...pair([[0.15, -0.3], [0.5, -0.9], [0.92, -1], [0.62, -0.5], [0.55, 0.2], [0.68, 0.82], [0.3, 0.46], [0.17, 0.3]], '#4a1323'),
    ...pair([[0.52, -0.66], [0.82, -0.92], [0.62, -0.58], [0.57, -0.1]], '#ff3d5a'),
    { points: mirror([[0, -0.66], [0.17, -0.42], [0.2, 0.3], [0.11, 0.76], [0, 0.72]]), fill: '#2a0b16' },
    { points: circle(0, -0.3, 0.1, 8), fill: '#ffb03d' }
  ],
  engines: [[0, 0.74, 0.12]],
  guns: [[0, -0.66]]
};

/** Nave pequena de enxame, dentes de serra (inspirado no Blade). */
const enxame = {
  id: 'enxame',
  glow: '#ff3d5a',
  line: '#ff8a9c',
  flame: VANDULL_FLAME,
  parts: [
    { points: mirror([[0, -1], [0.3, -0.35], [0.46, -0.3], [0.92, 0.42], [0.5, 0.3], [0.42, 0.52], [0.24, 0.92], [0, 0.62]]), fill: '#4a1323' },
    { points: mirror([[0, -0.7], [0.14, -0.2], [0.1, 0.4], [0, 0.5]]), fill: '#2a0b16' },
    { points: circle(0, -0.2, 0.12, 8), fill: '#ffb03d' }
  ],
  engines: [[0, 0.62, 0.1]],
  guns: [[0, -0.9]]
};

/* ---------- Piratas: cascos remendados cor de ferrugem, luzes âmbar ---------- */
const PIRATE_FLAME = ['#fff2c4', '#ffae2e'];

/** Nave de abordagem quadrada com motores laterais (inspirado no Cutlass). */
const saqueador = {
  id: 'saqueador',
  glow: '#ffb02e',
  line: '#ffd38a',
  flame: PIRATE_FLAME,
  parts: [
    ...pair([[0.62, 0.04], [0.93, 0.2], [0.91, 0.42], [0.64, 0.42]], '#5d4a2f'),
    ...pair([[0.33, -0.22], [0.63, -0.16], [0.67, 0.76], [0.36, 0.82]], '#4d3d27'),
    { points: mirror([[0, -0.95], [0.22, -0.9], [0.33, -0.55], [0.35, 0.55], [0.26, 0.9], [0, 0.92]]), fill: '#7a6342' },
    { points: [[0.05, 0.08], [0.27, 0.03], [0.29, 0.36], [0.08, 0.42]], fill: '#4f6b3a' },
    { points: [[-0.24, -0.34], [-0.1, -0.36], [-0.09, -0.16], [-0.25, -0.12]], fill: '#8a3f2a' },
    { points: mirror([[0, -0.86], [0.17, -0.76], [0.17, -0.6], [0, -0.6]]), fill: '#ffe08a' }
  ],
  engines: [[-0.5, 0.8, 0.13], [0.5, 0.8, 0.13]],
  guns: [[-0.2, -0.95], [0.2, -0.95]]
};

/** Caça pequeno de placas tortas, com a caveira pintada (inspirado no Buccaneer). */
const caveira = {
  id: 'caveira',
  glow: '#ff8a2e',
  line: '#ffc08a',
  flame: PIRATE_FLAME,
  parts: [
    { points: mirror([[0, -1], [0.12, -0.6], [0.21, -0.6], [0.26, -0.2], [0.56, -0.1], [0.82, 0.26], [0.46, 0.31], [0.3, 0.76], [0, 0.66]]), fill: '#5a3b2a' },
    { points: [[0.3, -0.05], [0.56, -0.08], [0.74, 0.2], [0.42, 0.22]], fill: '#7c5a2c' },
    { points: circle(0, 0.06, 0.2, 10), fill: '#e8e0cc' },
    { points: circle(-0.07, 0.03, 0.055, 6), fill: '#1a1210' },
    { points: circle(0.07, 0.03, 0.055, 6), fill: '#1a1210' }
  ],
  engines: [[0, 0.68, 0.12]],
  guns: [[0, -0.95]]
};

/** Canhoneira grande e torta, feita de pedaços de outras naves. */
const corsario = {
  id: 'corsario',
  glow: '#ffb02e',
  line: '#ffd38a',
  flame: PIRATE_FLAME,
  parts: [
    { points: [[0, -0.92], [0.3, -0.72], [0.46, -0.12], [0.72, 0.08], [0.78, 0.6], [0.3, 0.86], [-0.26, 0.92], [-0.62, 0.56], [-0.72, 0.04], [-0.4, -0.2], [-0.3, -0.72]], fill: '#6b5536' },
    { points: [[0.46, 0.1], [0.74, 0.14], [0.76, 0.5], [0.5, 0.46]], fill: '#4f6b3a' },
    { points: [[-0.66, 0.1], [-0.4, 0.02], [-0.36, 0.42], [-0.6, 0.5]], fill: '#8a3f2a' },
    { points: [[0.08, -0.62], [0.14, -0.62], [0.14, 0.02], [0.08, 0.02]], fill: '#2b2418' },
    { points: [[-0.14, -0.62], [-0.08, -0.62], [-0.08, 0.02], [-0.14, 0.02]], fill: '#2b2418' },
    { points: circle(0, 0.12, 0.24, 10), fill: '#3d3122', line: '#ffd38a' },
    { points: mirror([[0, -0.86], [0.12, -0.76], [0, -0.68]]), fill: '#ffe08a' }
  ],
  engines: [[-0.3, 0.88, 0.14], [0.32, 0.84, 0.14]],
  guns: [[-0.11, -0.62], [0.11, -0.62]]
};

export const DESIGNS = { gladio, vespa, flecha, sabre, lamina, ceifador, enxame, saqueador, caveira, corsario };

/** O desenho em SVG (para imagens de compartilhamento): um <g> centrado em (x, y). */
export function designToSvg(design, { x = 0, y = 0, radius = 50, angle = 0 } = {}) {
  const stroke = (part, width) => (part.line || design.line ? ` stroke="${part.line || design.line}" stroke-width="${width}" stroke-linejoin="round"` : '');
  const polygons = design.parts
    .map(part => `<polygon points="${part.points.map(([px, py]) => `${px},${py}`).join(' ')}" fill="${part.fill}"${stroke(part, 2 / radius)}/>`)
    .join('');
  const deg = (angle * 180) / Math.PI;
  return `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${radius})" style="filter:drop-shadow(0 0 0.12px ${design.glow})">${polygons}</g>`;
}
