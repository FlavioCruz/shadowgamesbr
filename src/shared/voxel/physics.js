/**
 * Movimento dos personagens no mundo de voxels: uma caixa (largura `r*2`, altura `h`) que anda eixo a
 * eixo, sobe sozinha degraus de até 0,5 m, pula, cai, nada e leva dano de queda. Posição em
 * metros: (x, z) é o centro e y é a altura dos pés.
 */
import { VOXEL, SOLID, isWater } from './materials.js';

export const GRAVITY = 22;
const STEP = 0.52; // o degrau mais alto que se sobe andando (metros)
const EPS = 0.001;

/** A caixa encosta em algum voxel sólido? */
export function boxHits(world, x0, y0, z0, x1, y1, z1, pass = -1) {
  const ax = Math.floor(x0 / VOXEL),
    bx = Math.floor((x1 - EPS) / VOXEL),
    ay = Math.floor(y0 / VOXEL),
    by = Math.floor((y1 - EPS) / VOXEL),
    az = Math.floor(z0 / VOXEL),
    bz = Math.floor((z1 - EPS) / VOXEL);
  for (let y = ay; y <= by; y++)
    for (let z = az; z <= bz; z++)
      for (let x = ax; x <= bx; x++) {
        const m = world.get(x, y, z);
        if (SOLID[m] && m !== pass) return true;
      }
  return false;
}
/** a.pass: um material que esta pessoa atravessa (o portão do próprio forte). */
const hits = (world, a, x, y, z) => boxHits(world, x - a.r, y, z - a.r, x + a.r, y + a.h, z + a.r, a.pass ?? -1);

/** Quanto da caixa está na água (0 a 1). */
export function waterDepth(world, a) {
  let wet = 0;
  const x = Math.floor(a.x / VOXEL),
    z = Math.floor(a.z / VOXEL);
  const y0 = Math.floor(a.y / VOXEL),
    n = Math.max(1, Math.round(a.h / VOXEL));
  for (let i = 0; i < n; i++) if (isWater(world.get(x, y0 + i, z))) wet++;
  return wet / n;
}

/**
 * Um passo de física. a: { x, y, z, vx, vy, vz, r, h, onGround, … }. Devolve a velocidade da queda ao
 * tocar o chão (para o dano de queda) ou 0.
 */
export function moveActor(world, a, dt) {
  const wet = waterDepth(world, a);
  a.wet = wet;
  if (wet > 0.4) {
    // na água: boia devagar e freia
    a.vy += (wet > 0.7 ? 6 : -4) * dt;
    a.vy *= 1 - 2.2 * dt;
    a.vx *= 1 - 1.5 * dt;
    a.vz *= 1 - 1.5 * dt;
  } else if (!a.flying) a.vy -= GRAVITY * dt * (a.gravityScale ?? 1);
  if (a.vy < -40) a.vy = -40;
  let landed = 0;
  const wasGround = a.onGround;
  a.onGround = false;
  const steps = Math.max(1, Math.ceil((Math.max(Math.abs(a.vx), Math.abs(a.vz), Math.abs(a.vy)) * dt) / 0.2));
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    // vertical
    const ny = a.y + a.vy * h;
    if (hits(world, a, a.x, ny, a.z)) {
      if (a.vy < 0) {
        // encosta no chão: topo do voxel de baixo
        a.y = Math.floor(ny / VOXEL + 1 - EPS) * VOXEL;
        if (hits(world, a, a.x, a.y, a.z)) a.y = Math.ceil(a.y / VOXEL) * VOXEL;
        landed = Math.max(landed, -a.vy);
        a.onGround = true;
      } else a.y = Math.floor((ny + a.h) / VOXEL) * VOXEL - a.h - EPS;
      a.vy = 0;
    } else a.y = ny;
    // horizontal, um eixo por vez, com degrau automático
    for (const axis of ['x', 'z']) {
      const v = axis === 'x' ? a.vx : a.vz;
      if (!v) continue;
      const nx = axis === 'x' ? a.x + v * h : a.x,
        nz = axis === 'z' ? a.z + v * h : a.z;
      if (!hits(world, a, nx, a.y, nz)) {
        a.x = nx;
        a.z = nz;
        continue;
      }
      // degrau: sobe se der (no chão ou nadando)
      // (o menor degrau que dá: com voxel de 0,25 m, um ou dois voxels)
      let st = 0;
      if (wasGround || a.onGround || wet > 0.3)
        for (let k = VOXEL + 0.02; k <= STEP + 0.001; k += VOXEL)
          if (!hits(world, a, nx, a.y + k, nz) && !hits(world, a, a.x, a.y + k, a.z)) {
            st = k;
            break;
          }
      if (st) {
        a.y += st;
        a.x = nx;
        a.z = nz;
        a.stepUp = (a.stepUp || 0) + st;
        // assenta no degrau
        const down = Math.floor(a.y / VOXEL) * VOXEL;
        if (!hits(world, a, a.x, down, a.z)) {
          a.stepUp -= a.y - down;
          a.y = down;
        }
        continue;
      }
      if (axis === 'x') a.vx = 0;
      else a.vz = 0;
      a.blocked = true;
    }
  }
  // ainda no chão? (para andar descendo degraus sem "voar")
  if (!a.onGround && a.vy <= 0 && hits(world, a, a.x, a.y - 0.06, a.z)) a.onGround = true;
  if (!a.onGround && wasGround && a.vy <= 0 && hits(world, a, a.x, a.y - STEP - 0.02, a.z)) {
    // desce o degrau colado no chão
    for (let d = 0.05; d <= STEP + 0.02; d += 0.05)
      if (hits(world, a, a.x, a.y - d, a.z)) {
        a.stepUp = (a.stepUp || 0) - (d - 0.05);
        a.y = Math.floor((a.y - d) / VOXEL + 1 - EPS) * VOXEL;
        a.onGround = true;
        break;
      }
  }
  // preso dentro de algo (um muro conjurado em cima dele): empurra para cima
  if (hits(world, a, a.x, a.y, a.z)) {
    for (let k = 1; k <= 4 / VOXEL; k++)
      if (!hits(world, a, a.x, a.y + k * VOXEL, a.z)) {
        a.y += k * VOXEL;
        break;
      }
  }
  return landed;
}

/** Tem chão para ficar em pé em (x, y, z)? (lugar livre com algo sólido logo abaixo) */
export function standable(world, x, y, z, r = 0.3, h = 1.8) {
  return !boxHits(world, x - r, y, z - r, x + r, y + h, z + r) && boxHits(world, x - r, y - 0.1, z - r, x + r, y, z + r);
}

/** O chão mais alto embaixo de (x, z), começando em `fromY` (metros). */
export function groundBelow(world, x, z, fromY) {
  const vx = Math.floor(x / VOXEL),
    vz = Math.floor(z / VOXEL);
  for (let y = Math.floor(fromY / VOXEL); y > 0; y--) if (SOLID[world.get(vx, y - 1, vz)] && !SOLID[world.get(vx, y, vz)]) return y * VOXEL;
  return 0;
}

/** Acha um lugar livre perto de (x, y, z) para pôr alguém (nascer, teletransporte). */
export function findFree(world, x, y, z, r = 0.32, h = 1.8) {
  for (let up = 0; up < 20 / VOXEL; up++) {
    const yy = y + up * VOXEL;
    if (!boxHits(world, x - r, yy, z - r, x + r, yy + h, z + r)) {
      const g = groundBelow(world, x, z, yy + 0.01);
      if (yy - g < 6 && !boxHits(world, x - r, g, z - r, x + r, g + h, z + r)) return g;
      return yy;
    }
  }
  return y + 20;
}
