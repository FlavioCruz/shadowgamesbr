/**
 * O mapa em blocos: monta a grade a partir do ASCII, responde o que há em cada bloco e traça raios
 * (linha de visão, tiros) contra os blocos sólidos. Fora do mapa: as laterais são parede; em cima é
 * céu aberto (ou teto, nos mapas fechados) e embaixo é o vazio (cair lá é morrer).
 */
export const TILE = 32;
export const EMPTY = 0,
  SOLID = 1,
  PLATFORM = 2,
  SPIKES = 3,
  ACID = 4;
const CHAR = { '#': SOLID, '=': PLATFORM, '^': SPIKES, '~': ACID };

/** def: { id, n, theme, rows: [...strings], closed? }. Devolve o mapa pronto para o jogo. */
export function buildMap(def) {
  const rows = def.rows,
    h = rows.length,
    w = Math.max(...rows.map(r => r.length)),
    cells = new Uint8Array(w * h),
    markers = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x] || ' ';
      if (CHAR[ch]) cells[y * w + x] = CHAR[ch];
      else if (ch !== ' ' && ch !== '.') markers.push({ ch, cx: x, cy: y, x: (x + 0.5) * TILE, y: (y + 1) * TILE });
    }
  return { ...def, w, h, cells, markers, pw: w * TILE, ph: h * TILE, closedTop: def.closedTop ?? rows[0].startsWith('####') };
}

export function cellAt(map, cx, cy) {
  if (cx < 0 || cx >= map.w) return SOLID;
  if (cy < 0) return map.closedTop ? SOLID : EMPTY;
  if (cy >= map.h) return EMPTY;
  return map.cells[cy * map.w + cx];
}
export const solidAt = (map, cx, cy) => cellAt(map, cx, cy) === SOLID;
export const solidAtPx = (map, x, y) => solidAt(map, Math.floor(x / TILE), Math.floor(y / TILE));
export const markers = (map, ch) => map.markers.filter(m => m.ch === ch);

/**
 * Raio de (x0,y0) a (x1,y1) contra os blocos sólidos (as plataformas não seguram tiro).
 * Devolve { hit, t (0..1), x, y, nx, ny (normal da face atingida) }.
 */
export function raycast(map, x0, y0, x1, y1) {
  const dx = x1 - x0,
    dy = y1 - y0;
  let cx = Math.floor(x0 / TILE),
    cy = Math.floor(y0 / TILE);
  if (solidAt(map, cx, cy)) return { hit: true, t: 0, x: x0, y: y0, nx: 0, ny: 0 };
  const stepX = Math.sign(dx),
    stepY = Math.sign(dy),
    tDeltaX = stepX ? TILE / Math.abs(dx) : Infinity,
    tDeltaY = stepY ? TILE / Math.abs(dy) : Infinity;
  let tMaxX = stepX > 0 ? ((cx + 1) * TILE - x0) / dx : stepX < 0 ? (cx * TILE - x0) / dx : Infinity,
    tMaxY = stepY > 0 ? ((cy + 1) * TILE - y0) / dy : stepY < 0 ? (cy * TILE - y0) / dy : Infinity;
  let steps = Math.abs(Math.floor(x1 / TILE) - cx) + Math.abs(Math.floor(y1 / TILE) - cy) + 1;
  while (steps-- > 0) {
    let t, nx = 0, ny = 0;
    if (tMaxX < tMaxY) {
      t = tMaxX;
      cx += stepX;
      tMaxX += tDeltaX;
      nx = -stepX;
    } else {
      t = tMaxY;
      cy += stepY;
      tMaxY += tDeltaY;
      ny = -stepY;
    }
    if (t > 1) break;
    if (solidAt(map, cx, cy)) return { hit: true, t, x: x0 + dx * t, y: y0 + dy * t, nx, ny };
  }
  return { hit: false, t: 1, x: x1, y: y1, nx: 0, ny: 0 };
}
export const lineClear = (map, x0, y0, x1, y1) => !raycast(map, x0, y0, x1, y1).hit;
