/** Avisos curtos no topo da tela e números que sobem a partir de um ponto do mundo. */
import { $ } from '../core/dom.js';
import { camera } from '../render/renderer.js';
import { origin } from '../render/origin.js';

const lastToast = {};
export function toast(msg, cls = '', key) {
  const now = performance.now();
  if (key) {
    if (now - (lastToast[key] || 0) < 3500) return;
    lastToast[key] = now;
  }
  const t = document.createElement('div');
  t.className = 'toast ' + cls;
  t.textContent = msg;
  $('toasts').prepend(t);
  const ts = $('toasts').children;
  while (ts.length > 3) ts[ts.length - 1].remove();
  setTimeout(() => t.remove(), 3000);
}
const VV = new THREE.Vector3();
export function floatAt(x, y, z, txt, color) {
  VV.set(x - origin.x, y, z - origin.z).project(camera);
  if (VV.z > 1 || Math.abs(VV.x) > 1.2) return;
  const d = document.createElement('div');
  d.className = 'float';
  d.textContent = txt;
  d.style.color = color;
  d.style.left = ((VV.x + 1) / 2) * innerWidth + 'px';
  d.style.top = ((1 - VV.y) / 2) * innerHeight + 'px';
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1200);
}
