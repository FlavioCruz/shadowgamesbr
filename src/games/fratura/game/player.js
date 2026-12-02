/**
 * O jogador a pé na lua: anda (correndo com Shift), pula alto (gravidade baixa), acompanha o chão, esbarra
 * nas rochas e no posto e não sai do mapa. As Botas de salto pulam mais e correm mais rápido.
 */
import { clamp } from '../../../shared/arcade/math.js';
import { heightAt, confineToWorld } from '../world/terrain.js';
import { PLAYER, BASE } from '../config.js';

const MAX_PITCH = 1.45;
const ACCELERATION = 24;
const AIR_CONTROL = 0.35; // no ar dá para corrigir pouco (lua: o pulo é longo)
const SOLIDS = [BASE.dome, BASE.refinery, { x: BASE.bench.x, z: BASE.bench.z, radius: 1.3 }];

export function createPlayer(start) {
  const body = { x: start.x, z: start.z, y: heightAt(start.x, start.z), vx: 0, vz: 0, vy: 0, yaw: start.yaw, pitch: start.pitch || 0, onGround: true, speed: 0 };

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
    /** move = { x, y } do controle; run e jump = botões; field = as rochas; gear = o equipamento. */
    update(dt, { move, run, jump }, field, gear) {
      const speed = (run ? PLAYER.run * gear.run : PLAYER.walk) * (move.x || move.y ? 1 : 0),
        forwardX = -Math.sin(body.yaw),
        forwardZ = -Math.cos(body.yaw),
        wantX = (forwardX * move.y + -forwardZ * move.x) * (speed ? speed : 0),
        wantZ = (forwardZ * move.y + forwardX * move.x) * (speed ? speed : 0),
        step = ACCELERATION * dt * (body.onGround ? 1 : AIR_CONTROL);
      body.vx += clamp(wantX - body.vx, -step, step);
      body.vz += clamp(wantZ - body.vz, -step, step);
      body.x += body.vx * dt;
      body.z += body.vz * dt;
      body.speed = Math.hypot(body.vx, body.vz);
      for (const rock of field.near(body.x, body.z, 4)) if (!rock.minedAt && body.y < heightAt(rock.x, rock.z) + rock.size * 1.2) pushOut(rock.x, rock.z, rock.size * 0.8);
      for (const solid of SOLIDS) pushOut(solid.x, solid.z, solid.radius);
      confineToWorld(body);
      const ground = heightAt(body.x, body.z);
      if (jump && body.onGround) body.vy = PLAYER.jump * gear.jump;
      body.vy -= PLAYER.gravity * dt;
      body.y += body.vy * dt;
      body.onGround = body.y <= ground;
      if (body.onGround) [body.y, body.vy] = [ground, 0];
    },
    /** Um empurrão (a rocha estourou na cara): para longe de `from`, e para cima. */
    knockBack(from, strength) {
      const dx = body.x - from.x,
        dz = body.z - from.z,
        d = Math.hypot(dx, dz) || 1;
      body.vx += (dx / d) * strength;
      body.vz += (dz / d) * strength;
      body.vy = Math.max(body.vy, strength * 0.5);
      body.onGround = false;
    },
    eye: () => ({ x: body.x, y: body.y + PLAYER.eye, z: body.z }),
    aim: () => ({ x: -Math.sin(body.yaw) * Math.cos(body.pitch), y: Math.sin(body.pitch), z: -Math.cos(body.yaw) * Math.cos(body.pitch) })
  };
}
