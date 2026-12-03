/**
 * Movimento de um corpo (caixa) contra os blocos: primeiro na horizontal, depois na vertical. O corpo
 * tem x no meio, y nos pés, largura w e altura h. As plataformas só seguram quem vem de cima (e quem
 * não está descendo por elas: body.drop). Em passos de 1/120 s nada anda mais que um bloco por passo.
 */
import { TILE, SOLID, PLATFORM, SPIKES, ACID, cellAt } from './tiles.js';

export const GRAVITY = 2000;
export const MAX_FALL = 1150;
export const MAX_SPEED = 1500;

export function moveBody(map, b, dt) {
  const res = { wall: 0, ground: false, ceiling: false, landed: 0 };
  b.vx = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, b.vx));
  b.vy = Math.max(-MAX_SPEED, Math.min(MAX_FALL * (b.vy > MAX_FALL ? 1.3 : 1), b.vy));
  /* horizontal */
  let nx = b.x + b.vx * dt;
  if (b.vx !== 0) {
    const r0 = Math.floor((b.y - b.h + 0.5) / TILE),
      r1 = Math.floor((b.y - 0.5) / TILE);
    if (b.vx > 0) {
      const c = Math.floor((nx + b.w / 2) / TILE);
      for (let r = r0; r <= r1; r++)
        if (cellAt(map, c, r) === SOLID) {
          nx = c * TILE - b.w / 2 - 0.01;
          b.vx = 0;
          res.wall = 1;
          break;
        }
    } else {
      const c = Math.floor((nx - b.w / 2) / TILE);
      for (let r = r0; r <= r1; r++)
        if (cellAt(map, c, r) === SOLID) {
          nx = (c + 1) * TILE + b.w / 2 + 0.01;
          b.vx = 0;
          res.wall = -1;
          break;
        }
    }
  }
  b.x = nx;
  /* vertical */
  let ny = b.y + b.vy * dt;
  const c0 = Math.floor((b.x - b.w / 2 + 0.5) / TILE),
    c1 = Math.floor((b.x + b.w / 2 - 0.5) / TILE);
  if (b.vy > 0) {
    const from = Math.floor(b.y / TILE),
      to = Math.floor(ny / TILE);
    outer: for (let r = from; r <= to; r++) {
      const top = r * TILE;
      if (ny < top) continue;
      for (let c = c0; c <= c1; c++) {
        const k = cellAt(map, c, r);
        if (k === SOLID || (k === PLATFORM && !b.drop && b.y <= top + 0.01)) {
          res.landed = b.vy;
          ny = top;
          b.vy = 0;
          res.ground = true;
          break outer;
        }
      }
    }
  } else if (b.vy < 0) {
    const r = Math.floor((ny - b.h) / TILE);
    for (let c = c0; c <= c1; c++)
      if (cellAt(map, c, r) === SOLID) {
        ny = (r + 1) * TILE + b.h;
        b.vy = 0;
        res.ceiling = true;
        break;
      }
  }
  b.y = ny;
  return res;
}

/** Está pisando em algo (sem mexer no corpo)? Serve para saber se ainda está no chão. */
export function standingOn(map, b) {
  const r = Math.floor((b.y + 1) / TILE),
    top = r * TILE;
  if (Math.abs(b.y - top) > 1.5) return 0;
  const c0 = Math.floor((b.x - b.w / 2 + 0.5) / TILE),
    c1 = Math.floor((b.x + b.w / 2 - 0.5) / TILE);
  let found = 0;
  for (let c = c0; c <= c1; c++) {
    const k = cellAt(map, c, r);
    if (k === SOLID) return SOLID;
    if (k === PLATFORM) found = PLATFORM;
  }
  return found;
}

/** O perigo que o corpo está tocando: 'acid', 'spikes' ou null. */
export function hazardAt(map, b) {
  const r0 = Math.floor((b.y - b.h + 2) / TILE),
    r1 = Math.floor((b.y - 1) / TILE),
    c0 = Math.floor((b.x - b.w / 2 + 2) / TILE),
    c1 = Math.floor((b.x + b.w / 2 - 2) / TILE);
  let found = null;
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) {
      const k = cellAt(map, c, r);
      if (k === ACID) return 'acid';
      if (k === SPIKES && b.y > r * TILE + TILE * 0.45) found = 'spikes';
    }
  return found;
}
