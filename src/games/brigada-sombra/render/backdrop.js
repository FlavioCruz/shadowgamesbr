/**
 * O fundo de cada lugar, em camadas com parallax: o céu (degradê, sol, lua, planeta ou nebulosa, nuvens),
 * e três camadas de silhueta cada vez mais perto e mais nítidas (as de longe somem na névoa da cor do
 * horizonte). Cada lugar tem as suas formas: cidade com janelas acesas e antenas, refinaria com chaminés e
 * tochas, cânion com mesas em camadas, minas com estalactites e cristais, a nave com costelas e veias,
 * o simulador com torres de dados. Por cima, o que anda: luzes que piscam, fogo nas tochas, fumaça,
 * naves passando e cristais pulsando.
 */
const W = 1600;

const rgb = c => {
  if (c.startsWith('rgb')) return c.match(/\d+/g).slice(0, 3).map(Number);
  const n = parseInt(c.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const mix = (a, b, t) => {
  const A = rgb(a),
    B = rgb(b);
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)},${Math.round(A[1] + (B[1] - A[1]) * t)},${Math.round(A[2] + (B[2] - A[2]) * t)})`;
};

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x6d2b79f5) >>> 0) / 4294967296;
}

export function buildBackdrop(theme) {
  const horizon = theme.sky[1];
  const anim = []; // luzes que piscam, tochas, fumaça…
  const sky = makeSky(theme);
  const layers = [0, 1, 2].map(depth => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = 560;
    const g = c.getContext('2d');
    const haze = [0.62, 0.38, 0.12][depth];
    const base = [theme.far, theme.near, theme.rockDark][depth];
    const color = mix(base, horizon, haze);
    const r = rng(theme.shape.length * 1000 + depth * 77 + 5);
    (shapes[theme.shape] || shapes.blocks)(g, c, color, depth, r, theme, anim);
    // névoa no pé da camada
    const fog = g.createLinearGradient(0, c.height - 160, 0, c.height);
    fog.addColorStop(0, 'rgba(0,0,0,0)');
    fog.addColorStop(1, mix(horizon, '#000000', 0.2).replace('rgb', 'rgba').replace(')', `,${0.35 + depth * 0.1})`));
    g.fillStyle = fog;
    g.fillRect(0, c.height - 160, c.width, 160);
    return { canvas: c, par: [0.12, 0.3, 0.55][depth], depth };
  });
  return { sky, layers, anim, theme };
}

/** Céu desenhado uma vez (1600 × 700): degradê, astro, nuvens ou nebulosa e estrelas. */
function makeSky(theme) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = 700;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, c.height);
  gr.addColorStop(0, theme.sky[0]);
  gr.addColorStop(1, theme.sky[1]);
  g.fillStyle = gr;
  g.fillRect(0, 0, W, c.height);
  const r = rng(theme.shape.length * 31 + 2);
  if (theme.stars) {
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.6})`;
      const s = r() < 0.08 ? 2 : 1;
      g.fillRect(r() * W, r() * c.height * 0.7, s, s);
    }
  }
  const shape = theme.shape;
  if (shape === 'mesas') {
    // sol baixo e quente, com halo
    const sx = W * 0.72,
      sy = 360;
    const halo = g.createRadialGradient(sx, sy, 10, sx, sy, 420);
    halo.addColorStop(0, 'rgba(255,240,200,0.9)');
    halo.addColorStop(0.08, 'rgba(255,220,160,0.6)');
    halo.addColorStop(0.4, 'rgba(255,170,90,0.15)');
    halo.addColorStop(1, 'rgba(255,170,90,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, W, c.height);
    g.fillStyle = '#fff6dc';
    g.beginPath();
    g.arc(sx, sy, 46, 0, Math.PI * 2);
    g.fill();
    clouds(g, r, 'rgba(255,230,200,', 10, 240);
  } else if (shape === 'city') {
    // lua e planeta, nuvens noturnas
    planet(g, W * 0.2, 150, 90, '#5a6aa8', '#2a3460', true);
    g.fillStyle = '#e8eef8';
    g.beginPath();
    g.arc(W * 0.78, 120, 26, 0, Math.PI * 2);
    g.fill();
    const mh = g.createRadialGradient(W * 0.78, 120, 20, W * 0.78, 120, 140);
    mh.addColorStop(0, 'rgba(200,220,255,0.25)');
    mh.addColorStop(1, 'rgba(200,220,255,0)');
    g.fillStyle = mh;
    g.fillRect(0, 0, W, 400);
    clouds(g, r, 'rgba(70,80,130,', 12, 260);
  } else if (shape === 'ribs' || shape === 'blocks') {
    // nebulosa
    for (let i = 0; i < 9; i++) {
      const x = r() * W,
        y = r() * 420,
        rad = 120 + r() * 260;
      const ng = g.createRadialGradient(x, y, 0, x, y, rad);
      const col = shape === 'ribs' ? (i % 2 ? '200,80,255' : '255,80,180') : i % 2 ? '60,180,255' : '80,120,255';
      ng.addColorStop(0, `rgba(${col},0.16)`);
      ng.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = ng;
      g.fillRect(0, 0, W, c.height);
    }
    if (shape === 'blocks') {
      // grade de holograma no céu
      g.strokeStyle = 'rgba(90,200,255,0.07)';
      g.lineWidth = 1;
      for (let x = 0; x < W; x += 40) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, c.height);
        g.stroke();
      }
      for (let y = 0; y < c.height; y += 40) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(W, y);
        g.stroke();
      }
    } else planet(g, W * 0.65, 180, 130, '#7a3a9a', '#2a0f3a', false);
  } else if (shape === 'factory') {
    // céu de fumaça e brilho de fornalha no horizonte
    const fg = g.createLinearGradient(0, 380, 0, 700);
    fg.addColorStop(0, 'rgba(255,120,40,0)');
    fg.addColorStop(1, 'rgba(255,120,40,0.35)');
    g.fillStyle = fg;
    g.fillRect(0, 380, W, 320);
    clouds(g, r, 'rgba(60,40,30,', 16, 300);
  } else if (shape === 'cave') {
    // fundo da caverna: só brilhos de cristal ao longe
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(95,242,255,${0.1 + r() * 0.3})`;
      g.fillRect(r() * W, r() * c.height, 2, 2);
    }
  }
  return c;
}
function clouds(g, r, rgbaPrefix, n, maxY) {
  for (let i = 0; i < n; i++) {
    const x = r() * W,
      y = 60 + r() * maxY,
      w = 160 + r() * 260;
    for (let k = 0; k < 6; k++) {
      const cx = x + (r() - 0.5) * w,
        cy = y + (r() - 0.5) * 24,
        rad = 30 + r() * 50;
      const cg = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
      cg.addColorStop(0, rgbaPrefix + '0.18)');
      cg.addColorStop(1, rgbaPrefix + '0)');
      g.fillStyle = cg;
      g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
  }
}
function planet(g, x, y, rad, c0, c1, ring) {
  const pg = g.createRadialGradient(x - rad * 0.35, y - rad * 0.35, rad * 0.1, x, y, rad);
  pg.addColorStop(0, c0);
  pg.addColorStop(1, c1);
  g.fillStyle = pg;
  g.beginPath();
  g.arc(x, y, rad, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.08)';
  for (let k = 1; k < 5; k++) {
    g.beginPath();
    g.ellipse(x, y + (k - 2.5) * rad * 0.3, rad * Math.sqrt(1 - ((k - 2.5) * 0.3) ** 2), 3, 0, 0, Math.PI * 2);
    g.stroke();
  }
  if (ring) {
    g.strokeStyle = 'rgba(200,210,255,0.35)';
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(x, y, rad * 1.7, rad * 0.32, -0.25, 0, Math.PI * 2);
    g.stroke();
  }
}

const shapes = {
  city(g, c, color, depth, r, theme, anim) {
    const H = c.height;
    for (let x = 0; x < W; ) {
      const w = 50 + r() * (depth === 2 ? 140 : 100),
        h = (depth === 0 ? 180 : depth === 1 ? 140 : 90) + r() * (depth === 0 ? 260 : 200);
      g.fillStyle = color;
      g.fillRect(x, H - h, w, h);
      // topo: caixa d'água, antena ou degrau
      const t = r();
      if (t < 0.3) {
        g.fillRect(x + w * 0.2, H - h - 18, w * 0.25, 18);
        g.fillRect(x + w * 0.15, H - h - 22, w * 0.35, 4);
      } else if (t < 0.6) {
        g.fillRect(x + w * 0.5, H - h - 46, 3, 46);
        anim.push({ type: 'blink', layer: depth, x: x + w * 0.5 + 1, y: H - h - 46, color: '#ff4040', period: 1.2 + r() * 1.5, phase: r() * 6 });
      } else g.fillRect(x + w * 0.1, H - h - 12, w * 0.8, 12);
      // janelas
      const lit = depth === 0 ? 0.22 : depth === 1 ? 0.3 : 0.18;
      for (let wy = H - h + 10; wy < H - 14; wy += 14)
        for (let wx = x + 6; wx < x + w - 8; wx += 10)
          if (r() < lit) {
            g.fillStyle = r() < 0.8 ? `rgba(255,${190 + r() * 40 | 0},${90 + r() * 60 | 0},${0.35 + depth * 0.2})` : `rgba(140,200,255,${0.35 + depth * 0.2})`;
            g.fillRect(wx, wy, 5, 7);
          }
      // letreiro
      if (depth === 2 && r() < 0.2) {
        const col = r() < 0.5 ? '#ff4ad8' : '#4ad8ff';
        g.fillStyle = col;
        g.globalAlpha = 0.7;
        g.fillRect(x + 6, H - h + 20, Math.min(40, w - 12), 8);
        g.globalAlpha = 1;
        anim.push({ type: 'glow', layer: depth, x: x + 26, y: H - h + 24, color: col, period: 3 + r() * 3, phase: r() * 6, r: 30 });
      }
      x += w + r() * (depth === 0 ? 10 : 30);
    }
    if (depth === 1) for (let i = 0; i < 2; i++) anim.push({ type: 'ship', layer: depth, y: 80 + r() * 160, speed: 40 + r() * 60, phase: r() * W });
  },
  factory(g, c, color, depth, r, theme, anim) {
    const H = c.height;
    g.fillStyle = color;
    for (let x = 0; x < W; ) {
      const kind = r(),
        w = 60 + r() * 110,
        h = (depth === 0 ? 120 : 90) + r() * (depth === 0 ? 220 : 160);
      g.fillStyle = color;
      if (kind < 0.35) {
        // tanque redondo
        g.fillRect(x, H - h * 0.6, w, h * 0.6);
        g.beginPath();
        g.ellipse(x + w / 2, H - h * 0.6, w / 2, 14, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = mix(color, '#000000', 0.3);
        for (let k = 1; k < 4; k++) {
          g.beginPath();
          g.moveTo(x, H - h * 0.6 + k * 18);
          g.lineTo(x + w, H - h * 0.6 + k * 18);
          g.stroke();
        }
      } else if (kind < 0.65) {
        // chaminé com tocha ou fumaça
        g.fillRect(x + w * 0.4, H - h - 60, 16, h + 60);
        g.fillRect(x, H - h * 0.5, w, h * 0.5);
        if (r() < 0.6) anim.push({ type: 'flare', layer: depth, x: x + w * 0.4 + 8, y: H - h - 60 });
        else anim.push({ type: 'smoke', layer: depth, x: x + w * 0.4 + 8, y: H - h - 60 });
      } else {
        // galpão com treliça
        g.fillRect(x, H - h, w, h);
        g.strokeStyle = mix(color, '#000000', 0.35);
        g.lineWidth = 2;
        for (let k = 0; k < w; k += 16) {
          g.beginPath();
          g.moveTo(x + k, H - h);
          g.lineTo(x + k + 16, H - h + 22);
          g.stroke();
        }
        g.fillStyle = 'rgba(255,150,60,0.35)';
        for (let k = 0; k < 3; k++) if (r() < 0.6) g.fillRect(x + 8 + k * 20, H - h + 40, 10, 6);
      }
      // canos ligando
      g.fillStyle = mix(color, '#000000', 0.2);
      g.fillRect(x, H - 70 - depth * 10, w + 40, 6);
      x += w + 10 + r() * 30;
    }
  },
  mesas(g, c, color, depth, r) {
    const H = c.height;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, H);
    let x = 0;
    const pts = [];
    while (x <= W) {
      const top = H - (depth === 0 ? 260 : depth === 1 ? 190 : 110) - (r() < 0.35 ? r() * 120 : r() * 30);
      const w = 60 + r() * 120;
      pts.push([x, top], [x + 10, top], [x + w - 10, top], [x + w, top + 30 + r() * 40]);
      x += w;
    }
    for (const [px, py] of pts) g.lineTo(px, py);
    g.lineTo(W, H);
    g.fill();
    // estratos
    g.save();
    g.clip();
    for (let y = 0; y < H; y += 9) {
      g.fillStyle = y % 27 === 0 ? 'rgba(255,220,180,0.10)' : y % 18 === 0 ? 'rgba(0,0,0,0.10)' : 'rgba(0,0,0,0)';
      g.fillRect(0, y, W, 4);
    }
    const lg = g.createLinearGradient(0, 0, W, 0);
    lg.addColorStop(0, 'rgba(0,0,0,0.15)');
    lg.addColorStop(0.72, 'rgba(255,200,140,0.12)');
    lg.addColorStop(1, 'rgba(0,0,0,0.1)');
    g.fillStyle = lg;
    g.fillRect(0, 0, W, H);
    g.restore();
    if (depth === 2)
      for (let i = 0; i < 6; i++) {
        // árvore seca
        const tx = r() * W,
          ty = H - 100 - r() * 20;
        g.strokeStyle = color;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(tx, ty + 60);
        g.lineTo(tx, ty);
        g.lineTo(tx - 12, ty - 14);
        g.moveTo(tx, ty + 10);
        g.lineTo(tx + 14, ty - 6);
        g.stroke();
      }
  },
  cave(g, c, color, depth, r, theme, anim) {
    const H = c.height;
    g.fillStyle = color;
    g.fillRect(0, 0, W, 40 + depth * 20);
    for (let x = 0; x < W; x += 26 + r() * 40) {
      const h = 60 + r() * (depth === 0 ? 220 : 160);
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + 10 + r() * 14, h);
      g.lineTo(x + 34, 0);
      g.fill();
      const b = 40 + r() * 140;
      g.beginPath();
      g.moveTo(x + 10, H);
      g.lineTo(x + 22 + r() * 8, H - b);
      g.lineTo(x + 40, H);
      g.fill();
      if (r() < 0.25) {
        const cx = x + 20,
          cy = H - b * 0.5 - r() * 60;
        g.fillStyle = 'rgba(95,242,255,0.55)';
        g.fillRect(cx, cy, 3, 6);
        g.fillStyle = color;
        anim.push({ type: 'glow', layer: depth, x: cx + 1, y: cy + 3, color: '#5ff2ff', period: 2 + r() * 3, phase: r() * 6, r: 22 });
      }
    }
    g.fillRect(0, H - 50, W, 50);
    if (depth === 2) {
      // escoras de madeira da mina
      g.fillStyle = '#3a2a1a';
      for (let x = 60; x < W; x += 260) {
        g.fillRect(x, H - 300, 14, 300);
        g.fillRect(x + 120, H - 300, 14, 300);
        g.fillRect(x - 6, H - 306, 146, 14);
      }
    }
  },
  ribs(g, c, color, depth, r, theme, anim) {
    const H = c.height;
    g.fillStyle = color;
    for (let x = -40; x < W; x += 170 - depth * 20) {
      g.beginPath();
      g.moveTo(x, H);
      g.quadraticCurveTo(x + 10, H * 0.3, x + 90, -20);
      g.lineTo(x + 120, -20);
      g.quadraticCurveTo(x + 40, H * 0.3, x + 34, H);
      g.fill();
      g.fillStyle = `rgba(195,92,255,${0.15 + depth * 0.1})`;
      g.fillRect(x + 14, H * 0.45, 4, H * 0.5);
      g.fillStyle = color;
      anim.push({ type: 'pulse', layer: depth, x: x + 16, y: H * 0.7, color: '#c35cff', period: 2.5 + r() * 2, phase: r() * 6, r: 40 });
    }
    if (depth >= 1)
      for (let i = 0; i < 8; i++) {
        const px = r() * W,
          py = H - 40 - r() * 80;
        g.beginPath();
        g.ellipse(px, py, 14, 22, 0, 0, Math.PI * 2);
        g.fill();
      }
  },
  blocks(g, c, color, depth, r, theme, anim) {
    const H = c.height;
    for (let x = 0; x < W; x += 70 + r() * 60) {
      const w = 40 + r() * 50,
        h = 140 + r() * (depth === 0 ? 300 : 220);
      g.fillStyle = color;
      g.fillRect(x, H - h, w, h);
      g.strokeStyle = `rgba(90,200,255,${0.1 + depth * 0.08})`;
      g.strokeRect(x + 0.5, H - h + 0.5, w - 1, h);
      // faixas de dados
      for (let y = H - h + 12; y < H - 10; y += 18) if (r() < 0.5) {
        g.fillStyle = `rgba(79,208,255,${0.12 + depth * 0.1})`;
        g.fillRect(x + 6, y, w - 12, 2);
      }
      if (r() < 0.4) anim.push({ type: 'blink', layer: depth, x: x + w / 2, y: H - h - 4, color: '#4fd0ff', period: 0.8 + r() * 2, phase: r() * 6 });
    }
  }
};

/**
 * Desenha o fundo (no espaço da tela, já em unidades de view). cam = câmera; map = mapa (para o
 * deslocamento vertical das camadas); time = segundos.
 */
export function drawBackdrop(ctx, bd, cam, view, map, time) {
  const sky = bd.sky;
  const sx = -((cam.x * 0.03) % sky.width);
  for (let x = sx - sky.width; x < view.w; x += sky.width) ctx.drawImage(sky, x, 0, sky.width, view.h + 40);
  for (const l of bd.layers) {
    const cw = l.canvas.width;
    const px = -((cam.x * l.par) % cw);
    const py = view.h - l.canvas.height + 60 - (cam.y - (map.ph - view.h)) * l.par * 0.5;
    for (let x = px - cw; x < view.w; x += cw) ctx.drawImage(l.canvas, x, py);
    // o que anda nesta camada
    for (const a of bd.anim) {
      if (a.layer !== l.depth) continue;
      if (a.type === 'ship') {
        drawAnim(ctx, a, 0, py, time, l);
        continue;
      }
      const ax = (((a.x ?? 0) + px) % cw + cw) % cw;
      for (let rep = ax - cw; rep < view.w + cw; rep += cw) {
        if (rep < -60 || rep > view.w + 60) continue;
        const ay = py + (a.y ?? 0);
        drawAnim(ctx, a, rep, ay, time, l);
      }
    }
  }
}
function drawAnim(ctx, a, x, y, time, layer) {
  if (a.type === 'blink') {
    const on = Math.sin(time * ((Math.PI * 2) / a.period) + a.phase) > 0.6;
    if (!on) return;
    ctx.fillStyle = a.color;
    ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    const g = ctx.createRadialGradient(x, y, 0, x, y, 10);
    g.addColorStop(0, a.color + '88');
    g.addColorStop(1, a.color + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x - 10, y - 10, 20, 20);
  } else if (a.type === 'glow' || a.type === 'pulse') {
    const k = 0.5 + 0.5 * Math.sin(time * ((Math.PI * 2) / a.period) + a.phase);
    const g = ctx.createRadialGradient(x, y, 0, x, y, a.r);
    g.addColorStop(0, a.color + Math.round(40 + k * 70).toString(16).padStart(2, '0'));
    g.addColorStop(1, a.color + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x - a.r, y - a.r, a.r * 2, a.r * 2);
  } else if (a.type === 'flare') {
    const f = 0.7 + 0.3 * Math.sin(time * 13 + x) + Math.random() * 0.2;
    const g = ctx.createRadialGradient(x, y - 8 * f, 0, x, y - 8 * f, 22 * f);
    g.addColorStop(0, 'rgba(255,240,180,0.95)');
    g.addColorStop(0.4, 'rgba(255,140,40,0.7)');
    g.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 24, y - 40, 48, 48);
  } else if (a.type === 'smoke') {
    for (let k = 0; k < 6; k++) {
      const t = (time * 0.25 + k / 6) % 1;
      const sy = y - t * 120,
        sxx = x + Math.sin(t * 4 + k) * 10 + t * 30;
      const rad = 10 + t * 30;
      ctx.fillStyle = `rgba(60,50,48,${0.25 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(sxx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (a.type === 'ship') {
    const span = layer.canvas.width + 200;
    const sx = ((time * a.speed + a.phase) % span) - 100;
    const yy = y + a.y;
    ctx.fillStyle = '#0a0e1c';
    ctx.beginPath();
    ctx.moveTo(sx, yy);
    ctx.lineTo(sx - 26, yy + 4);
    ctx.lineTo(sx - 30, yy - 2);
    ctx.fill();
    if (Math.floor(time * 3) % 2) {
      ctx.fillStyle = '#ff5050';
      ctx.fillRect(sx - 30, yy - 3, 2, 2);
    }
    ctx.fillStyle = 'rgba(160,220,255,0.6)';
    ctx.fillRect(sx - 34, yy, 6, 2);
  }
}
