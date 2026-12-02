/**
 * Desenho do cânion: paredes de rocha com borda de neon, ilhas, depósitos de combustível e barreiras.
 * Tudo em coordenadas do mundo (quem chama já deslocou a câmera).
 */
import { t } from './i18n.js';
import { SEGMENT, VIEW, GATE } from './config.js';
import { edgeY } from './canyon.js';

const ROCK_OUTER = '#0a0716';
const ROCK_EDGE = '#2c2052';
const RIM = '#a585ff';
const LEDGE = 'rgba(120, 96, 210, 0.45)';
const LEDGE_DEPTH = 12;
const CRATER = 'rgba(165, 133, 255, 0.22)';

/** Número fixo de 0 a 1 para cada borda (crateras sempre no mesmo lugar). */
const hash = n => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** As bordas visíveis entre o topo da tela (top) e o pé dela. */
function visibleEdges(canyon, top, height) {
  const lowest = Math.floor(-(top + height) / SEGMENT) - 1,
    highest = Math.ceil(-top / SEGMENT) + 1,
    edges = [];
  for (let k = lowest; k <= highest; k++) {
    const { center, width, islandHalf } = canyon.edge(k);
    edges.push({ k, y: edgeY(k), left: center - width / 2, right: center + width / 2, center, islandHalf });
  }
  return edges;
}

export function drawCanyon(ctx, canyon, top, height) {
  const edges = visibleEdges(canyon, top, height);
  drawWall(ctx, edges, e => e.left, 0, +1);
  drawWall(ctx, edges, e => e.right, VIEW.width, -1);
  drawIslands(ctx, edges);
  drawCraters(ctx, edges);
}

/** Uma parede: do lado da tela (screenX) até a borda do canal; inward = para que lado fica o canal. */
function drawWall(ctx, edges, edgeX, screenX, inward) {
  const gradient = ctx.createLinearGradient(screenX, 0, VIEW.width / 2, 0);
  gradient.addColorStop(0, ROCK_OUTER);
  gradient.addColorStop(1, ROCK_EDGE);
  ctx.beginPath();
  ctx.moveTo(screenX, edges[0].y);
  for (const e of edges) ctx.lineTo(edgeX(e), e.y);
  ctx.lineTo(screenX, edges[edges.length - 1].y);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();
  strokeEdge(ctx, edges.map(e => [edgeX(e), e.y]), inward);
}

/** Borda de neon com brilho e uma "prateleira" mais funda dentro da rocha. */
function strokeEdge(ctx, points, inward) {
  const line = offset => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x - inward * offset, y) : ctx.moveTo(x - inward * offset, y)));
    ctx.stroke();
  };
  ctx.lineJoin = 'round';
  ctx.strokeStyle = LEDGE;
  ctx.lineWidth = 2;
  line(LEDGE_DEPTH);
  ctx.strokeStyle = 'rgba(165, 133, 255, 0.25)';
  ctx.lineWidth = 7;
  line(0);
  ctx.strokeStyle = RIM;
  ctx.lineWidth = 2;
  line(0);
}

function drawIslands(ctx, edges) {
  let run = [];
  for (const e of edges) {
    if (e.islandHalf >= 1) run.push(e);
    else if (run.length) {
      drawIsland(ctx, [...run, e]);
      run = [];
    }
  }
  if (run.length) drawIsland(ctx, run);
}
function drawIsland(ctx, run) {
  const leftSide = run.map(e => [e.center - e.islandHalf, e.y]),
    rightSide = run.map(e => [e.center + e.islandHalf, e.y]).reverse();
  ctx.beginPath();
  [...leftSide, ...rightSide].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = ROCK_EDGE;
  ctx.fill();
  strokeEdge(ctx, leftSide, -1);
  strokeEdge(ctx, rightSide, 1);
}

function drawCraters(ctx, edges) {
  ctx.strokeStyle = CRATER;
  ctx.lineWidth = 1.5;
  for (const e of edges) {
    for (const [side, room] of [
      [0, e.left],
      [1, VIEW.width - e.right]
    ]) {
      if (room < 40 || hash(e.k * 2 + side) > 0.55) continue;
      const radius = 4 + hash(e.k * 5 + side) * 7,
        offset = 10 + hash(e.k * 7 + side) * (room - 30),
        x = side ? VIEW.width - offset : offset;
      ctx.beginPath();
      ctx.ellipse(x, e.y + SEGMENT / 2, radius, radius * 0.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

/** Depósito de combustível: tanque listrado com as letras COMB (no idioma da página: FUEL, CARB…). */
const DEPOT_LETTERS = t('COMB').split('');
export function drawDepot(ctx, depot, time) {
  const width = 28,
    height = 44,
    x = depot.x - width / 2,
    y = depot.y - height / 2;
  ctx.save();
  ctx.shadowColor = '#ff4f6d';
  ctx.shadowBlur = 10 + Math.sin(time * 6) * 4;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#f4f1ff' : '#ff4f6d';
    ctx.fillRect(x, y + (i * height) / 4, width, height / 4);
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#1a0f22';
  ctx.font = '7px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  DEPOT_LETTERS.forEach((letter, i) => ctx.fillText(letter, depot.x, y + (i + 0.5) * (height / DEPOT_LETTERS.length) + 0.5));
  ctx.restore();
}

/** Barreira pirata: duas torres nas paredes e feixes de energia entre elas (mais fracos com dano). */
export function drawGate(ctx, gate, canyon, time) {
  const channel = canyon.channelAt(gate.y),
    left = channel.center - channel.width / 2,
    right = channel.center + channel.width / 2,
    strength = gate.hp / gate.maxHp;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = -1; i <= 1; i++) {
    ctx.strokeStyle = `rgba(255, ${150 + i * 30}, 46, ${(0.35 + 0.5 * strength) * (0.7 + 0.3 * Math.sin(time * 20 + i))})`;
    ctx.lineWidth = i === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(left, gate.y + i * (GATE.thickness / 2));
    ctx.lineTo(right, gate.y + i * (GATE.thickness / 2));
    ctx.stroke();
  }
  ctx.restore();
  for (const x of [left, right]) {
    ctx.fillStyle = '#3d2c16';
    ctx.fillRect(x - 8, gate.y - 16, 16, 32);
    ctx.strokeStyle = '#ffb02e';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 8, gate.y - 16, 16, 32);
    ctx.fillStyle = '#ffe08a';
    ctx.fillRect(x - 3, gate.y - 4, 6, 8);
  }
}
