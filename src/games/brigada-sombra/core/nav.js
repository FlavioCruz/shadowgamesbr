/**
 * Navegação dos bots: um grafo dos lugares onde dá para ficar de pé (um nó por bloco) ligados por
 * andar, cair da beirada, descer pela plataforma e pular. Os pulos possíveis são medidos uma vez por
 * jeito de se mover (um pulo, pulo duplo, mochila a jato) com um "fantasma" que usa o mesmo código de
 * movimento dos soldados num mapa vazio; no mapa de verdade, cada pulo só vale se nada sólido estiver no
 * caminho. O caminho sai do A*.
 */
import { TILE, SOLID, PLATFORM, SPIKES, ACID, EMPTY, cellAt } from './tiles.js';
import { stepMovement, bodyState, MOVE } from './movement.js';

/** Os jeitos de se mover, com os números mais modestos das classes de cada um. */
export const PROFILES = {
  single: { speed: 195, jump: 650, move: 'single', up: 3, side: 6, down: 9 },
  double: { speed: 230, jump: 665, move: 'double', up: 6, side: 7, down: 9 },
  jet: { speed: 275, jump: 650, move: 'jet', up: 8, side: 8, down: 9 }
};
export const profileOf = cls => (cls.move === 'jet' ? 'jet' : cls.move === 'double' ? 'double' : 'single');

/* ---------- o controle de um pulo (o fantasma e os bots usam o mesmo) ---------- */
/**
 * Entradas para seguir um pulo até (tx, tyFeet). j: { strategy ('now' = já vai de lado; 'rise' = sobe
 * primeiro e só depois vai de lado), double, t (tempo desde o começo) }.
 */
export function jumpControl(b, tx, tyFeet, profile, j) {
  const dx = tx - b.x,
    rising = tyFeet < j.startY - 4,
    above = b.y <= tyFeet + 2;
  // acelera tudo até a hora de frear (para não passar do ponto no ar)
  const go = j.strategy === 'now' || !rising || above || b.vy > 0,
    stop = (b.vx * b.vx) / (2 * MOVE.accelAir);
  let side = 0;
  if (!go) side = 0;
  else if (Math.abs(dx) <= 4 && Math.abs(b.vx) < 40) side = 0;
  else if (b.vx && Math.sign(dx) === Math.sign(b.vx) && Math.abs(dx) <= stop + 3) side = -Math.sign(b.vx);
  else side = Math.sign(dx);
  const inp = { left: side < 0, right: side > 0, down: false, jump: true, jumpPressed: j.t === 0 };
  if (profile.move === 'double' && j.double && !j.usedDouble && b.vy > -90 && j.t > 0.05) {
    inp.jumpPressed = true;
    j.usedDouble = true;
  }
  if (profile.move === 'jet') inp.jump = b.y > tyFeet - 20 || (Math.abs(dx) > 40 && b.vy > 40) || j.t < 0.1;
  else if (j.t > 0.05 && !rising && b.vy < 0 && b.y < tyFeet - 70) inp.jump = false; // pulo baixo para um alvo baixo
  j.t += 1 / 120;
  return inp;
}

/* ---------- os pulos medidos (por jeito de se mover) ---------- */
const jumpTables = {};
const DT = 1 / 120;

function measure(profileId) {
  const profile = PROFILES[profileId],
    table = [];
  const W = 48,
    H = 48,
    sx = 24,
    sy = 30; // célula de onde o fantasma sai (em pé nela)
  for (let dy = -profile.up; dy <= profile.down; dy++)
    for (let dx = -profile.side; dx <= profile.side; dx++) {
      if (dx === 0 && dy >= 0) continue;
      if (Math.abs(dx) <= 1 && dy === 0) continue;
      let found = null;
      for (const strategy of ['now', 'rise'])
        for (const double of profile.move === 'double' ? [false, true] : [false]) {
          if (found) break;
          found = simulate(profile, { W, H, sx, sy, dx, dy, strategy, double });
        }
      if (found) table.push(found);
    }
  return table;
}

function simulate(profile, { W, H, sx, sy, dx, dy, strategy, double }) {
  const cells = new Uint8Array(W * H),
    map = { w: W, h: H, cells, closedTop: false },
    tcx = sx + dx,
    tcy = sy + dy;
  cells[(sy + 1) * W + sx] = SOLID;
  cells[(tcy + 1) * W + tcx] = SOLID;
  const b = bodyState((sx + 0.5) * TILE, (sy + 1) * TILE);
  b.onGround = true;
  const tx = (tcx + 0.5) * TILE,
    tyFeet = (tcy + 1) * TILE,
    j = { strategy, double, t: 0, startY: b.y, usedDouble: false };
  const path = new Set(),
    catches = new Set();
  for (let step = 0; step < 360; step++) {
    const inp = jumpControl(b, tx, tyFeet, profile, j);
    const prevFeet = b.y;
    stepMovement(map, b, inp, DT, profile);
    const c0 = Math.floor((b.x - b.w / 2 + 0.5) / TILE),
      c1 = Math.floor((b.x + b.w / 2 - 0.5) / TILE),
      r0 = Math.floor((b.y - b.h + 0.5) / TILE),
      r1 = Math.floor((b.y - 0.5) / TILE);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) path.add(`${c - sx},${r - sy}`);
    // onde os pés cruzaram o topo de um bloco descendo: uma plataforma ali seguraria o soldado antes
    if (b.y > prevFeet)
      for (let r = Math.floor(prevFeet / TILE) + 1; r * TILE <= b.y; r++) for (let c = c0; c <= c1; c++) catches.add(`${c - sx},${r - sy}`);
    if (b.onGround && step > 2) {
      const ok = Math.floor(b.y / TILE) === tcy + 1 && Math.floor(b.x / TILE) === tcx && Math.abs(b.x - tx) < 14;
      if (!ok) return null;
      for (const k of [...catches]) if (k.endsWith(`,${dy + 1}`)) catches.delete(k); // pousar na mesma altura, num bloco vizinho, tudo bem
      const list = s => [...s].map(k => k.split(',').map(Number));
      return { dx, dy, strategy, double, time: (step + 1) * DT, path: list(path), catches: list(catches) };
    }
    if (b.y > (H - 1) * TILE) return null;
  }
  return null;
}
export const jumpTable = profileId => (jumpTables[profileId] ||= measure(profileId));

/* ---------- o grafo de um mapa ---------- */
const passable = k => k === EMPTY || k === PLATFORM;
/** Dá para ficar de pé no bloco (cx, cy)? (corpo em cy e cy-1, chão em cy+1) */
export function standable(map, cx, cy) {
  if (cy < 0 || cy >= map.h - 1 || cx < 0 || cx >= map.w) return false;
  const floor = cellAt(map, cx, cy + 1);
  return (floor === SOLID || floor === PLATFORM) && passable(cellAt(map, cx, cy)) && passable(cellAt(map, cx, cy - 1));
}

/**
 * Monta o grafo. Cada nó: { id, cx, cy, x, y (pés), edges: [{ to, type: 'walk'|'fall'|'drop'|'jump', cost, jump? }] }.
 */
export function buildNav(map, profileId) {
  const profile = PROFILES[profileId],
    index = new Int32Array(map.w * map.h).fill(-1),
    nodes = [];
  for (let cy = 0; cy < map.h; cy++)
    for (let cx = 0; cx < map.w; cx++)
      if (standable(map, cx, cy)) {
        index[cy * map.w + cx] = nodes.length;
        nodes.push({ id: nodes.length, cx, cy, x: (cx + 0.5) * TILE, y: (cy + 1) * TILE, edges: [] });
      }
  const at = (cx, cy) => (cx < 0 || cy < 0 || cx >= map.w || cy >= map.h ? -1 : index[cy * map.w + cx]);
  const walkCost = TILE / profile.speed;
  const jumps = jumpTable(profileId);
  for (const n of nodes) {
    for (const side of [-1, 1]) {
      const nx = n.cx + side;
      const w = at(nx, n.cy);
      if (w >= 0) n.edges.push({ to: w, type: 'walk', cost: walkCost });
      else if (passable(cellAt(map, nx, n.cy)) && passable(cellAt(map, nx, n.cy - 1)) && !hazard(map, nx, n.cy)) {
        // cair da beirada: o primeiro lugar de pé embaixo
        for (let y = n.cy + 1; y < map.h; y++) {
          if (!passable(cellAt(map, nx, y))) break;
          if (hazard(map, nx, y)) break;
          const f = at(nx, y);
          if (f >= 0) {
            n.edges.push({ to: f, type: 'fall', cost: walkCost + Math.sqrt((2 * (y - n.cy) * TILE) / 2000) });
            break;
          }
        }
      }
    }
    if (cellAt(map, n.cx, n.cy + 1) === PLATFORM)
      for (let y = n.cy + 2; y < map.h; y++) {
        if (!passable(cellAt(map, n.cx, y)) || hazard(map, n.cx, y)) break;
        const f = at(n.cx, y);
        if (f >= 0) {
          n.edges.push({ to: f, type: 'drop', cost: 0.25 + Math.sqrt((2 * (y - n.cy) * TILE) / 2000) });
          break;
        }
      }
    for (const j of jumps) {
      const t = at(n.cx + j.dx, n.cy + j.dy);
      if (t < 0) continue;
      if (n.edges.some(e => e.to === t)) continue;
      let ok = true;
      for (const [x, y] of j.path) {
        const k = cellAt(map, n.cx + x, n.cy + y);
        if (k === SOLID || k === SPIKES || k === ACID) {
          ok = false;
          break;
        }
      }
      if (ok)
        for (const [x, y] of j.catches) {
          const k = cellAt(map, n.cx + x, n.cy + y);
          if (k === SOLID || k === PLATFORM) {
            ok = false;
            break;
          }
        }
      if (ok) n.edges.push({ to: t, type: 'jump', cost: j.time + 0.12, jump: j });
    }
  }
  return { map, profile: profileId, nodes, index, at };
}
const hazard = (map, cx, cy) => {
  const k = cellAt(map, cx, cy);
  return k === SPIKES || k === ACID;
};

/** O nó onde está um corpo (de pé), ou o mais perto embaixo dele. */
export function nodeAt(nav, x, y) {
  const cx = Math.floor(x / TILE);
  let cy = Math.floor((y - 1) / TILE);
  for (let i = 0; i < 12; i++, cy++) {
    const n = nav.at(cx, cy);
    if (n >= 0) return n;
  }
  return -1;
}

/** A*: lista de { node, edge } do nó `from` até `to` (vazia se não houver caminho). */
export function findPath(nav, from, to, maxNodes = 4000) {
  if (from < 0 || to < 0) return [];
  if (from === to) return [{ node: from, edge: null }];
  const nodes = nav.nodes,
    speed = PROFILES[nav.profile].speed * 1.6;
  const g = new Map([[from, 0]]),
    came = new Map(),
    open = [[from, 0]],
    closed = new Set();
  const h = id => Math.hypot(nodes[id].x - nodes[to].x, nodes[id].y - nodes[to].y) / speed;
  let visited = 0;
  while (open.length && visited++ < maxNodes) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i][1] < open[best][1]) best = i;
    const [cur] = open.splice(best, 1)[0];
    if (cur === to) break;
    if (closed.has(cur)) continue;
    closed.add(cur);
    for (const e of nodes[cur].edges) {
      const cost = g.get(cur) + e.cost;
      if (cost < (g.get(e.to) ?? Infinity)) {
        g.set(e.to, cost);
        came.set(e.to, { from: cur, edge: e });
        open.push([e.to, cost + h(e.to)]);
      }
    }
  }
  if (!came.has(to)) return [];
  const path = [];
  for (let id = to; id !== from; ) {
    const c = came.get(id);
    path.push({ node: id, edge: c.edge });
    id = c.from;
  }
  path.push({ node: from, edge: null });
  return path.reverse();
}

/** Os nós alcançáveis a partir de `from` (busca em largura; para os testes e para escolher destinos). */
export function reachableFrom(nav, from) {
  const seen = new Set([from]),
    queue = [from];
  while (queue.length) {
    const id = queue.shift();
    for (const e of nav.nodes[id].edges) if (!seen.has(e.to)) seen.add(e.to), queue.push(e.to);
  }
  return seen;
}
export { MOVE };
