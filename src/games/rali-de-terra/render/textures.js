/**
 * As texturas do chão, pintadas na hora (sem arquivos): grama, terra batida com pedrinhas, lama molhada,
 * cascalho, areia de beira de rio e rocha — todas repetem sem emenda (ruído periódico) — e uma textura de
 * ruído grande para quebrar a repetição e manchar o terreno. Ficam guardadas: a próxima etapa reaproveita.
 */
import * as THREE from 'three';

const SIZE = 512;
let cache = null;

/** Ruído de valor periódico (repete a cada `period` células): 0 a 1. */
function makeTileNoise(seed) {
  const R = new Float32Array(4096);
  let s = seed >>> 0 || 1;
  for (let i = 0; i < R.length; i++) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    R[i] = ((s >>> 0) % 100000) / 100000;
  }
  const at = (x, y, p) => R[((((x % p) + p) % p) * 73 + (((y % p) + p) % p) * 151) & 4095];
  const sm = t => t * t * (3 - 2 * t);
  const one = (x, y, p) => {
    const xi = Math.floor(x),
      yi = Math.floor(y);
    const fx = sm(x - xi),
      fy = sm(y - yi);
    const a = at(xi, yi, p),
      b = at(xi + 1, yi, p),
      c = at(xi, yi + 1, p),
      d = at(xi + 1, yi + 1, p);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  /** u, v de 0 a 1 (o quadro todo); base = quantas células no quadro na primeira oitava. */
  return (u, v, base, oct = 4) => {
    let sum = 0,
      amp = 0.5,
      tot = 0,
      p = base;
    for (let o = 0; o < oct; o++) {
      sum += one(u * p, v * p, p) * amp;
      tot += amp;
      amp *= 0.5;
      p *= 2;
    }
    return sum / tot;
  };
}

function canvas() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = SIZE;
  return cv;
}
/** Pinta pixel a pixel: fn(u, v) → [r, g, b] (0 a 255). */
function paint(cv, fn) {
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(SIZE, SIZE);
  const d = img.data;
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const [r, g, b] = fn(x / SIZE, y / SIZE);
      const i = (y * SIZE + x) * 4;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  return ctx;
}
/** Desenha algo nas quatro cópias em volta (para repetir sem emenda). */
function wrap(fn, x, y, r) {
  for (const ox of [-SIZE, 0, SIZE])
    for (const oy of [-SIZE, 0, SIZE]) {
      if (x + ox < -r || x + ox > SIZE + r || y + oy < -r || y + oy > SIZE + r) continue;
      fn(x + ox, y + oy);
    }
}
function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
/** Pedrinhas: elipses com luz em cima e sombra embaixo. */
function stones(ctx, R, count, size, palette, shade = 0.35) {
  for (let i = 0; i < count; i++) {
    const x = R() * SIZE,
      y = R() * SIZE;
    const rx = size * (0.4 + R()),
      ry = rx * (0.55 + R() * 0.4),
      rot = R() * Math.PI;
    const c = palette[Math.floor(R() * palette.length)];
    wrap(
      (px, py) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.fillStyle = `rgba(0,0,0,${shade})`;
        ctx.beginPath();
        ctx.ellipse(rx * 0.25, ry * 0.35, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.ellipse(-rx * 0.25, -ry * 0.3, rx * 0.5, ry * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
      x,
      y,
      rx + 2
    );
  }
}
const mix = (a, b, t) => a + (b - a) * t;
const clamp255 = v => (v < 0 ? 0 : v > 255 ? 255 : v);

function makeTex(cv, aniso) {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

/** Todas as texturas (criadas uma vez). renderer: para a filtragem anisotrópica. */
export function groundTextures(renderer) {
  if (cache) return cache;
  const aniso = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
  const N1 = makeTileNoise(11),
    N2 = makeTileNoise(29),
    N3 = makeTileNoise(47);
  // grama: verdes misturados, tufos claros e escuros, folhinhas
  const grass = canvas();
  {
    const ctx = paint(grass, (u, v) => {
      const a = N1(u, v, 4, 5),
        b = N2(u, v, 16, 3),
        dry = Math.max(0, N3(u, v, 3, 3) - 0.55) * 2.2;
      const k = a * 0.7 + b * 0.5;
      return [clamp255(mix(52, 98, k) + dry * 60), clamp255(mix(84, 132, k) + dry * 25), clamp255(mix(30, 52, k))];
    });
    const R = rng(5);
    for (let i = 0; i < 9000; i++) {
      const x = R() * SIZE,
        y = R() * SIZE,
        l = 3 + R() * 7,
        a = -Math.PI / 2 + (R() - 0.5) * 1.3;
      const light = R();
      ctx.strokeStyle = light > 0.6 ? `rgba(160,190,90,${0.25 + R() * 0.3})` : `rgba(28,52,18,${0.25 + R() * 0.3})`;
      ctx.lineWidth = 1 + R();
      wrap(
        (px, py) => {
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
          ctx.stroke();
        },
        x,
        y,
        12
      );
    }
  }
  // terra batida: marrom com manchas, rachaduras finas e pedrinhas
  const dirt = canvas();
  {
    const ctx = paint(dirt, (u, v) => {
      const a = N1(u + 0.3, v, 4, 5),
        b = N2(u, v + 0.6, 24, 3),
        c = N3(u, v, 8, 2);
      const k = a * 0.65 + b * 0.35;
      const dark = c > 0.62 ? (c - 0.62) * 1.4 : 0;
      return [clamp255(mix(128, 186, k) - dark * 70), clamp255(mix(96, 146, k) - dark * 60), clamp255(mix(62, 100, k) - dark * 40)];
    });
    const R = rng(9);
    ctx.lineWidth = 1;
    for (let i = 0; i < 60; i++) {
      let x = R() * SIZE,
        y = R() * SIZE,
        a = R() * Math.PI * 2;
      ctx.strokeStyle = `rgba(70,48,28,${0.15 + R() * 0.2})`;
      for (let k = 0; k < 6; k++) {
        const nx = x + Math.cos(a) * (6 + R() * 10),
          ny = y + Math.sin(a) * (6 + R() * 10);
        const x0 = x,
          y0 = y;
        wrap(
          (px, py) => {
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + nx - x0, py + ny - y0);
            ctx.stroke();
          },
          x0,
          y0,
          20
        );
        x = nx;
        y = ny;
        a += (R() - 0.5) * 1.2;
      }
    }
    stones(ctx, R, 900, 2.2, ['#9a8466', '#8a7458', '#b09a7a', '#76644c', '#a8a094'], 0.3);
    stones(ctx, R, 70, 5, ['#8f8a80', '#a49a88', '#7a7060'], 0.35);
  }
  // lama: marrom-escura, molhada, com poças mais lisas
  const mud = canvas();
  {
    const ctx = paint(mud, (u, v) => {
      const a = N1(u, v + 0.2, 3, 5),
        b = N2(u + 0.5, v, 20, 3),
        w = N3(u + 0.1, v + 0.4, 4, 3);
      const k = a * 0.6 + b * 0.4;
      const wet = w > 0.55 ? Math.min(1, (w - 0.55) * 5) : 0;
      return [clamp255(mix(58, 96, k) - wet * 18), clamp255(mix(42, 70, k) - wet * 14), clamp255(mix(26, 44, k) - wet * 6)];
    });
    const R = rng(13);
    // marcas de lama revirada
    for (let i = 0; i < 2600; i++) {
      const x = R() * SIZE,
        y = R() * SIZE,
        r = 1 + R() * 3.5;
      ctx.fillStyle = R() > 0.5 ? `rgba(120,92,60,${0.15 + R() * 0.2})` : `rgba(20,14,8,${0.2 + R() * 0.25})`;
      wrap(
        (px, py) => {
          ctx.beginPath();
          ctx.ellipse(px, py, r * 1.6, r, R() * 3, 0, Math.PI * 2);
          ctx.fill();
        },
        x,
        y,
        8
      );
    }
  }
  // cascalho: pedras cinza-bege bem juntas
  const gravel = canvas();
  {
    const ctx = paint(gravel, (u, v) => {
      const a = N1(u + 0.7, v + 0.1, 6, 4),
        b = N2(u, v, 32, 2);
      const k = a * 0.6 + b * 0.4;
      return [clamp255(mix(120, 160, k)), clamp255(mix(112, 150, k)), clamp255(mix(98, 132, k))];
    });
    const R = rng(17);
    stones(ctx, R, 5200, 2.6, ['#a49c90', '#8c857a', '#b8b0a2', '#7a746a', '#c2b8a6', '#968a78'], 0.42);
  }
  // areia de beira de rio, com seixos arredondados
  const sand = canvas();
  {
    const ctx = paint(sand, (u, v) => {
      const a = N1(u + 0.2, v + 0.9, 5, 5),
        b = N2(u, v, 28, 2);
      const k = a * 0.6 + b * 0.4;
      return [clamp255(mix(150, 196, k)), clamp255(mix(132, 174, k)), clamp255(mix(98, 132, k))];
    });
    stones(ctx, rng(21), 500, 4, ['#8a8478', '#9c968a', '#6e6a62', '#b0a898'], 0.35);
  }
  // rocha (encostas íngremes)
  const rock = canvas();
  {
    const ctx = paint(rock, (u, v) => {
      const a = N1(u + 0.4, v + 0.3, 4, 6),
        b = N3(u, v, 10, 3);
      const k = a * 0.7 + b * 0.3;
      const strata = Math.sin((v * 7 + a * 1.5) * Math.PI * 2) * 0.5 + 0.5;
      return [clamp255(mix(98, 150, k) - strata * 14), clamp255(mix(92, 140, k) - strata * 12), clamp255(mix(84, 128, k) - strata * 10)];
    });
    stones(ctx, rng(25), 120, 6, ['#8a857c', '#7a756c', '#9a948a'], 0.3);
  }
  // ruído grande (canais r, g, b independentes): manchas no terreno e quebra da repetição
  const noise = canvas();
  paint(noise, (u, v) => [N1(u, v, 4, 5) * 255, N2(u, v, 8, 4) * 255, N3(u, v, 2, 4) * 255]);
  cache = {
    grass: makeTex(grass, aniso),
    dirt: makeTex(dirt, aniso),
    mud: makeTex(mud, aniso),
    gravel: makeTex(gravel, aniso),
    sand: makeTex(sand, aniso),
    rock: makeTex(rock, aniso),
    noise: makeTex(noise, 1)
  };
  return cache;
}
