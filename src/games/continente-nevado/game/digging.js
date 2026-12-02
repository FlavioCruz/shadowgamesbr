/** Escavar a pé (onde a câmera mira) ou com o veículo (na frente dele, ou embaixo do dirigível). */
import { t } from '../i18n.js';
import { clamp } from '../core/math.js';
import { volume } from '../core/format.js';
import { TOOLS, SLEDS, VEHICLES } from '../config/catalog.js';
import { digAt, surfaceAt } from '../world/snowField.js';
import { state, ride } from './state.js';
import { digging } from '../input/inputState.js';
import { rayHit } from './player.js';
import { vehicle } from './vehicleControl.js';
import { vCap, vRate, toolRate, sledCap } from './economy.js';
import { ring } from '../render/viewmodel.js';
import { place } from '../render/origin.js';
import { spray } from '../render/particles.js';
import { toast, floatAt } from '../ui/toast.js';
import { netDig } from '../net/session.js';
import { updateStrike, crushIce } from './iceGame.js';
import { noteDig } from './areas.js';
import { player } from './state.js';

export const digState = { digT: 0, gotAcc: 0, gotT: 0 };
/** Devolve se está escavando e o ponto mirado (a pé). */
export function updateDigging(dt, now) {
  /* escavar */
  const dg = digging();
  ring.visible = false;
  let hit = null;
  const inV = state.inV,
    V = state.cur >= 0 ? VEHICLES[state.cur] : null;
  if (!inV) {
    const T = TOOLS[state.tool];
    hit = rayHit(4.5 + T.r);
    // gelo na mira (antes da neve): golpes em vez de pazadas
    const snowT = hit ? Math.hypot(hit.x - player.x, hit.y - player.y - 1.62, hit.z - player.z) : Infinity;
    if (updateStrike(dt, dg, 4.5 + T.r, snowT, T)) {
      if (dg) digState.digT += dt * 9;
      return { dg, hit: null, ice: true };
    }
    if (hit) {
      ring.visible = true;
      place(ring, hit.x, hit.y + 0.04, hit.z);
      ring.scale.setScalar(T.r);
      ring.material.opacity = dg ? 0.8 : 0.4;
    }
    if (dg) {
      digState.digT += dt * 9;
      if (!hit) toast(t('Mire na neve para escavar.'), '', 'aim');
      else {
        const room = sledCap() - state.bag;
        if (room <= 1e-4) toast(t('Trenó cheio! Leve a neve até a fábrica ou um posto.'), 'warn', 'full');
        else {
          const vol = toolRate() * dt,
            got = digAt(hit.x, hit.z, T.r, vol, room);
          netDig(hit.x, hit.z, T.r, vol, room);
          state.bag += got;
          state.remP += got;
          if (got > 0) noteDig(hit.x, hit.z);
          digState.gotAcc += got; // (a neve voando a pé sai no ritmo da animação: render/viewmodel.js)
        }
      }
    }
    if (now - digState.gotT > 500 && digState.gotAcc > 0) {
      if (hit) floatAt(hit.x, hit.y + 0.5, hit.z, '+' + volume(digState.gotAcc), '#ffffff');
      digState.gotAcc = 0;
      digState.gotT = now;
    }
  } else if (dg) {
    const fx = -Math.sin(ride.yaw),
      fz = -Math.cos(ride.yaw);
    let px,
      pz,
      ok = true;
    if (V.fly) {
      px = ride.x;
      pz = ride.z;
      ok = ride.y - surfaceAt(px, pz) < 160;
      if (!ok) toast(t('Alto demais para sugar. Desça com X.'), 'warn', 'high');
    } else {
      const o = V.len / 2 + V.r * 0.5;
      px = ride.x + fx * o;
      pz = ride.z + fz * o;
    }
    if (ok) {
      const room = vCap(state.cur) - state.vc[state.cur];
      if (room <= 1e-3) toast(t('{vehicle} cheio! Leve a carga até um posto ou a fábrica.', { vehicle: V.n }), 'warn', 'full');
      else {
        const vol = vRate(state.cur) * dt,
          got = digAt(px, pz, V.r, vol, room);
        netDig(px, pz, V.r, vol, room);
        crushIce(px, surfaceAt(px, pz), pz, V.r, dt);
        state.vc[state.cur] += got;
        state.remP += got;
        if (got > 0) noteDig(px, pz);
        digState.gotAcc += got;
        if (got > 0 && Math.random() < dt * 30) spray(px, surfaceAt(px, pz), pz, 3, clamp(V.r / 3, 0.5, 14));
      }
    }
    if (now - digState.gotT > 500 && digState.gotAcc > 0) {
      floatAt(px, surfaceAt(px, pz) + V.r * 0.4 + 1, pz, '+' + volume(digState.gotAcc), '#ffffff');
      digState.gotAcc = 0;
      digState.gotT = now;
    }
  }
  if (vehicle.obj) {
    vehicle.obj.spin.forEach(([o]) => (o.rotation.y += dt * (dg && inV ? 9 : 0)));
    const hs = vehicle.obj.g.userData.hose;
    if (hs) {
      const on = inV && dg,
        hgt = Math.max(1, ride.y - surfaceAt(ride.x, ride.z));
      hs.visible = on;
      hs.scale.set(V.r * 0.5, hgt, V.r * 0.5);
      hs.position.y = -hgt / 2;
      hs.material.opacity = 0.3 + 0.2 * Math.sin(now * 0.02);
    }
  }
  return { dg, hit };
}
