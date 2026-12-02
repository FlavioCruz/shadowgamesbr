/** Baús enterrados a profundidades aleatórias. Aparecem quando você escava até eles. */
import { t } from '../i18n.js';
import { hash2 } from '../core/noise.js';
import { money } from '../core/format.js';
import { VEHICLES } from '../config/catalog.js';
import { groundAt, snowBaseAt } from '../world/terrain.js';
import { snowState, snowAt } from '../world/snowField.js';
import { state, player, chestSet } from '../game/state.js';
import { earnings } from '../game/economy.js';
import { lvl, inField } from '../world/level.js';
import { toast, floatAt } from '../ui/toast.js';
import { sfx } from '../ui/sound.js';
import { floatFrom } from '../ui/juice.js';
import { $ } from '../core/dom.js';
import { scene } from './renderer.js';
import { place } from './origin.js';
import { mat, mesh, B, VM } from './materials.js';
import { addOutline } from './toon.js';

const CHC = 300,
  chestPool = [];
for (let i = 0; i < 6; i++) {
  const g = new THREE.Group();
  g.add(
    mesh(B(1.2, 0.7, 0.8), VM.wood, 0, 0.35, 0),
    mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.2, 14, 1, false, 0, Math.PI), VM.wood, 0, 0.7, 0),
    mesh(B(0.1, 0.75, 0.84), VM.dark, -0.45, 0.37, 0),
    mesh(B(0.1, 0.75, 0.84), VM.dark, 0.45, 0.37, 0),
    mesh(B(0.22, 0.28, 0.1), mat.gold, 0, 0.62, 0.42)
  );
  g.children[1].rotation.z = Math.PI / 2;
  g.visible = false;
  addOutline(g);
  scene.add(g);
  chestPool.push({ g, c: null });
}
function chestOf(i, j) {
  if (hash2(i * 3 + 1, j * 5 + 2) > 0.2) return null;
  const key = i + ',' + j;
  if (chestSet.has(key)) return null;
  const x = (i + 0.15 + 0.7 * hash2(i, j + 11)) * CHC,
    z = (j + 0.15 + 0.7 * hash2(i + 11, j)) * CHC;
  if (x * x + z * z < 200 * 200) return null;
  if (lvl.on) return null; // modo Níveis: sem baús (o que aparece é o cenário enterrado)
  return { x, z, key, u: 0.15 + 0.75 * hash2(i + 5, j + 9) };
}
export function nearChests(Rr) {
  const ci = Math.floor(player.x / CHC),
    cj = Math.floor(player.z / CHC),
    n = Math.ceil(Rr / CHC),
    out = [];
  for (let j = cj - n; j <= cj + n; j++)
    for (let i = ci - n; i <= ci + n; i++) {
      const c = chestOf(i, j);
      if (c) {
        c.d = Math.hypot(c.x - player.x, c.z - player.z);
        if (c.d < Rr) out.push(c);
      }
    }
  return out.sort((a, b) => a.d - b.d);
}
export const chestInfo = { nearest: null };
let chestT = 0;
/** Mostra os baús próximos e coleta o que estiver ao alcance. (qx,qz) = posição de quem coleta. */
export function updateChests(dt, qx, qz, inV, V) {
  if ((chestT += dt) > 0.5) {
    chestT = 0;
    const cs = nearChests(state.det ? 3000 : 300);
    chestInfo.nearest = cs[0] || null;
    chestPool.forEach((p, i) => {
      p.c = cs[i] && cs[i].d < 250 ? cs[i] : null;
    });
  }
  for (const p of chestPool) {
    const c = p.c;
    if (!c) {
      p.g.visible = false;
      continue;
    }
    const g0 = groundAt(c.x, c.z),
      cyB = g0 + snowBaseAt(c.x, c.z) * (1 - snowState.gf) * c.u,
      sf = g0 + snowAt(c.x, c.z),
      gy = Math.min(cyB, sf);
    p.g.visible = sf < cyB + 0.9;
    place(p.g, c.x, gy, c.z);
    const rr = inV ? V.r + V.len / 2 : 3.5;
    if (p.g.visible && Math.hypot(qx - c.x, qz - c.z) < rr && (inV || Math.abs(player.y - gy) < 3)) {
      const v = Math.max(100, earnings.rate * 60);
      // baú também conta como ganho (temporada e total, de onde vêm os cristais)
      state.money += v;
      state.earned += v;
      state.totalEarned = (state.totalEarned || 0) + v;
      chestSet.add(c.key);
      state.chests = [...chestSet];
      toast(t('Baú enterrado! +{money}', { money: money(v) }), 'gold');
      sfx.chest();
      floatFrom($('sMoney'), '+' + money(v));
      floatAt(c.x, gy + 2, c.z, '+' + money(v), '#ffd166');
      p.c = null;
      p.g.visible = false;
      chestT = 9;
    }
  }
}
