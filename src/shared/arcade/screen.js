/**
 * A tela: um canvas 2D com tamanho lógico (o jogo pensa em `width × height` unidades), ajustado ao
 * espaço disponível sem distorcer e nítido em telas de alta densidade.
 *
 * adaptive: em vez de faixas pretas, o lado menor fica com o tamanho pedido e o maior acompanha o
 * formato da tela (até `maxRatio` vezes o menor). Serve para mundos sem bordas fixas.
 */
const MAX_PIXEL_RATIO = 2;

export function createScreen({ canvas, stage, container, width, height, adaptive = false, maxRatio = 1.8 }) {
  const ctx = canvas.getContext('2d');
  const view = { width, height, scale: 1, pixelScale: 1 };
  const listeners = [];

  function adaptLogicalSize(boxWidth, boxHeight) {
    const shortSide = Math.min(width, height),
      ratio = Math.min(maxRatio, Math.max(boxWidth, boxHeight) / Math.min(boxWidth, boxHeight)),
      longSide = Math.round(shortSide * ratio);
    view.width = boxWidth >= boxHeight ? longSide : shortSide;
    view.height = boxWidth >= boxHeight ? shortSide : longSide;
  }

  function resize() {
    const box = container.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) return;
    if (adaptive) adaptLogicalSize(box.width, box.height);
    view.scale = Math.min(box.width / view.width, box.height / view.height);
    const cssWidth = Math.floor(view.width * view.scale),
      cssHeight = Math.floor(view.height * view.scale),
      pixelRatio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
    view.pixelScale = view.scale * pixelRatio;
    stage.style.width = cssWidth + 'px';
    stage.style.height = cssHeight + 'px';
    canvas.width = Math.round(cssWidth * pixelRatio);
    canvas.height = Math.round(cssHeight * pixelRatio);
    listeners.forEach(listener => listener(view));
  }

  /** Começa um quadro: escala para as unidades lógicas e pinta o fundo. */
  function beginFrame(background) {
    ctx.setTransform(view.pixelScale, 0, 0, view.pixelScale, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, view.width, view.height);
  }

  new ResizeObserver(resize).observe(container);
  resize();
  return { ctx, view, beginFrame, onResize: listener => listeners.push(listener) };
}
