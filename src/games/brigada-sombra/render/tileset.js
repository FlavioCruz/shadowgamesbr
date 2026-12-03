/**
 * Os blocos do mapa pintados uma vez numa imagem só, com material de verdade: textura com ruído, painéis e
 * rebites, chapas enferrujadas, camadas de arenito, casco alienígena com veias que brilham, concreto
 * manchado, rocha com veios de cristal. Bordas com contorno e bisel, sombra de contato nos cantos (também
 * no ar em volta, escurecendo o fundo), decoração em cima (luminárias, canos, barris, capim, pedrinhas,
 * cristais, casulos) e embaixo (estalactites, cabos, lâmpadas penduradas), plataformas de grade, tábua ou
 * membrana, espinhos de metal.
 *
 * Devolve { canvas, lights }: as luzes fixas (lâmpadas, cristais, frestas) vão para a iluminação.
 */
import { TILE, SOLID, PLATFORM, SPIKES, ACID, cellAt } from '../core/tiles.js';

const T = TILE;

function hash(x, y, s = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const hex = c => {
  const n = parseInt(c.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const mix = (a, b, t) => {
  const A = hex(a),
    B = hex(b);
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)},${Math.round(A[1] + (B[1] - A[1]) * t)},${Math.round(A[2] + (B[2] - A[2]) * t)})`;
};
const shade = (c, k) => {
  const [r, g, b] = hex(c);
  const f = v => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
};

/** Textura de ruído (128 × 128, repete sem emenda) entre duas cores. */
function noiseTexture(c0, c1, seed, grain = 1) {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const img = g.createImageData(S, S);
  const A = hex(c0),
    B = hex(c1);
  const val = (x, y, f) => {
    const xi = Math.floor(x / f),
      yi = Math.floor(y / f);
    const xf = x / f - xi,
      yf = y / f - yi;
    const n = S / f;
    const h = (i, j) => hash(((i % n) + n) % n, ((j % n) + n) % n, seed + f);
    const sx = xf * xf * (3 - 2 * xf),
      sy = yf * yf * (3 - 2 * yf);
    return h(xi, yi) * (1 - sx) * (1 - sy) + h(xi + 1, yi) * sx * (1 - sy) + h(xi, yi + 1) * (1 - sx) * sy + h(xi + 1, yi + 1) * sx * sy;
  };
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let v = val(x, y, 32) * 0.45 + val(x, y, 16) * 0.3 + val(x, y, 8) * 0.17 + val(x, y, 4) * 0.08 * grain;
      v += (hash(x, y, seed + 9) - 0.5) * 0.16 * grain;
      v = Math.max(0, Math.min(1, v));
      const i = (y * S + x) * 4;
      img.data[i] = A[0] + (B[0] - A[0]) * v;
      img.data[i + 1] = A[1] + (B[1] - A[1]) * v;
      img.data[i + 2] = A[2] + (B[2] - A[2]) * v;
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  return c;
}

export function paintMap(m, theme) {
  const canvas = document.createElement('canvas');
  canvas.width = m.pw;
  canvas.height = m.ph;
  const g = canvas.getContext('2d');
  const lights = [];
  const mat = theme.material || 'rock';
  const tex = g.createPattern(noiseTexture(theme.rockDark, theme.rock, mat.length * 7 + 3, mat === 'panel' || mat === 'basemetal' ? 0.5 : 1.2), 'repeat');
  const solid = (cx, cy) => cellAt(m, cx, cy) === SOLID;
  const glow = theme.glow || theme.top;

  /* 1) sombra de contato no ar em volta dos blocos (escurece o fundo nos cantos) */
  for (let cy = 0; cy < m.h; cy++)
    for (let cx = 0; cx < m.w; cx++) {
      if (cellAt(m, cx, cy) === SOLID) continue;
      const x = cx * T,
        y = cy * T;
      const below = solid(cx, cy + 1),
        above = solid(cx, cy - 1),
        left = solid(cx - 1, cy),
        right = solid(cx + 1, cy);
      if (below) {
        const gr = g.createLinearGradient(0, y + T, 0, y + T - 18);
        gr.addColorStop(0, 'rgba(0,0,0,0.32)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x, y + T - 18, T, 18);
      }
      if (above) {
        const gr = g.createLinearGradient(0, y, 0, y + 26);
        gr.addColorStop(0, 'rgba(0,0,0,0.42)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x, y, T, 26);
      }
      if (left) {
        const gr = g.createLinearGradient(x, 0, x + 14, 0);
        gr.addColorStop(0, 'rgba(0,0,0,0.25)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x, y, 14, T);
      }
      if (right) {
        const gr = g.createLinearGradient(x + T, 0, x + T - 14, 0);
        gr.addColorStop(0, 'rgba(0,0,0,0.25)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x + T - 14, y, 14, T);
      }
    }

  /* 2) blocos */
  for (let cy = 0; cy < m.h; cy++)
    for (let cx = 0; cx < m.w; cx++) {
      const k = m.cells[cy * m.w + cx];
      const x = cx * T,
        y = cy * T;
      if (k === SOLID) solidCell(g, m, cx, cy, x, y, theme, mat, tex, lights, glow);
      else if (k === PLATFORM) platformCell(g, m, cx, cy, x, y, theme, mat);
      else if (k === SPIKES) spikesCell(g, x, y, mat);
    }

  /* 3) decoração em cima e embaixo dos blocos */
  for (let cy = 1; cy < m.h; cy++)
    for (let cx = 0; cx < m.w; cx++) {
      if (cellAt(m, cx, cy) !== SOLID) continue;
      const x = cx * T,
        y = cy * T;
      if (cellAt(m, cx, cy - 1) === 0 && cellAt(m, cx, cy - 2) === 0 && hash(cx, cy, 77) < 0.2) decoTop(g, x, y, theme, cx, cy, lights, glow);
      if (cellAt(m, cx, cy + 1) === 0 && cellAt(m, cx, cy + 2) === 0 && hash(cx, cy, 78) < 0.22) decoBottom(g, x, y + T, theme, cx, cy, lights, glow);
    }
  return { canvas, lights };
}

/* ------------------------------------------------------------------ bloco sólido */

function solidCell(g, m, cx, cy, x, y, theme, mat, tex, lights, glow) {
  const up = cellAt(m, cx, cy - 1) !== SOLID,
    down = cellAt(m, cx, cy + 1) !== SOLID,
    left = cellAt(m, cx - 1, cy) !== SOLID,
    right = cellAt(m, cx + 1, cy) !== SOLID;
  g.fillStyle = tex;
  g.fillRect(x, y, T, T);
  const h = hash(cx, cy);
  if (mat === 'panel' || mat === 'basemetal') {
    // painel com bisel e rebites; frestas que brilham às vezes
    const pad = 2;
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.fillRect(x + pad, y + pad, T - pad * 2, T - pad * 2);
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.fillRect(x + pad, y + pad, T - pad * 2, 1);
    g.fillRect(x + pad, y + pad, 1, T - pad * 2);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(x + pad, y + T - pad - 1, T - pad * 2, 1);
    g.fillRect(x + T - pad - 1, y + pad, 1, T - pad * 2);
    g.fillStyle = 'rgba(0,0,0,0.5)';
    for (const [rx, ry] of [
      [5, 5],
      [T - 6, 5],
      [5, T - 6],
      [T - 6, T - 6]
    ])
      g.fillRect(x + rx, y + ry, 2, 2);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    for (const [rx, ry] of [
      [5, 5],
      [T - 6, 5]
    ])
      g.fillRect(x + rx, y + ry, 1, 1);
    if (h < 0.12) {
      // grade de ventilação
      g.fillStyle = 'rgba(0,0,0,0.45)';
      for (let i = 0; i < 4; i++) g.fillRect(x + 8, y + 9 + i * 4, T - 16, 2);
    } else if (h < 0.2) {
      // fresta brilhando
      g.fillStyle = mat === 'basemetal' ? '#ff5a3a' : glow;
      g.globalAlpha = 0.85;
      g.fillRect(x + 6, y + T / 2, T - 12, 1.5);
      g.globalAlpha = 1;
      lights.push({ x: x + T / 2, y: y + T / 2, r: 46, color: mat === 'basemetal' ? '#ff5a3a' : glow, i: 0.5, flicker: mat === 'basemetal' ? 2 : 0 });
    }
  } else if (mat === 'rust') {
    // chapa com manchas de ferrugem, rebites na borda e riscos
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(x, y, T, 1);
    g.fillRect(x, y, 1, T);
    // ferrugem: escorrida irregular (só em parte das chapas) e pontinhos
    if (h < 0.45) {
      const rx = x + 4 + hash(cx, cy, 1) * (T - 8);
      const gr = g.createLinearGradient(0, y, 0, y + T);
      gr.addColorStop(0, 'rgba(150,60,20,0.35)');
      gr.addColorStop(1, 'rgba(150,60,20,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(rx - 3, y);
      g.lineTo(rx + 3, y);
      g.lineTo(rx + 1 + hash(cx, cy, 2) * 3, y + T * (0.5 + h));
      g.lineTo(rx - 1, y + T * (0.4 + h));
      g.fill();
    }
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? 'rgba(170,80,30,0.4)' : 'rgba(80,35,12,0.4)';
      g.fillRect(x + hash(cx, cy, i + 30) * T, y + hash(cy, cx, i + 30) * T, 1 + hash(i, cx, cy) * 2, 1 + hash(cy, i, cx) * 2);
    }
    g.fillStyle = 'rgba(30,18,10,0.6)';
    for (let i = 4; i < T; i += 9) g.fillRect(x + i, y + 3, 2, 2);
    g.strokeStyle = 'rgba(255,220,170,0.08)';
    g.beginPath();
    g.moveTo(x + h * T, y + 6);
    g.lineTo(x + h * T + 10, y + 20);
    g.stroke();
  } else if (mat === 'sandstone') {
    // camadas de arenito (pela altura), rachaduras e pedrinhas
    const band = Math.floor((cy * T) / 11);
    for (let yy = 0; yy < T; yy += 4) {
      const b = Math.floor((cy * T + yy) / 11);
      g.fillStyle = b % 3 === 0 ? 'rgba(255,200,140,0.10)' : b % 3 === 1 ? 'rgba(90,30,15,0.12)' : 'rgba(0,0,0,0)';
      g.fillRect(x, y + yy, T, 4);
    }
    void band;
    if (h < 0.3) {
      g.strokeStyle = 'rgba(60,20,10,0.45)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x + h * T * 3, y + 2);
      g.lineTo(x + 8 + h * 20, y + 12);
      g.lineTo(x + 4 + h * 25, y + 24);
      g.stroke();
    }
    for (let i = 0; i < 3; i++) {
      g.fillStyle = 'rgba(255,220,170,0.18)';
      g.fillRect(x + hash(cx, cy, i + 20) * (T - 3), y + hash(cy, cx, i + 20) * (T - 3), 2, 2);
    }
  } else if (mat === 'alien') {
    // casco orgânico: costelas curvas e veias que brilham
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x + T / 2, y + T + 8, 22, Math.PI * 1.15, Math.PI * 1.85);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.06)';
    g.beginPath();
    g.arc(x + T / 2, y + T + 6, 22, Math.PI * 1.2, Math.PI * 1.6);
    g.stroke();
    if (h < 0.22) {
      g.strokeStyle = glow;
      g.globalAlpha = 0.7;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, y + h * T * 4);
      g.bezierCurveTo(x + 10, y + 4, x + 20, y + 28, x + T, y + (1 - h) * T * 0.8);
      g.stroke();
      g.globalAlpha = 1;
      lights.push({ x: x + T / 2, y: y + T / 2, r: 40, color: glow, i: 0.45, flicker: 1 });
    }
  } else if (mat === 'concrete') {
    // concreto manchado, rachado, às vezes com vergalhão
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(x + T - 1, y, 1, T);
    if (h < 0.35) {
      g.fillStyle = 'rgba(40,30,20,0.25)';
      g.beginPath();
      g.ellipse(x + h * T * 2.5, y + T * 0.7, 8, 12, 0.3, 0, Math.PI * 2);
      g.fill();
    }
    if (h > 0.85) {
      g.strokeStyle = '#6a4a3a';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x + 6, y + 10);
      g.lineTo(x + 24, y + 14);
      g.stroke();
    }
    if (h > 0.6 && h < 0.75) {
      g.strokeStyle = 'rgba(0,0,0,0.4)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x + 4, y + 4);
      g.lineTo(x + 12, y + 16);
      g.lineTo(x + 9, y + 28);
      g.stroke();
    }
  } else {
    // rocha: lascas e veios de cristal (luz)
    for (let i = 0; i < 3; i++) {
      const rx = hash(cx, cy, i + 5) * T,
        ry = hash(cy, cx, i + 5) * T;
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.beginPath();
      g.moveTo(x + rx, y + ry);
      g.lineTo(x + rx + 6, y + ry + 2);
      g.lineTo(x + rx + 2, y + ry + 6);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.fillRect(x + rx, y + ry, 3, 1);
    }
    if (h < 0.1) {
      g.strokeStyle = glow;
      g.lineWidth = 1.5;
      g.globalAlpha = 0.9;
      g.beginPath();
      g.moveTo(x + 4, y + T * h * 8);
      g.lineTo(x + T / 2, y + T / 2);
      g.lineTo(x + T - 4, y + T * 0.8);
      g.stroke();
      g.globalAlpha = 1;
      lights.push({ x: x + T / 2, y: y + T / 2, r: 54, color: glow, i: 0.55, flicker: 0 });
    }
  }
  // bordas expostas: contorno escuro, bisel claro em cima/esquerda, sombra embaixo/direita
  g.fillStyle = 'rgba(0,0,0,0.55)';
  if (down) g.fillRect(x, y + T - 2, T, 2);
  if (right) g.fillRect(x + T - 2, y, 2, T);
  if (left) g.fillRect(x, y, 2, T);
  if (down) {
    const gr = g.createLinearGradient(0, y + T - 12, 0, y + T);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = gr;
    g.fillRect(x, y + T - 12, T, 12);
  }
  if (left) {
    g.fillStyle = 'rgba(255,255,255,0.07)';
    g.fillRect(x + 2, y, 2, T);
  }
  if (up && cy > 0) {
    // a borda de cima tem o acabamento do material
    if (mat === 'sandstone') {
      g.fillStyle = theme.top;
      g.fillRect(x, y, T, 5);
      g.fillStyle = shade(theme.top, 1.2);
      for (let i = 0; i < T; i += 3) g.fillRect(x + i, y - (hash(cx * 7 + i, cy) < 0.5 ? 1 : 0), 2, 2);
    } else if (mat === 'concrete' || mat === 'rust' || mat === 'basemetal') {
      g.fillStyle = '#2a2a30';
      g.fillRect(x, y, T, 4);
      g.fillStyle = theme.top;
      for (let i = 0; i < T; i += 12) g.fillRect(x + i + ((cx * T) % 12 === 0 ? 0 : 0), y, 6, 3);
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fillRect(x, y, T, 1);
    } else if (mat === 'alien') {
      g.fillStyle = theme.top;
      g.globalAlpha = 0.8;
      g.fillRect(x, y, T, 2);
      g.globalAlpha = 1;
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(x, y + 2, T, 3);
    } else if (mat === 'panel') {
      g.fillStyle = theme.top;
      g.fillRect(x, y, T, 2);
      g.fillStyle = 'rgba(79,208,255,0.25)';
      g.fillRect(x, y + 2, T, 3);
    } else {
      g.fillStyle = shade(theme.rock, 1.35);
      g.fillRect(x, y, T, 3);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(x, y, T, 1);
    }
  }
}

/* ------------------------------------------------------------------ plataforma e espinho */

function platformCell(g, m, cx, cy, x, y, theme, mat) {
  const startL = cellAt(m, cx - 1, cy) !== PLATFORM,
    endR = cellAt(m, cx + 1, cy) !== PLATFORM;
  // sombra embaixo
  const gr = g.createLinearGradient(0, y + 8, 0, y + 30);
  gr.addColorStop(0, 'rgba(0,0,0,0.35)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(x, y + 8, T, 22);
  if (mat === 'sandstone' || mat === 'rust' || mat === 'rock') {
    // tábuas com pregos e mão-francesa nas pontas
    g.fillStyle = theme.platDark;
    g.fillRect(x, y + 5, T, 4);
    g.fillStyle = theme.plat;
    g.fillRect(x, y, T, 6);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(x + ((cx * 13) % 16), y, 1, 6);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(x, y, T, 1);
    g.fillStyle = '#2a2a2a';
    g.fillRect(x + 3, y + 2, 1.5, 1.5);
    g.fillRect(x + T - 5, y + 2, 1.5, 1.5);
    if (startL || endR) {
      const sx = startL ? x + 3 : x + T - 7;
      g.fillStyle = theme.platDark;
      g.fillRect(sx, y + 6, 4, 14);
      g.beginPath();
      g.moveTo(sx + (startL ? 4 : 0), y + 9);
      g.lineTo(sx + (startL ? 14 : -10), y + 9);
      g.lineTo(sx + (startL ? 4 : 0), y + 18);
      g.fill();
    }
  } else if (mat === 'alien') {
    g.fillStyle = theme.platDark;
    g.beginPath();
    g.ellipse(x + T / 2, y + 5, T / 2 + 2, 5, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = theme.plat;
    g.globalAlpha = 0.75;
    g.fillRect(x, y, T, 3);
    g.globalAlpha = 1;
  } else {
    // grade metálica
    g.fillStyle = theme.platDark;
    g.fillRect(x, y + 6, T, 3);
    g.fillStyle = shade(theme.plat, 0.75);
    g.fillRect(x, y, T, 6);
    g.fillStyle = 'rgba(0,0,0,0.55)';
    for (let i = 2; i < T; i += 5) g.fillRect(x + i, y + 1.5, 3, 3);
    g.fillStyle = theme.plat;
    g.fillRect(x, y, T, 1.5);
    if (startL || endR) {
      g.fillStyle = theme.platDark;
      g.fillRect(startL ? x + 2 : x + T - 6, y + 6, 4, 12);
    }
  }
}

function spikesCell(g, x, y, mat) {
  for (let i = 0; i < 4; i++) {
    const bx = x + i * 8;
    const gr = g.createLinearGradient(bx, 0, bx + 8, 0);
    gr.addColorStop(0, '#6a707c');
    gr.addColorStop(0.45, '#e4e8f0');
    gr.addColorStop(1, '#5a606c');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(bx, y + T);
    g.lineTo(bx + 4, y + T * 0.4);
    g.lineTo(bx + 8, y + T);
    g.fill();
    g.fillStyle = mat === 'alien' ? '#c35cff' : '#8a2a1a';
    g.globalAlpha = 0.6;
    g.beginPath();
    g.arc(bx + 4, y + T * 0.45, 1.3, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }
  g.fillStyle = '#2a2d34';
  g.fillRect(x, y + T - 4, T, 4);
}

/* ------------------------------------------------------------------ decoração */

function decoTop(g, x, y, theme, cx, cy, lights, glow) {
  const list = theme.deco || [];
  let kind = list[Math.floor(hash(cx, cy, 79) * list.length)];
  if (kind === 'sign' && hash(cx, cy, 87) < 0.65) kind = list[0]; // placa de aviso, de vez em quando
  const r = hash(cx, cy, 80);
  const bx = x + 4 + r * (T - 12);
  if (kind === 'lamp') {
    g.fillStyle = '#2a2d36';
    g.fillRect(bx, y - 26, 3, 26);
    g.fillRect(bx - 4, y - 28, 11, 4);
    g.fillStyle = '#fff4c8';
    g.fillRect(bx - 3, y - 25, 9, 2);
    lights.push({ x: bx + 1.5, y: y - 22, r: 110, color: theme.glow === '#5ff2ff' ? '#ffe0a0' : '#ffd890', i: 0.8, flicker: r < 0.2 ? 3 : 0, cone: true });
  } else if (kind === 'vent') {
    g.fillStyle = '#3a4252';
    g.fillRect(x + 6, y - 10, T - 12, 10);
    g.fillStyle = '#1a1e26';
    for (let i = 0; i < 4; i++) g.fillRect(x + 8, y - 8 + i * 2, T - 16, 1);
  } else if (kind === 'cable') {
    g.strokeStyle = '#141820';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, y - 1);
    g.quadraticCurveTo(x + T / 2, y - 6 - r * 6, x + T, y - 1);
    g.stroke();
  } else if (kind === 'pipe') {
    g.fillStyle = '#5a4a3a';
    g.fillRect(x, y - 9, T, 7);
    g.fillStyle = '#7a6a56';
    g.fillRect(x, y - 9, T, 2);
    g.fillStyle = '#3a2e24';
    g.fillRect(x + 12, y - 11, 4, 11);
  } else if (kind === 'barrel') {
    const gr = g.createLinearGradient(bx - 6, 0, bx + 8, 0);
    gr.addColorStop(0, '#3a4a2a');
    gr.addColorStop(0.5, '#6a7a4a');
    gr.addColorStop(1, '#2a3420');
    g.fillStyle = gr;
    g.fillRect(bx - 6, y - 17, 14, 17);
    g.fillStyle = '#20261a';
    g.fillRect(bx - 6, y - 13, 14, 1.5);
    g.fillRect(bx - 6, y - 5, 14, 1.5);
    g.fillStyle = '#e8c84a';
    g.fillRect(bx - 1, y - 11, 4, 4);
  } else if (kind === 'sign') {
    g.fillStyle = '#2a2a2a';
    g.fillRect(bx + 2, y - 18, 2, 18);
    g.fillStyle = '#e8c84a';
    g.beginPath();
    g.moveTo(bx + 3, y - 30);
    g.lineTo(bx + 11, y - 18);
    g.lineTo(bx - 5, y - 18);
    g.fill();
    g.fillStyle = '#1a1a1a';
    g.fillRect(bx + 2.3, y - 26, 1.5, 5);
  } else if (kind === 'grass') {
    g.strokeStyle = '#a8b05a';
    g.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      const gx = x + hash(cx, i, 81) * T;
      g.beginPath();
      g.moveTo(gx, y);
      g.quadraticCurveTo(gx + 1, y - 4, gx + (hash(i, cx, 82) - 0.5) * 6, y - 5 - hash(cx + i, cy, 83) * 6);
      g.stroke();
    }
  } else if (kind === 'pebbles') {
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? shade(theme.rock, 1.3) : shade(theme.rock, 0.8);
      g.beginPath();
      g.ellipse(x + hash(cx, i, 84) * T, y - 1.5, 2 + hash(i, cy, 85) * 2, 1.5, 0, 0, Math.PI * 2);
      g.fill();
    }
  } else if (kind === 'bones') {
    g.fillStyle = '#e8dcc0';
    g.beginPath();
    g.ellipse(bx, y - 3, 4, 3, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(bx + 3, y - 2, 9, 2);
    g.fillStyle = '#2a1a10';
    g.fillRect(bx - 2, y - 4, 1.5, 1.5);
  } else if (kind === 'cactus') {
    g.fillStyle = '#4a7a3a';
    g.fillRect(bx, y - 18, 5, 18);
    g.fillRect(bx - 5, y - 12, 5, 3);
    g.fillRect(bx - 5, y - 16, 3, 6);
    g.fillStyle = '#6a9a4a';
    g.fillRect(bx + 1, y - 18, 1, 17);
  } else if (kind === 'pod') {
    const gr = g.createRadialGradient(bx, y - 8, 1, bx, y - 8, 9);
    gr.addColorStop(0, '#f0a0ff');
    gr.addColorStop(1, '#4a1a6a');
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(bx, y - 8, 6, 8, 0, 0, Math.PI * 2);
    g.fill();
    lights.push({ x: bx, y: y - 8, r: 50, color: glow, i: 0.55, flicker: 1 });
  } else if (kind === 'vein') {
    g.strokeStyle = glow;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(x, y - 1);
    g.bezierCurveTo(x + 10, y - 5, x + 20, y + 1, x + T, y - 2);
    g.stroke();
  } else if (kind === 'spike') {
    g.fillStyle = '#2d1d44';
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(bx + i * 5 - 4, y);
      g.lineTo(bx + i * 5 - 2, y - 9 - i * 2);
      g.lineTo(bx + i * 5, y);
      g.fill();
    }
  } else if (kind === 'crate') {
    g.fillStyle = '#7a5a34';
    g.fillRect(bx - 6, y - 14, 15, 14);
    g.strokeStyle = '#4a3420';
    g.lineWidth = 1.5;
    g.strokeRect(bx - 5.5, y - 13.5, 14, 13);
    g.beginPath();
    g.moveTo(bx - 5, y - 13);
    g.lineTo(bx + 8, y - 1);
    g.stroke();
  } else if (kind === 'crystal') {
    for (let i = 0; i < 3; i++) {
      const hh = 8 + hash(cx, i, 86) * 12;
      g.fillStyle = i === 1 ? '#bff8ff' : glow;
      g.beginPath();
      g.moveTo(bx + i * 4 - 4, y);
      g.lineTo(bx + i * 4 - 2 + (i - 1) * 2, y - hh);
      g.lineTo(bx + i * 4 + 1, y);
      g.fill();
    }
    lights.push({ x: bx, y: y - 8, r: 70, color: glow, i: 0.7, flicker: 0 });
  } else if (kind === 'beam') {
    g.fillStyle = '#5a4026';
    g.fillRect(x + 4, y - 30, 5, 30);
    g.fillStyle = '#7a5a36';
    g.fillRect(x + 4, y - 30, 2, 30);
  }
}

function decoBottom(g, x, y, theme, cx, cy, lights, glow) {
  const mat = theme.material;
  const r = hash(cx, cy, 90);
  if (mat === 'rock' || mat === 'sandstone') {
    // estalactites
    for (let i = 0; i < 2; i++) {
      const sx = x + 6 + hash(cx, i, 91) * (T - 12),
        len = 8 + hash(i, cy, 92) * 16;
      g.fillStyle = shade(theme.rock, 0.9);
      g.beginPath();
      g.moveTo(sx - 4, y);
      g.lineTo(sx, y + len);
      g.lineTo(sx + 4, y);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.08)';
      g.beginPath();
      g.moveTo(sx - 3, y);
      g.lineTo(sx, y + len * 0.8);
      g.lineTo(sx - 1, y);
      g.fill();
    }
  } else if (mat === 'alien') {
    g.fillStyle = glow;
    g.globalAlpha = 0.7;
    g.beginPath();
    g.ellipse(x + r * T, y + 6, 2, 6, 0, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  } else if (r < 0.45) {
    // lâmpada pendurada
    const lx = x + T / 2;
    g.strokeStyle = '#141820';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(lx, y);
    g.lineTo(lx, y + 14);
    g.stroke();
    g.fillStyle = '#2a2d36';
    g.beginPath();
    g.moveTo(lx - 7, y + 20);
    g.lineTo(lx + 7, y + 20);
    g.lineTo(lx + 3, y + 14);
    g.lineTo(lx - 3, y + 14);
    g.fill();
    g.fillStyle = '#fff2c0';
    g.fillRect(lx - 4, y + 20, 8, 2);
    lights.push({ x: lx, y: y + 22, r: 130, color: mat === 'basemetal' ? '#ff8a5a' : '#ffe8b0', i: 0.85, flicker: r < 0.08 ? 3 : 0, cone: true });
  } else {
    // cabo caído
    g.strokeStyle = '#141820';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + T / 2, y + 10 + r * 10, x + T, y);
    g.stroke();
  }
}

export { hash as tileHash, mix as mixColor };
