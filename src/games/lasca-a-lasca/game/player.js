/**
 * O jogador a pé: anda (correndo com Shift), pula, acompanha o terreno, esbarra nos troncos e na
 * fábrica e não sai do mapa. A câmera fica nos olhos dele.
 */
import { clamp } from '../../../shared/arcade/math.js';
import { heightAt, confineToWorld } from '../world/terrain.js';
import { growthOf } from '../world/forest.js';
import { PLAYER, FACTORY_SPOT } from '../config.js';

const MAX_PITCH = 1.45;
const ACCELERATION = 30;
const SOLID_GROWTH = 0.35; // muda pequena não segura ninguém

export function createPlayer(start) {
  const body = { x: start.x, z: start.z, y: heightAt(start.x, start.z), vx: 0, vz: 0, vy: 0, yaw: start.yaw, pitch: start.pitch || 0, onGround: true, speed: 0 };

  /** Empurra o corpo para fora de um círculo sólido. */
  function pushOut(cx, cz, radius) {
    const dx = body.x - cx,
      dz = body.z - cz,
      d = Math.hypot(dx, dz),
      min = radius + PLAYER.radius;
    if (d >= min || d < 1e-6) return;
    body.x = cx + (dx / d) * min;
    body.z = cz + (dz / d) * min;
  }

  return {
    body,
    look({ yaw, pitch }) {
      body.yaw += yaw;
      body.pitch = clamp(body.pitch + pitch, -MAX_PITCH, MAX_PITCH);
    },
    /** move = { x, y } do controle; run e jump = botões; forest e now para os troncos. */
    update(dt, { move, run, jump }, forest, now) {
      const speed = run ? PLAYER.run : PLAYER.walk,
        forwardX = -Math.sin(body.yaw),
        forwardZ = -Math.cos(body.yaw),
        wantX = (forwardX * move.y + -forwardZ * move.x) * speed,
        wantZ = (forwardZ * move.y + forwardX * move.x) * speed,
        step = ACCELERATION * dt;
      body.vx += clamp(wantX - body.vx, -step, step);
      body.vz += clamp(wantZ - body.vz, -step, step);
      body.x += body.vx * dt;
      body.z += body.vz * dt;
      body.speed = Math.hypot(body.vx, body.vz);
      for (const tree of forest.near(body.x, body.z, 3)) if (growthOf(tree, now) > SOLID_GROWTH) pushOut(tree.x, tree.z, tree.r);
      pushOut(FACTORY_SPOT.x, FACTORY_SPOT.z, FACTORY_SPOT.radius);
      confineToWorld(body);
      const ground = heightAt(body.x, body.z);
      if (jump && body.onGround) body.vy = PLAYER.jump;
      body.vy -= PLAYER.gravity * dt;
      body.y += body.vy * dt;
      body.onGround = body.y <= ground;
      if (body.onGround) [body.y, body.vy] = [ground, 0];
    },
    /** Posição dos olhos (a câmera). */
    eye: () => ({ x: body.x, y: body.y + PLAYER.eye, z: body.z }),
    /** Para onde a câmera olha (vetor de comprimento 1). */
    aim: () => ({ x: -Math.sin(body.yaw) * Math.cos(body.pitch), y: Math.sin(body.pitch), z: -Math.cos(body.yaw) * Math.cos(body.pitch) }),
    placeAt(x, z, yaw = body.yaw) {
      Object.assign(body, { x, z, y: heightAt(x, z), vx: 0, vz: 0, vy: 0, yaw });
    }
  };
}
