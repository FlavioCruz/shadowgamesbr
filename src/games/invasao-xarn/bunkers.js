/**
 * As rochas de proteção: blocos de células que somem com tiros (dos dois lados) e com as naves que
 * encostam nelas. Cada rocha tem um arco embaixo, como as barricadas dos fliperamas.
 */
import { BUNKERS } from './config.js';

export function createBunkers(viewWidth) {
  const { count, top, cell, columns, rows } = BUNKERS,
    width = columns * cell,
    gap = (viewWidth - count * width) / (count + 1);
  return Array.from({ length: count }, (_, i) => ({
    x: gap + i * (width + gap),
    y: top,
    cells: Array.from({ length: columns * rows }, (_, index) => isSolid(index % columns, Math.floor(index / columns)))
  }));
}

/** Formato da rocha: cantos de cima chanfrados e um arco aberto no meio de baixo. */
function isSolid(column, row) {
  const { columns, rows } = BUNKERS;
  const corner = row < 2 && (column < 2 - row || column > columns - 3 + row);
  const arch = row >= rows - 3 && column >= 4 && column <= columns - 5;
  return !corner && !arch;
}

const cellRect = (bunker, index) => ({
  x: bunker.x + (index % BUNKERS.columns) * BUNKERS.cell,
  y: bunker.y + Math.floor(index / BUNKERS.columns) * BUNKERS.cell
});
const bunkerWidth = () => BUNKERS.columns * BUNKERS.cell;
const bunkerHeight = () => BUNKERS.rows * BUNKERS.cell;

/** Apaga as células num raio em volta de (x, y). */
function blast(bunker, x, y, radius) {
  bunker.cells.forEach((solid, index) => {
    if (!solid) return;
    const c = cellRect(bunker, index),
      cx = c.x + BUNKERS.cell / 2,
      cy = c.y + BUNKERS.cell / 2;
    if ((cx - x) ** 2 + (cy - y) ** 2 <= radius * radius) bunker.cells[index] = false;
  });
}

/** Uma célula viva sob o ponto? */
function solidAt(bunker, x, y) {
  const column = Math.floor((x - bunker.x) / BUNKERS.cell),
    row = Math.floor((y - bunker.y) / BUNKERS.cell);
  if (column < 0 || row < 0 || column >= BUNKERS.columns || row >= BUNKERS.rows) return false;
  return bunker.cells[row * BUNKERS.columns + column];
}

/** O tiro bateu numa rocha? Se bateu, abre um buraco e devolve true. */
export function shotHitsBunker(bunkers, shot) {
  for (const bunker of bunkers) {
    if (!solidAt(bunker, shot.x, shot.y)) continue;
    blast(bunker, shot.x, shot.y, BUNKERS.blastRadius);
    return true;
  }
  return false;
}

/** Naves que descem por cima das rochas vão raspando o que tocam. */
export function scrapeBunkers(bunkers, ship) {
  for (const bunker of bunkers) {
    const inside = ship.x + ship.r > bunker.x && ship.x - ship.r < bunker.x + bunkerWidth() && ship.y + ship.r > bunker.y && ship.y - ship.r < bunker.y + bunkerHeight();
    if (inside) blast(bunker, ship.x, ship.y, ship.r);
  }
}

export function drawBunkers(ctx, bunkers) {
  ctx.save();
  ctx.fillStyle = '#2bd9a0';
  ctx.shadowColor = '#2bd9a0';
  ctx.shadowBlur = 6;
  ctx.beginPath(); // um caminho só (o brilho é calculado uma vez, não por célula)
  for (const bunker of bunkers)
    bunker.cells.forEach((solid, index) => {
      if (!solid) return;
      const c = cellRect(bunker, index);
      ctx.rect(c.x, c.y, BUNKERS.cell - 1, BUNKERS.cell - 1);
    });
  ctx.fill();
  ctx.restore();
}
