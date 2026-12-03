/**
 * Iluminação 2D: uma camada de escuridão (a cor e a força vêm do lugar) numa imagem pequena, em que cada
 * luz abre um buraco suave; depois o brilho colorido de cada luz somado por cima (modo "lighter"). As luzes
 * vêm do mapa (lâmpadas, cristais, frestas, com tremulação), do ácido, dos projéteis, dos clarões e
 * explosões, do jato da mochila e um pouco em volta do jogador (para nunca ficar no breu).
 */
const DOWN = 4; // a camada de escuridão é desenhada em 1/4 da resolução (e esticada, fica suave)

export function createLighting() {
  const buf = document.createElement('canvas');
  const g = buf.getContext('2d');
  const lights = [];

  /** Junta uma luz (coordenadas do mundo). i = força (0..1). */
  function add(x, y, r, color, i = 0.6) {
    if (lights.length < 220) lights.push({ x, y, r, color, i });
  }

  function render(ctx, view, cam, theme, time) {
    const dark = theme.dark || 0;
    const w = Math.ceil(view.w / DOWN),
      h = Math.ceil(view.h / DOWN);
    // 1) escuridão com os buracos das luzes
    if (dark > 0.01) {
      if (buf.width !== w || buf.height !== h) {
        buf.width = w;
        buf.height = h;
      }
      g.globalCompositeOperation = 'source-over';
      g.clearRect(0, 0, w, h);
      g.fillStyle = theme.ambient || '#000000';
      g.globalAlpha = dark;
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'destination-out';
      for (const l of lights) {
        const x = (l.x - cam.x) / DOWN,
          y = (l.y - cam.y) / DOWN,
          r = l.r / DOWN;
        if (x < -r || y < -r || x > w + r || y > h + r) continue;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, `rgba(0,0,0,${Math.min(1, l.i)})`);
        gr.addColorStop(0.55, `rgba(0,0,0,${Math.min(1, l.i) * 0.45})`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      g.globalCompositeOperation = 'source-over';
      ctx.save();
      ctx.setTransform(ctx.getTransform().a, 0, 0, ctx.getTransform().d, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(buf, 0, 0, w * DOWN, h * DOWN);
      ctx.restore();
    }
    // 2) brilho colorido somado
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const x = l.x,
        y = l.y,
        r = l.r * 0.8;
      if (x < cam.x - r || y < cam.y - r || x > cam.x + view.w + r || y > cam.y + view.h + r) continue;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, withAlpha(l.color, 0.22 * l.i * (0.6 + dark)));
      gr.addColorStop(1, withAlpha(l.color, 0));
      ctx.fillStyle = gr;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
    lights.length = 0;
    void time;
  }
  return { add, render, lights };
}

const cache = new Map();
/** '#rrggbb' + alfa → 'rgba(...)' (com cache das cores). */
export function withAlpha(color, a) {
  let c = cache.get(color);
  if (!c) {
    if (color.startsWith('#')) {
      const n = parseInt(color.length === 4 ? color.replace(/#(.)(.)(.)/, '#$1$1$2$2$3$3').slice(1) : color.slice(1, 7), 16);
      c = [n >> 16, (n >> 8) & 255, n & 255];
    } else c = (color.match(/\d+/g) || [255, 255, 255]).slice(0, 3).map(Number);
    cache.set(color, c);
  }
  return `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}
