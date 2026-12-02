/**
 * Um passo da simulação: clima, neve, movimento, escavação, descarga, fábrica, frota,
 * baús e atualização de tudo que é desenhado. Cada parte vive no seu módulo; aqui só a ordem.
 */
import { clamp, lerp } from '../core/math.js';
import { volume } from '../core/format.js';
import { SNOWMAN_VOLUME, SNOW_REFILL, BLIZZARD_REFILL_MULT, BLIZZARD_FOG } from '../config/constants.js';
import { VEHICLES } from '../config/catalog.js';
import { BASE_HEIGHT, TOTAL_SNOW } from '../world/terrain.js';
import { lvl } from '../world/level.js';
import { updateLevel, levelFleet } from './levelProgress.js';
import { levelComplete } from '../ui/levels.js';
import { isClient, isHost, netUnload, netTick, netDone } from '../net/session.js';
import { updateRemotePlayers } from '../render/remotePlayers.js';
import { updateChunks, unloadIceBonus, strike } from './iceGame.js';
import { updateIceRender } from '../render/iceRender.js';
import { feel } from './feel.js';
import { updateAreas, checkZones } from './areas.js';
import { FINE, COARSE, REG, refill, slump, markDirty, surfaceAt, snowState } from '../world/snowField.js';
import { state, player, ride, view } from './state.js';
import { facRate, mval, baseRate, loadNow, addIncome, trackEarnings, incomeMult, vCap } from './economy.js';
import { weather, updateWeather } from './weather.js';
import { walk, gait } from './player.js';
import { driveVehicle, placeVehicleModel, vehicle } from './vehicleControl.js';
import { animateVehicle } from '../render/vehicleModels.js';

import { updateDigging, digState } from './digging.js';
import { input, moveAxes } from '../input/inputState.js';
import { camera, fog } from '../render/renderer.js';
import { origin, recenterOrigin } from '../render/origin.js';
import { env, updateDayCycle, updateSkyObjects } from '../render/sky.js';
import { updateTerrain } from '../render/terrainMesh.js';
import { updateDecor } from '../render/decor.js';
import { updateBase } from '../render/base.js';
import { updateLevelScene } from '../render/levelScene.js';
import { updateLods } from '../render/lod.js';
import { stations, updatePostos } from '../render/postos.js';
import { updateFleet } from '../render/fleet.js';
import { updateChests } from '../render/chests.js';
import { updateViewmodel } from '../render/viewmodel.js';
import { updateParticles } from '../render/particles.js';
import { floatAt } from '../ui/toast.js';
import { sfx } from '../ui/sound.js';

/** Posto mais próximo (para a seta do HUD). */
export const frameInfo = { near: null, nd: 0 };
let refillT = 0,
  depT = 0;

/** A neve que cai enche os buracos aos poucos, e as paredes íngremes desmoronam. */
function settleSnow(dt) {
  if (!lvl.on && (refillT += dt) > 0.5) {
    // (no modo Níveis não cai neve nova: o que foi limpo fica limpo)
    refill(SNOW_REFILL * refillT * (weather.blizzard > 0 ? BLIZZARD_REFILL_MULT : 1));
    refillT = 0;
    if (FINE.m.size || COARSE.m.size) markDirty(COARSE.m.size > 0);
  }
  for (let i = REG.length - 1; i >= 0; i--) {
    slump(REG[i], dt);
    if (REG[i].life <= 0) REG.splice(i, 1);
  }
}
/** Descarrega automaticamente ao chegar perto da fábrica ou de um posto. */
function unloadAtStation(now, qx, qz, inV, V) {
  let near = null,
    nd = 1e18;
  for (const s of stations()) {
    const d = Math.hypot(qx - s.x, qz - s.z);
    if (d < nd) {
      nd = d;
      near = s;
    }
  }
  frameInfo.near = near;
  frameInfo.nd = nd;
  const reach = near.r + (inV ? V.len / 2 + V.w / 2 + 6 : 6);
  if (nd < reach && now - depT > 300) {
    const l = loadNow();
    if (l > 1e-4) {
      depT = now;
      const extra = unloadIceBonus(); // o gelo entregue vale mais que a neve
      if (isClient()) netUnload(l + extra); // o funil é da sala: quem soma é o anfitrião
      else state.hop += l + extra;
      sfx.deposit();
      if (inV) {
        state.vc[state.cur] = 0;
        if (vehicle.obj && vehicle.obj.anim) vehicle.obj.anim.dump = 1; // caçamba basculante levanta
      } else state.bag = 0;
      floatAt(
        near.x,
        near.fac ? BASE_HEIGHT + 20 * (lvl.on ? lvl.fac.s : 1) : surfaceAt(near.x, near.z) + 8,
        near.z,
        '+' + volume(l) + ' no funil',
        '#9fd3ff'
      );
    }
  }
}
/**
 * As estruturas da base (orbital, engenho, sol) tiram neve do continente inteiro (os outros ajudantes
 * cavam de verdade: game/helpers.js); a fábrica transforma o funil em bonecos. Devolve se ela trabalhou.
 */
function runFactory(dt) {
  const hr = baseRate();
  if (hr > 0 && lvl.on) {
    // modo Níveis: as estruturas afinam por igual a neve que ainda existe no nível (acaba quando o nível acaba)
    const v = levelFleet(hr * dt);
    state.remH += v;
    state.hop += v;
  } else if (hr > 0) {
    const v = Math.min(hr * dt, Math.max(0, TOTAL_SNOW - state.remH - state.remP));
    state.remH += v;
    state.hop += v;
    snowState.gf = state.remH / TOTAL_SNOW;
  }
  const use = Math.min(state.hop, facRate() * dt);
  state.hop -= use;
  const made = use / SNOWMAN_VOLUME;
  const value = made * mval() * incomeMult();
  if (state.auto) addIncome(value);
  else {
    state.men += made;
    state.stock += value;
  }
  trackEarnings(dt);
  return use > 0;
}
/**
 * Câmera do veículo em terceira pessoa, fixa atrás e acima dele (o mouse não gira).
 * A distância cresce com o tamanho do veículo; nas curvas a câmera acompanha com um leve atraso.
 */
const chase = { yaw: 0, ready: false };
function chaseCamera(dt) {
  const V = VEHICLES[state.cur],
    back = V.len * 1.15 + 6,
    up = Math.max(V.seat[1], V.len * 0.3) + 3;
  if (!chase.ready) {
    chase.yaw = ride.yaw;
    chase.ready = true;
  }
  let d = ride.yaw - chase.yaw;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  chase.yaw += d * Math.min(1, dt * 5);
  const fx = -Math.sin(chase.yaw),
    fz = -Math.cos(chase.yaw),
    cx = ride.x - fx * back,
    cz = ride.z - fz * back,
    cy = Math.max(ride.y + up, surfaceAt(cx, cz) + 2),
    ty = ride.y + up * 0.45;
  camera.position.set(cx - origin.x, cy, cz - origin.z);
  camera.lookAt(ride.x + fx * V.len * 0.3 - origin.x, ty, ride.z + fz * V.len * 0.3 - origin.z);
}
/* Ao entrar/sair do veículo, a câmera desliza entre a primeira pessoa e a visão de trás em ~0,7 s,
   em vez de pular. Guarda a pose de onde saiu (em coordenadas do mundo) e mistura até a nova. */
const camBlend = { t: 1, inV: null, pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
function updateCamera(inV, ix, iz, dt) {
  if (camBlend.inV !== null && camBlend.inV !== inV) {
    camBlend.t = 0;
    camBlend.pos.set(camera.position.x + origin.x, camera.position.y, camera.position.z + origin.z);
    camBlend.quat.copy(camera.quaternion);
  }
  camBlend.inV = inV;
  if (inV) chaseCamera(dt);
  else {
    chase.ready = false;
    const bob = player.ground && Math.hypot(ix, iz) > 0.1 ? Math.sin(gait.walkT) * 0.04 : 0;
    camera.position.set(player.x - origin.x, player.y + 1.62 + bob, player.z - origin.z);
    camera.rotation.set(view.pitch, view.yaw, 0);
  }
  // tremor de impacto (golpe no gelo, desabamento), que passa rápido
  if (feel.shake > 0.001) {
    const k = feel.shake * feel.shake;
    camera.position.x += (Math.random() - 0.5) * k;
    camera.position.y += (Math.random() - 0.5) * k;
    camera.rotation.z += (Math.random() - 0.5) * k * 0.05;
    feel.shake = Math.max(0, feel.shake - dt * 2.2);
  }
  if (camBlend.t < 1) {
    camBlend.t = Math.min(1, camBlend.t + dt / 0.7);
    const k = camBlend.t * camBlend.t * (3 - 2 * camBlend.t);
    camera.position.set(
      camBlend.pos.x - origin.x + (camera.position.x - (camBlend.pos.x - origin.x)) * k,
      camBlend.pos.y + (camera.position.y - camBlend.pos.y) * k,
      camBlend.pos.z - origin.z + (camera.position.z - (camBlend.pos.z - origin.z)) * k
    );
    const target = camera.quaternion.clone(); // pose nova (já calculada acima)
    camera.quaternion.copy(camBlend.quat).slerp(target, k);
  }
}
export function step(dt, now) {
  updateDayCycle(dt);
  updateWeather(dt);
  // névoa: quase nada no tempo bom; na nevasca, um véu leve (a ~600 m metade da cena some no branco)
  fog.density = lerp(env.night > 0.5 ? 0.00006 : 0.00004, BLIZZARD_FOG, weather.k);
  settleSnow(dt);
  const inV = state.inV,
    V = state.cur >= 0 ? VEHICLES[state.cur] : null,
    [ix, iz] = moveAxes();
  if (inV) driveVehicle(dt, ix, iz);
  else walk(dt, ix, iz);
  input.jumpQ = false;
  placeVehicleModel();
  const { dg, hit } = updateDigging(dt, now);
  if (vehicle.obj) {
    if (vehicle.obj.driver) vehicle.obj.driver.root.visible = inV; // o motorista é o próprio jogador
    // rodas, esteiras, suspensão, braços e lâminas (parados quando o jogador está a pé)
    const fill = state.cur >= 0 ? state.vc[state.cur] / vCap(state.cur) : 0;
    animateVehicle(vehicle.obj, dt, inV ? ride.speed : 0, inV && dg, inV ? ix : 0, now / 1000, fill);
  }
  const qx = inV ? ride.x : player.x,
    qz = inV ? ride.z : player.z;
  unloadAtStation(now, qx, qz, inV, V);
  // a fábrica, a frota e o caixa rodam no anfitrião; quem entrou na sala só recebe o resultado
  const active = isClient() ? state.hop > 0.01 : runFactory(dt);
  updateAreas(dt);
  if (lvl.on) checkZones();
  if (updateLevel(dt) && !isClient()) {
    if (isHost()) netDone();
    levelComplete();
  }
  netTick(dt, dg && (inV || !!hit));
  const camW = { x: camera.position.x + origin.x, z: camera.position.z + origin.z };
  updateFleet(dt, now, camW);
  updateChests(dt, qx, qz, inV, V);
  recenterOrigin(qx, qz);
  updateTerrain(qx, qz, dt);
  updateDecor();
  updateBase(dt, active, camW, facRate());
  updatePostos(camW, dt);
  updateLevelScene(dt);
  updateLods();
  updateCamera(inV, ix, iz, dt);
  updateSkyObjects(dt, camW);
  updateViewmodel(dt, inV, ix, gait.walkT, digState.digT, dg && !!hit, strike, hit);
  updateParticles(dt, now);
  updateRemotePlayers(dt, now / 1000);
  updateChunks(dt);
  updateIceRender(dt);
}
