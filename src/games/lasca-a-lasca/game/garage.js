/**
 * Os veículos comprados: ficam estacionados ao lado da fábrica, o jogador sobe (E) e dirige em terceira
 * pessoa. Segurando "arrancar", a garra puxa a árvore (ou as árvores) na frente dele pela raiz; cheio,
 * leva até o funil da fábrica, onde descarrega sozinho.
 */
import { clamp } from '../../../shared/arcade/math.js';
import { heightAt, confineToWorld } from '../world/terrain.js';
import { growthOf } from '../world/forest.js';
import { VEHICLES, FACTORY_SPOT } from '../config.js';
import { buildVehicle } from '../render/models.js';
import { scene, camera } from '../render/scene.js';

const PARKING = { trator: [-12, 9], arrancadora: [-16, 2], cortadeira: [-17, -7] };
const BODY_RADIUS = 2.4;
const ENTER_DISTANCE = 5;
const TURN = 1.1; // rad/s na velocidade máxima
const ACCEL = 6;
const CHASE = { back: 10, up: 5.5, lookUp: 1.6, follow: 4 };
const MAX_PICK_GROWTH = 1; // só árvore adulta

export function createGarage() {
  const parked = new Map(); // id → { def, model, x, z, yaw, speed, pull }

  function spawn(id) {
    if (parked.has(id)) return parked.get(id);
    const def = VEHICLES.find(v => v.id === id),
      [x, z] = PARKING[id],
      facingForest = Math.atan2(-x, -z), // de frente para fora da clareira (a frente do modelo é -z)
      vehicle = { id, def, model: buildVehicle(id), x, z, yaw: facingForest, speed: 0, pull: 0, armOut: 0 };
    scene.add(vehicle.model);
    parked.set(id, vehicle);
    pose(vehicle);
    return vehicle;
  }

  /** Assenta o modelo no terreno, inclinado conforme o chão. */
  function pose(vehicle) {
    const { model, x, z, yaw } = vehicle,
      ahead = 1.8,
      front = heightAt(x - Math.sin(yaw) * ahead, z - Math.cos(yaw) * ahead),
      back = heightAt(x + Math.sin(yaw) * ahead, z + Math.cos(yaw) * ahead),
      side = heightAt(x + Math.cos(yaw), z - Math.sin(yaw)) - heightAt(x - Math.cos(yaw), z + Math.sin(yaw));
    model.position.set(x, (front + back) / 2, z);
    model.rotation.set(Math.atan2(front - back, ahead * 2), yaw, Math.atan2(side, 2), 'YXZ');
  }

  /** As árvores adultas na frente da garra, da mais perto para a mais longe (até def.many). */
  function targetsOf(vehicle, forest, now) {
    const { def, x, z, yaw } = vehicle,
      reachX = x - Math.sin(yaw) * (BODY_RADIUS + def.radius * 0.6),
      reachZ = z - Math.cos(yaw) * (BODY_RADIUS + def.radius * 0.6);
    return forest
      .near(reachX, reachZ, def.radius)
      .filter(tree => growthOf(tree, now) >= MAX_PICK_GROWTH)
      .sort((a, b) => (a.x - reachX) ** 2 + (a.z - reachZ) ** 2 - ((b.x - reachX) ** 2 + (b.z - reachZ) ** 2))
      .slice(0, def.many);
  }

  return {
    spawn,
    get: id => parked.get(id),
    /** O veículo mais perto de (x, z), se estiver ao alcance de subir. */
    nearest(x, z) {
      let best = null;
      for (const v of parked.values()) {
        const d = Math.hypot(v.x - x, v.z - z);
        if (d < ENTER_DISTANCE && (!best || d < best.d)) best = { vehicle: v, d };
      }
      return best?.vehicle || null;
    },
    /** Lugar para descer: ao lado da porta. */
    exitSpot: vehicle => ({ x: vehicle.x + Math.cos(vehicle.yaw) * 3, z: vehicle.z - Math.sin(vehicle.yaw) * 3 }),

    /** Dirige: move.y acelera/ré, move.x vira. Bate e para em troncos e na fábrica. */
    drive(vehicle, dt, move, forest, now) {
      const top = vehicle.def.speed;
      vehicle.speed += clamp(move.y * top - vehicle.speed, -ACCEL * dt, ACCEL * dt);
      vehicle.yaw -= move.x * TURN * dt * clamp(vehicle.speed / top, -1, 1);
      const nextX = vehicle.x - Math.sin(vehicle.yaw) * vehicle.speed * dt,
        nextZ = vehicle.z - Math.cos(vehicle.yaw) * vehicle.speed * dt,
        blocked =
          Math.hypot(nextX - FACTORY_SPOT.x, nextZ - FACTORY_SPOT.z) < FACTORY_SPOT.radius + BODY_RADIUS ||
          forest.near(nextX, nextZ, BODY_RADIUS + 1.5).some(tree => growthOf(tree, now) > 0.35 && Math.hypot(tree.x - nextX, tree.z - nextZ) < BODY_RADIUS + tree.r);
      if (blocked) vehicle.speed = 0;
      else [vehicle.x, vehicle.z] = [nextX, nextZ];
      confineToWorld(vehicle, 14);
      pose(vehicle);
      for (const wheel of vehicle.model.userData.wheels) wheel.rotation.x -= (vehicle.speed * dt) / 0.7;
    },

    /**
     * Segurando "arrancar": a garra estica e puxa; ao completar, arranca as árvores-alvo que couberem.
     * cargo = { load, capacity, pullTime } (com as melhorias de Força e Reforço).
     * Devolve as árvores arrancadas neste passo (ou []) e as árvores na mira (para o placar).
     */
    pull(vehicle, dt, acting, forest, now, { load, capacity, pullTime }) {
      const targets = targetsOf(vehicle, forest, now),
        room = capacity - load,
        canPull = acting && targets.length && room > 0;
      vehicle.armOut += ((canPull ? 1 : 0) - vehicle.armOut) * Math.min(1, dt * 4);
      const { arm, spinner } = vehicle.model.userData;
      arm.rotation.x = -vehicle.armOut * 0.35;
      if (spinner) spinner.rotation.y += dt * 20 * vehicle.armOut;
      if (!canPull) {
        vehicle.pull = 0;
        return { pulled: [], targets };
      }
      vehicle.pull += dt / pullTime;
      if (vehicle.pull < 1) return { pulled: [], targets };
      vehicle.pull = 0;
      const pulled = [];
      let free = room;
      for (const tree of targets) {
        if (tree.wood > free && pulled.length) break; // a primeira sempre vai, mesmo passando um pouco do limite
        free -= tree.wood;
        pulled.push(tree);
      }
      return { pulled, targets };
    },

    /** Mostra a pilha de toras conforme a carga. */
    showLoad(vehicle, load, capacity) {
      const fill = clamp(load / capacity, 0, 1),
        pile = vehicle.model.userData.load;
      pile.visible = fill > 0.01;
      pile.scale.set(1, 0.3 + 0.7 * fill, 0.4 + 0.6 * fill);
    },

    /** Câmera atrás e acima do veículo, acompanhando com um pouco de atraso. */
    chaseCamera(vehicle, dt) {
      const k = Math.min(1, dt * CHASE.follow),
        target = new THREE.Vector3(vehicle.x + Math.sin(vehicle.yaw) * CHASE.back, heightAt(vehicle.x, vehicle.z) + CHASE.up, vehicle.z + Math.cos(vehicle.yaw) * CHASE.back);
      camera.position.lerp(target, k);
      camera.lookAt(vehicle.x, heightAt(vehicle.x, vehicle.z) + CHASE.lookUp, vehicle.z);
    },
    /** Onde as árvores arrancadas caem (a caçamba). */
    loadPoint: vehicle => vehicle.model.userData.load.getWorldPosition(new THREE.Vector3())
  };
}
