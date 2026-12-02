/** Minimapa em relevo sombreado, com escalas de 1 km até o continente inteiro. */
import { t } from '../i18n.js';
import { $ } from '../core/dom.js';
import { clamp, lerp } from '../core/math.js';
import { distanceLabel } from '../core/format.js';
import { MAP_HALF } from '../config/constants.js';
import { groundAt, snowBaseAt } from '../world/terrain.js';
import { snowState, snowAt } from '../world/snowField.js';
import { state, player, ride, view } from '../game/state.js';
import { stations } from '../render/postos.js';
import { chestInfo } from '../render/chests.js';
import { lvl, levelView } from '../world/level.js';

const MAPR = [1000, 10000, 100000, 5e5];
/** No modo Níveis, a primeira escala mostra o nível inteiro (para achar a neve que falta). */
export function levelMapScales() {
  if (!lvl.on) return;
  const r = Math.ceil(levelView().r / 10) * 10;
  MAPR.splice(0, MAPR.length, r, Math.max(1000, r * 4));
  $('mapScale').textContent = t('raio {distance}', { distance: distanceLabel(MAPR[mapI]) });
}
let mapI = 0;
export const mapTimer = { t: 9 };
export const nextMap = () => {
  mapI = (mapI + 1) % MAPR.length;
  $('mapScale').textContent = t('raio {distance}', { distance: distanceLabel(MAPR[mapI]) });
  mapTimer.t = 9;
};
$('mapBtn').addEventListener('click', nextMap);
const mctx = $('map').getContext('2d'),
  mimg = mctx.createImageData(64, 64);
export function drawMap() {
  const Rm = MAPR[mapI],
    // no modo Níveis, a escala do nível fica parada no centro do nível (o mapa todo aparece)
    fixed = lvl.on && mapI === 0,
    cx = fixed ? levelView().cx : state.inV ? ride.x : player.x,
    cz = fixed ? levelView().cz : state.inV ? ride.z : player.z,
    g = new Float32Array(4096),
    sn = new Float32Array(4096);
  for (let j = 0; j < 64; j++)
    for (let i = 0; i < 64; i++) {
      const x = cx + ((i - 31.5) / 32) * Rm,
        z = cz + ((j - 31.5) / 32) * Rm,
        k = j * 64 + i;
      if (Math.abs(x) > MAP_HALF || Math.abs(z) > MAP_HALF) {
        g[k] = NaN;
        continue;
      }
      g[k] = groundAt(x, z);
      sn[k] = Rm <= 10000 ? snowAt(x, z) : snowBaseAt(x, z) * (1 - snowState.gf);
    }
  const px = Rm / 32;
  for (let k = 0; k < 4096; k++) {
    const i = k % 64,
      o = k * 4;
    if (isNaN(g[k])) {
      mimg.data[o] = 20;
      mimg.data[o + 1] = 32;
      mimg.data[o + 2] = 59;
      mimg.data[o + 3] = 255;
      continue;
    }
    const gl = i > 0 && !isNaN(g[k - 1]) ? g[k - 1] : g[k],
      sh = clamp(1 + ((gl + (i > 0 ? sn[k - 1] : sn[k]) - g[k] - sn[k]) / px) * 1.6, 0.6, 1.25),
      t = clamp(sn[k] / 2500),
      bare = sn[k] < 0.05;
    const r = bare ? 110 : lerp(250, 150, t),
      gg = bare ? 102 : lerp(247, 196, t),
      b = bare ? 84 : lerp(252, 236, t);
    mimg.data[o] = r * sh;
    mimg.data[o + 1] = gg * sh;
    mimg.data[o + 2] = b * sh;
    mimg.data[o + 3] = 255;
  }
  mctx.putImageData(mimg, 0, 0);
  const dot = (x, z, c, s) => {
    const u = ((x - cx) / Rm) * 32 + 32,
      v = ((z - cz) / Rm) * 32 + 32;
    if (u < 0 || v < 0 || u > 64 || v > 64) return;
    mctx.fillStyle = c;
    mctx.fillRect(u - s / 2, v - s / 2, s, s);
  };
  stations().forEach(s => dot(s.x, s.z, s.fac ? '#ffd166' : '#e5483d', 3));
  if (state.cur >= 0 && !state.inV) dot(ride.x, ride.z, '#2f5fb3', 3);
  if (state.det && chestInfo.nearest) dot(chestInfo.nearest.x, chestInfo.nearest.z, '#ff9f1c', 2);
  mctx.save();
  // o jogador fica no centro, menos na escala parada do nível
  const me = [state.inV ? ride.x : player.x, state.inV ? ride.z : player.z];
  mctx.translate(((me[0] - cx) / Rm) * 32 + 32, ((me[1] - cz) / Rm) * 32 + 32);
  mctx.rotate(-(state.inV ? ride.yaw + view.lookYaw : view.yaw));
  mctx.fillStyle = '#e5483d';
  mctx.beginPath();
  mctx.moveTo(0, -4);
  mctx.lineTo(3, 3);
  mctx.lineTo(-3, 3);
  mctx.fill();
  mctx.restore();
}
