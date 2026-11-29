/* Flocos de neve decorativos ao fundo da página (CSS anima, JS só espalha). */
export function addSnow(n = 40) {
  const box = document.createElement('div');
  box.className = 'snow';
  box.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < n; i++) {
    const f = document.createElement('i');
    const s = 2 + Math.random() * 5;
    f.style.cssText = `left:${Math.random() * 100}%;width:${s}px;height:${s}px;opacity:${0.35 + Math.random() * 0.5};` +
      `animation-duration:${8 + Math.random() * 10}s;animation-delay:${-Math.random() * 18}s`;
    box.append(f);
  }
  document.body.prepend(box);
}
