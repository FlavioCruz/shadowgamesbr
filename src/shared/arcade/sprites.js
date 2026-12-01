/**
 * Desenha as naves (designs.js) no canvas. O corpo com brilho (o brilho é caro de calcular) vira uma
 * imagem guardada por desenho e tamanho; a chama dos motores, que tremula, é desenhada a cada quadro.
 */
const GLOW = 0.4; // alcance do brilho, em raios da nave
const OUTLINE_PX = 1.4;

function tracePolygon(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/** Pinta o desenho num canvas novo, já na densidade de pixels da tela. variant 'flash' = levou tiro. */
function renderSprite(design, radius, pixelScale, variant) {
  const half = radius * (1 + GLOW) + 2,
    size = Math.ceil(half * 2 * pixelScale),
    canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(pixelScale * radius, 0, 0, pixelScale * radius, size / 2, size / 2);
  ctx.lineJoin = 'round';
  ctx.shadowColor = design.glow;
  ctx.shadowBlur = radius * GLOW * 0.6 * pixelScale;
  for (const part of design.parts) {
    tracePolygon(ctx, part.points);
    ctx.fillStyle = part.fill;
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.lineWidth = OUTLINE_PX / radius;
  for (const part of design.parts) {
    tracePolygon(ctx, part.points);
    ctx.strokeStyle = part.line || design.line;
    ctx.stroke();
  }
  if (variant === 'flash') {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-2, -2, 4, 4);
  }
  return { canvas, half };
}

function drawFlame(ctx, x, y, width, length, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - width, y);
  ctx.lineTo(x, y + length);
  ctx.lineTo(x + width, y);
  ctx.closePath();
  ctx.fill();
}
function drawFlames(ctx, design, thrust) {
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, size] of design.engines) {
    const length = size * (1.4 + 3 * thrust) * (0.8 + 0.4 * Math.random());
    drawFlame(ctx, x, y, size, length, design.flame[1]);
    drawFlame(ctx, x, y, size * 0.5, length * 0.6, design.flame[0]);
  }
  ctx.globalCompositeOperation = 'source-over';
}

/** Cache de imagens das naves para uma tela (refeito quando a escala da tela muda). */
export function createSprites(view) {
  const cache = new Map();
  let cachedScale = 0;

  function spriteFor(design, radius, variant) {
    if (view.pixelScale !== cachedScale) {
      cache.clear();
      cachedScale = view.pixelScale;
    }
    const key = `${design.id}|${radius}|${variant}`;
    if (!cache.has(key)) cache.set(key, renderSprite(design, radius, cachedScale, variant));
    return cache.get(key);
  }

  /**
   * Desenha uma nave. angle 0 = nariz para cima; thrust (0–1) acende os motores; flash pisca em branco;
   * squash achata na horizontal (o "bater de asas" dos invasores).
   */
  function drawShip(ctx, design, { x, y, radius, angle = 0, thrust = 0, flash = false, alpha = 1, squash = 1 }) {
    const sprite = spriteFor(design, radius, flash ? 'flash' : 'normal');
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha;
    if (thrust > 0) {
      ctx.save();
      ctx.scale(radius, radius);
      drawFlames(ctx, design, thrust);
      ctx.restore();
    }
    ctx.scale(squash, 1);
    ctx.drawImage(sprite.canvas, -sprite.half, -sprite.half, sprite.half * 2, sprite.half * 2);
    ctx.restore();
  }

  return { drawShip };
}

/** Desenha um desenho de nave centrado num canvas pequeno (ícones do menu e do placar). */
export function paintIcon(canvas, design, { angle = 0 } = {}) {
  const pixelRatio = Math.min(2, globalThis.devicePixelRatio || 1),
    cssSize = canvas.clientWidth || canvas.width,
    radius = cssSize / 2 / (1 + GLOW) - 1;
  canvas.width = canvas.height = Math.round(cssSize * pixelRatio);
  const ctx = canvas.getContext('2d'),
    sprite = renderSprite(design, radius, pixelRatio, 'normal');
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.translate(cssSize / 2, cssSize / 2);
  ctx.rotate(angle);
  ctx.drawImage(sprite.canvas, -sprite.half, -sprite.half, sprite.half * 2, sprite.half * 2);
}
