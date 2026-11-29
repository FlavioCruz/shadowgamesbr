/**
 * "Juice": números que sobem animados, um pulo no número quando entra dinheiro de uma vez,
 * partículas ao comprar e textos flutuando sobre o HUD. Respeita "reduzir movimento" do sistema.
 */
import { $ } from '../core/dom.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Contador animado: em vez de pular de 1.20K para 4.80K, o texto corre até o valor novo.
 * set(alvo) define para onde ir; tick(dt) anda a cada quadro.
 */
export function counter(el, format) {
  let shown = 0,
    target = 0,
    started = false;
  return {
    set(v) {
      target = v;
      if (!started || reduced()) {
        started = true;
        shown = v;
        el.textContent = format(shown);
      }
    },
    tick(dt) {
      if (shown === target) return;
      const diff = target - shown;
      // aproxima 12% da diferença a cada 1/60 s; quando falta pouco, encosta
      shown += diff * Math.min(1, dt * 7.5);
      if (Math.abs(target - shown) <= Math.max(0.5, Math.abs(target) * 1e-4)) shown = target;
      el.textContent = format(shown);
    },
    snap() {
      shown = target;
      el.textContent = format(shown);
    }
  };
}

/** Faz um elemento "pular" (escala rápida). */
export function pop(el, cls = 'pop') {
  if (!el || reduced()) return;
  el.classList.remove(cls);
  void el.offsetWidth; // reinicia a animação
  el.classList.add(cls);
}

/** Estoura flocos/brilhos a partir de um ponto da tela. */
export function burst(x, y, { n = 12, color = '#ffd166', spread = 70 } = {}) {
  if (reduced()) return;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.className = 'spark';
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5,
      r = spread * (0.5 + Math.random() * 0.6);
    p.style.cssText = `left:${x}px;top:${y}px;background:${color};--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r - 20}px`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 750);
  }
}

/** Texto que sobe a partir de um elemento do HUD (ex.: "+R$ 1.25K" saindo do dinheiro). */
export function floatFrom(el, txt, color = '#ffd166') {
  if (!el) return;
  const r = el.getBoundingClientRect(),
    d = document.createElement('div');
  d.className = 'float hudfloat';
  d.textContent = txt;
  d.style.color = color;
  d.style.left = r.left + r.width / 2 + 'px';
  d.style.top = r.top + r.height / 2 + 'px';
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1200);
}

/** Centro de um elemento na tela (para partículas). */
export function centerOf(el) {
  const r = (typeof el === 'string' ? $(el) : el).getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}
