/** O jogador a pé: andar, afundar na neve fofa, subir rampas, pular, colidir e deixar pegadas. */
import { clamp } from '../core/math.js';
import { MAP_HALF } from '../config/constants.js';
import { groundAt } from '../world/terrain.js';
import { snowAt, surfaceAt, compress, FINE } from '../world/snowField.js';
import { state, player, view } from './state.js';
import { keys, input, digging } from '../input/inputState.js';
import { colliders } from '../render/base.js';
import { confine } from '../world/level.js';

/** Fase do passo (balanço da câmera e dos braços) e controle das pegadas. */
export const gait = { walkT: 0, stepDist: 0, footSide: 1 };
/** Encontra o ponto da neve para onde a câmera está mirando (até reach metros). */
export function rayHit(reach) {
  const cp = Math.cos(view.pitch),
    dx = -Math.sin(view.yaw) * cp,
    dy = Math.sin(view.pitch),
    dz = -Math.cos(view.yaw) * cp,
    ex = player.x,
    ey = player.y + 1.62,
    ez = player.z;
  for (let t = 0.35; t < reach; t += 0.1) {
    const x = ex + dx * t,
      y = ey + dy * t,
      z = ez + dz * t,
      s = surfaceAt(x, z);
    if (y <= s) return { x, y: s, z };
  }
  return null;
}
export function walk(dt, ix, iz) {
  const il = Math.hypot(ix, iz),
    sHere = snowAt(player.x, player.z),
    surf = groundAt(player.x, player.z) + sHere,
    sink = Math.min(sHere, 0.35) * (1 - 0.17 * state.boots);
  if (il > 0.1) {
    const n = Math.min(1, il),
      fx = -Math.sin(view.yaw),
      fz = -Math.cos(view.yaw),
      rx = Math.cos(view.yaw),
      rz = -Math.sin(view.yaw),
      mx = (fx * iz + rx * ix) / il,
      mz = (fz * iz + rz * ix) / il;
    const sp =
      (((keys.ShiftLeft || keys.ShiftRight ? 8 : 4.6) * n) /
        (1 + Math.min(sHere, 1.5) * 1.1 * Math.pow(0.7, state.boots))) *
      (digging() ? 0.5 : 1);
    let nx = player.x + mx * sp * dt,
      nz = player.z + mz * sp * dt;
    const rise = (surfaceAt(nx, nz) - surf) / Math.max(0.001, sp * dt);
    if (rise > 1.25 && player.ground) {
      nx = player.x + mx * sp * dt * 0.12;
      nz = player.z + mz * sp * dt * 0.12;
    }
    const mv = Math.hypot(nx - player.x, nz - player.z);
    player.x = clamp(nx, -MAP_HALF + 50, MAP_HALF - 50);
    player.z = clamp(nz, -MAP_HALF + 50, MAP_HALF - 50);
    gait.walkT += dt * sp * 1.8;
    if (player.ground && (gait.stepDist += mv) > 0.75) {
      gait.stepDist = 0;
      gait.footSide = -gait.footSide;
      compress(
        'foot' + gait.footSide,
        player.x + rx * gait.footSide * 0.2,
        player.z + rz * gait.footSide * 0.2,
        0.07,
        FINE
      );
    }
  }
  for (const c of [...colliders, ...state.postos.map(p => ({ x: p.x, z: p.z, r: 3.6 }))]) {
    if (c.h && snowAt(c.x, c.z) > c.h * 0.6) continue; // objeto do cenário ainda enterrado na neve
    const dx = player.x - c.x,
      dz = player.z - c.z,
      d = Math.hypot(dx, dz);
    if (d < c.r && d > 1e-4) {
      player.x = c.x + (dx / d) * c.r;
      player.z = c.z + (dz / d) * c.r;
    }
  }
  confine(player, 0.8); // modo Níveis: não sai da base + campo
  const fl = surfaceAt(player.x, player.z) - sink;
  player.vy -= 22 * dt;
  player.y += player.vy * dt;
  if (player.y <= fl) {
    player.y = fl;
    player.vy = 0;
    player.ground = true;
  } else player.ground = player.y - fl < 0.05;
  if (input.jumpQ && player.ground) player.vy = 7;
}
