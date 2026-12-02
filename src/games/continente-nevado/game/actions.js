/** Ações de alto nível disparadas pelo jogador: voltar à base, teletransportar, vender, recomeçar, novo inverno. */
import { t } from '../i18n.js';
import { money, volume, formatNumber } from '../core/format.js';
import { VEHICLES } from '../config/catalog.js';
import { FINE, COARSE, REG, snowState, trackLast, surfaceAt, LOOSE_F, LOOSE_C } from '../world/snowField.js';
import { resetIce, bindIceSave } from '../world/ice.js';
import { unloadIceBonus } from './iceGame.js';
import { lvl } from '../world/level.js';
import { isLevels } from '../config/mode.js';
import { isClient, netUnload, netAct } from '../net/session.js';
import { state, replaceState, player, ride, view, chestSet, KEEP_ON_PRESTIGE, KEEP_ON_LEVEL } from './state.js';
import { loadNow, sellStock, sellHopper, earnings, prestigeGain, incomeMult, applyPerks } from './economy.js';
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
import { ui, hudSnap } from '../ui/hud.js';
import { sfx } from '../ui/sound.js';
import { burst, floatFrom, centerOf } from '../ui/juice.js';
import { $ } from '../core/dom.js';

export function teleport() {
  if (!state.tele) return;
  const l = loadNow();
  if (l <= 0) return;
  const extra = unloadIceBonus(); // gelo vale mais que a neve
  if (isClient()) netUnload(l + extra);
  else state.hop += l + extra;
  if (state.inV) state.vc[state.cur] = 0;
  else state.bag = 0;
  toast(t('{snow} teletransportados para a fábrica', { snow: volume(l) }), 'gold');
}
export function goBase() {
  if (state.inV) {
    const V = VEHICLES[state.cur];
    ride.x = 0;
    // no modo Níveis, na entrada do campo, de frente para a neve; no Infinito, ao sul da base
    ride.z = lvl.on ? lvl.z1 - V.len / 2 - 2 : 62 + V.len / 2 + (V.fly ? 0 : 20);
    ride.yaw = 0;
    ride.speed = 0;
    ride.y = surfaceAt(ride.x, ride.z) + (V.fly ? ride.alt : 0);
    view.lookYaw = 0;
  } else {
    const sp = lvl.on ? lvl.spawn : { x: 0, z: 6 };
    player.x = sp.x;
    player.z = sp.z;
    player.y = surfaceAt(sp.x, sp.z);
    player.vy = 0;
    view.yaw = 0;
    view.pitch = -0.12;
  }
  toast(t('De volta à base inicial'), 'gold');
}
export function sellAction() {
  if (isClient()) return void netAct('sell'); // o caixa é da sala
  const r = sellStock();
  if (r) {
    toast(t('Vendeu {n} bonecos por {money}', { n: formatNumber(r.count), money: money(r.value) }), 'gold');
    sfx.coin();
    floatFrom($('sMoney'), '+' + money(r.value));
  }
  ui();
}
/** Vende toda a neve do funil pela metade do preço dos bonecos que ela daria. */
export function sellHopperAction() {
  if (isClient()) return void netAct('sellHop');
  const r = sellHopper();
  if (r) {
    toast(t('Vendeu {snow} do funil por {money}', { snow: volume(r.vol), money: money(r.value) }), 'gold');
    sfx.coin();
    floatFrom($('sMoney'), '+' + money(r.value));
  }
  ui();
}
/**
 * Devolve o mundo ao início sem recarregar a página. `keep` são os campos que sobrevivem
 * (nada no "recomeçar do zero"; cristais e estatísticas no novo inverno).
 */
function resetWorld(keep = {}) {
  persistence.disabled = true;
  replaceState(keep);
  state.started = true;
  FINE.m.clear();
  COARSE.m.clear();
  LOOSE_F.m.clear();
  LOOSE_C.m.clear();
  FINE.lk = COARSE.lk = NaN;
  FINE.la = COARSE.la = null;
  REG.length = 0;
  resetIce();
  bindIceSave(state.ice);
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
  hudSnap(); // o dinheiro vai direto a zero, sem animação descendo
  toggleShop(false);
  persistence.disabled = false;
  save();
}
/** Apaga o save e devolve tudo ao estado inicial (no modo Níveis, volta ao nível 1). */
export function hardReset() {
  clearSave();
  if (isLevels()) {
    persistence.disabled = true; // o nível muda: recarrega a página para montar o nível 1
    location.reload();
    return;
  }
  resetWorld();
  toast(t('Jogo recomeçado do zero.'), 'gold');
}
/**
 * Modo Níveis: passa para o próximo nível. Tudo recomeça (com as mãos), menos o número do nível e os
 * tempos; o multiplicador de dinheiro vem do número do nível. Recarrega a página para montar o mapa.
 */
export function advanceLevel(reload = true) {
  const keep = {};
  for (const k of KEEP_ON_LEVEL) keep[k] = state[k];
  keep.lvTimes = [...(state.lvTimes || []), Math.round(state.lvT)];
  keep.lv = (state.lv || 1) + 1;
  persistence.disabled = true;
  replaceState(keep);
  FINE.m.clear();
  COARSE.m.clear();
  snowState.gf = 0;
  Object.assign(player, { x: 0, z: 6, vy: 0 });
  Object.assign(view, { yaw: 0, pitch: -0.12 });
  Object.assign(ride, { x: 0, z: -12, yaw: 0, alt: 25 });
  persistence.disabled = false;
  save();
  persistence.disabled = true;
  if (reload) location.reload();
}
/**
 * Novo inverno (prestígio): o continente volta a ficar soterrado e tudo recomeça,
 * mas os Cristais de Gelo ganhos ficam e aumentam a renda para sempre.
 */
export function newWinter() {
  const gain = prestigeGain();
  if (gain < 1) return false;
  const keep = {};
  for (const k of KEEP_ON_PRESTIGE) keep[k] = state[k];
  keep.crystals = (state.crystals || 0) + gain;
  keep.prestiges = (state.prestiges || 0) + 1;
  resetWorld(keep);
  applyPerks(); // lembranças: começa com vendedor, ferramentas, detector… conforme os cristais
  buildTool();
  renderShop();
  ui();
  sfx.prestige();
  const [x, y] = centerOf(document.body);
  burst(x, y, { n: 36, color: '#9fd3ff', spread: 260 });
  burst(x, y, { n: 18, color: '#ffffff', spread: 180 });
  toast(t('Novo inverno! +{n} Cristais de Gelo. Renda ×{mult}', { n: formatNumber(gain), mult: incomeMult().toFixed(1) }), 'gold');
  return true;
}
