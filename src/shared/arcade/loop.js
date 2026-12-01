/**
 * Laço do jogo com passo fixo: a física anda sempre em passos de `step` segundos (igual em monitores
 * de 60 ou 144 Hz) e o desenho acontece uma vez por quadro. Um quadro muito demorado (aba voltando
 * do segundo plano, máquina lenta) conta no máximo `maxFrame` segundos, para nada atravessar parede.
 */
export function createLoop({ update, render, step = 1 / 120, maxFrame = 0.1 }) {
  let last = 0,
    pending = 0,
    frameId = 0;

  function frame(now) {
    frameId = requestAnimationFrame(frame);
    pending += Math.min(maxFrame, Math.max(0, (now - last) / 1000));
    last = now;
    while (pending >= step) {
      update(step);
      pending -= step;
    }
    render();
  }

  return {
    start() {
      if (frameId) return;
      last = performance.now();
      frameId = requestAnimationFrame(frame);
    },
    stop() {
      cancelAnimationFrame(frameId);
      frameId = 0;
    }
  };
}
