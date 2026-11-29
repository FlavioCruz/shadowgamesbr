/** Ações de alto nível disparadas pelo jogador: voltar à base, teletransportar, vender, recomeçar. */
import { money, volume, formatNumber } from '../core/format.js';
import { VEHICLES } from '../config/catalog.js';
import { FINE, COARSE, REG, snowState, trackLast, surfaceAt } from '../world/snowField.js';
import { state, replaceState, player, ride, view, chestSet } from './state.js';
import { loadNow, sellStock, earnings } from './economy.js';
import { save, clearSave, persistence } from './persistence.js';
import { vehicle } from './vehicleControl.js';
import { scene } from '../render/renderer.js';
import { clearFleet, syncFleet } from '../render/fleet.js';
import { buildPostos } from '../render/postos.js';
import { buildTool } from '../render/viewmodel.js';
import { resetStatues } from '../render/base.js';
import { invalidateTerrain } from '../render/terrainMesh.js';
import { forceDecorRegen } from '../render/decor.js';
import { toast } from '../ui/toast.js';
import { renderShop, toggleShop } from '../ui/shop.js';
import { ui } from '../ui/hud.js';

export function teleport() {
  if (!state.tele) return;
  const l = loadNow();
  if (l <= 0) return;
  state.hop += l;
  if (state.inV) state.vc[state.cur] = 0;
  else state.bag = 0;
  toast(`${volume(l)} teletransportados para a fábrica`, 'gold');
}
export function goBase() {
  if (state.inV) {
    const V = VEHICLES[state.cur];
    ride.x = 0;
    ride.z = 62 + V.len / 2 + (V.fly ? 0 : 20);
    ride.yaw = 0;
    ride.speed = 0;
    ride.y = surfaceAt(ride.x, ride.z) + (V.fly ? ride.alt : 0);
    view.lookYaw = 0;
  } else {
    player.x = 0;
    player.z = 6;
    player.y = surfaceAt(0, 6);
    player.vy = 0;
    view.yaw = 0;
    view.pitch = -0.12;
  }
  toast('De volta à base inicial', 'gold');
}
export function sellAction() {
  const r = sellStock();
  if (r) toast(`Vendeu ${formatNumber(r.count)} bonecos por ${money(r.value)}`, 'gold');
  ui();
}
/** Apaga o save e devolve tudo ao estado inicial, sem recarregar a página. */
export function hardReset() {
  persistence.disabled = true;
  clearSave();
  replaceState();
  state.started = true;
  FINE.m.clear();
  COARSE.m.clear();
  FINE.lk = COARSE.lk = NaN;
  FINE.la = COARSE.la = null;
  REG.length = 0;
  snowState.gf = 0;
  chestSet.clear();
  for (const k in trackLast) delete trackLast[k];
  if (vehicle.obj) {
    scene.remove(vehicle.obj.g);
    vehicle.obj = null;
  }
  clearFleet();
  syncFleet(false);
  buildPostos();
  buildTool();
  resetStatues();
  Object.assign(player, { x: 0, z: 6, y: surfaceAt(0, 6), vy: 0 });
  Object.assign(view, { yaw: 0, pitch: -0.12, lookYaw: 0, lookPitch: 0 });
  Object.assign(ride, { x: 0, z: -12, yaw: 0, speed: 0, alt: 25 });
  earnings.rate = earnings.acc = 0;
  invalidateTerrain();
  forceDecorRegen();
  renderShop();
  ui();
  toggleShop(false);
  toast('Jogo recomeçado do zero.', 'gold');
  persistence.disabled = false;
  save();
}
