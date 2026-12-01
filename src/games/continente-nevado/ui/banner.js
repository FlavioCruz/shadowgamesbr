/** Letreiro grande no alto da tela para marcos (região nova, camada nova, área limpa). Um por vez. */
import { $ } from '../core/dom.js';

const queue = [];
let busy = false;
export function banner(kicker, title, sub = '') {
  queue.push([kicker, title, sub]);
  if (queue.length > 4) queue.shift();
  if (!busy) next();
}
function next() {
  const el = document.getElementById('banner'),
    item = queue.shift();
  if (!el || !item) {
    busy = false;
    return;
  }
  busy = true;
  el.querySelector('small').textContent = item[0];
  el.querySelector('b').textContent = item[1];
  el.querySelector('span').textContent = item[2];
  el.classList.remove('show');
  void el.offsetWidth; // reinicia a animação
  el.classList.add('show');
  setTimeout(next, 3600);
}
export const bannerEl = () => $('banner');
