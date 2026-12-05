/**
 * O atlas de fachadas, desenhado num canvas ao abrir o jogo (nada de imagens para baixar). Cada célula tem
 * 256 × 512 px: um vão de 3,2 m por dois andares; a metade de cima é um andar qualquer, a de baixo o
 * rés-do-chão, com a rua no fundo. O alfa diz o que é cada pixel: 1 = parede, 0,6 = vidro (reflete o céu
 * de dia e acende à noite), 0 = vazio (a treliça das pontes de ferro).
 */
import * as THREE from 'three';
import { CELL, ATLAS_COLS, ATLAS_ROWS } from '../data/atlas.ts';

const CW = 256,
  CH = 512;

type Ctx = CanvasRenderingContext2D;

/** Gerador determinístico (o atlas sai sempre igual). */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Painter {
  readonly c: Ctx;
  readonly m: Ctx;
  ox = 0;
  oy = 0;
  constructor(c: Ctx, m: Ctx) {
    this.c = c;
    this.m = m;
  }
  at(col: number, row: number): this {
    this.ox = col * CW;
    this.oy = row * CH;
    return this;
  }
  rect(x: number, y: number, w: number, h: number, color: string): void {
    this.c.fillStyle = color;
    this.c.fillRect(this.ox + x, this.oy + y, w, h);
    this.m.fillStyle = '#000';
    this.m.fillRect(this.ox + x, this.oy + y, w, h);
  }
  glass(x: number, y: number, w: number, h: number, color = '#2c3a44'): void {
    const g = this.c.createLinearGradient(0, this.oy + y, 0, this.oy + y + h);
    g.addColorStop(0, color);
    g.addColorStop(1, shade(color, 0.55));
    this.c.fillStyle = g;
    this.c.fillRect(this.ox + x, this.oy + y, w, h);
    this.m.fillStyle = '#999';
    this.m.fillRect(this.ox + x, this.oy + y, w, h);
  }
  hole(x: number, y: number, w: number, h: number): void {
    this.m.fillStyle = '#fff';
    this.m.fillRect(this.ox + x, this.oy + y, w, h);
  }
  /** Ruído de reboco/pedra por cima do que já está pintado. */
  grain(x: number, y: number, w: number, h: number, amount: number, seed: number, size = 2): void {
    const r = rng(seed);
    for (let i = 0; i < (w * h) / (size * size * 3); i++) {
      const v = r();
      this.c.fillStyle = v < 0.5 ? `rgba(0,0,0,${amount * (0.5 - v)})` : `rgba(255,255,255,${amount * (v - 0.5)})`;
      this.c.fillRect(this.ox + x + r() * w, this.oy + y + r() * h, size, size);
    }
  }
  line(x1: number, y1: number, x2: number, y2: number, width: number, color: string, hole = false): void {
    for (const [ctx, col] of [
      [this.c, color],
      [this.m, hole ? '#fff' : '#000']
    ] as [Ctx, string][]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(this.ox + x1, this.oy + y1);
      ctx.lineTo(this.ox + x2, this.oy + y2);
      ctx.stroke();
    }
  }
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/* ---------------------------------------------------------------- peças comuns */

/** Janela de sacada portuense: moldura de granito, caixilho, portadas e varanda de ferro. */
function sacada(p: Painter, top: number, frame: string, opts: { balcony?: boolean; shutters?: string } = {}): void {
  const x = 70,
    w = 116,
    y = top + 34,
    h = 196;
  p.rect(x - 12, y - 16, w + 24, h + 22, frame); // moldura de cantaria
  p.rect(x - 18, y - 24, w + 36, 12, shade(frame, 0.85)); // cornija da janela
  p.glass(x, y, w, h);
  // caixilho branco em cruz, com bandeira em cima
  p.rect(x, y + 46, w, 6, '#e9e4d8');
  p.rect(x + w / 2 - 3, y + 46, 6, h - 46, '#e9e4d8');
  p.rect(x, y, 5, h, '#e9e4d8');
  p.rect(x + w - 5, y, 5, h, '#e9e4d8');
  for (let k = 1; k < 3; k++) {
    p.rect(x, y + 46 + ((h - 46) * k) / 3, w, 3, '#e9e4d8');
  }
  if (opts.shutters) {
    p.rect(x - 34, y, 22, h, opts.shutters);
    p.rect(x + w + 12, y, 22, h, opts.shutters);
    for (let k = 0; k < h; k += 10) {
      p.rect(x - 34, y + k, 22, 2, shade(opts.shutters.startsWith('#') ? opts.shutters : '#3d5a40', 0.7));
      p.rect(x + w + 12, y + k, 22, 2, shade(opts.shutters.startsWith('#') ? opts.shutters : '#3d5a40', 0.7));
    }
  }
  if (opts.balcony) {
    const by = y + h - 70;
    p.rect(x - 22, y + h + 2, w + 44, 10, shade(frame, 0.8)); // laje da varanda
    p.rect(x - 20, by, w + 40, 5, '#1e1f22');
    for (let k = 0; k <= w + 40; k += 12) p.rect(x - 20 + k, by, 3, 72, '#1e1f22');
    p.rect(x - 20, by + 34, w + 40, 3, '#1e1f22');
  }
}

/** Porta de madeira com bandeira, ou montra de loja. */
function groundFloor(p: Painter, frame: string, kind: 'door' | 'shop', wood: string): void {
  const top = 256;
  p.rect(0, top + 236, CW, 20, shade(frame, 0.75)); // soco de granito
  if (kind === 'door') {
    const x = 76,
      w = 104,
      y = top + 40;
    p.rect(x - 14, y - 14, w + 28, 216, frame);
    p.rect(x, y, w, 50, '#2c3a44');
    p.glass(x + 6, y + 6, w - 12, 38);
    p.rect(x, y + 50, w, 152, wood);
    p.rect(x + w / 2 - 2, y + 50, 4, 152, shade(wood, 0.6));
    for (const yy of [y + 70, y + 130]) {
      p.rect(x + 10, yy, w / 2 - 18, 44, shade(wood, 0.82));
      p.rect(x + w / 2 + 8, yy, w / 2 - 18, 44, shade(wood, 0.82));
    }
  } else {
    const x = 26,
      w = 204,
      y = top + 36;
    p.rect(x - 12, y - 30, w + 24, 226, frame);
    p.rect(x - 12, y - 30, w + 24, 26, shade(wood, 0.9)); // toldo/letreiro
    p.glass(x, y, w, 190, '#36444c');
    p.rect(x + w / 2 - 3, y, 6, 190, shade(wood, 0.7));
    p.rect(x, y + 120, w, 4, shade(wood, 0.7));
  }
}

/* ---------------------------------------------------------------- as células */

function reboco(p: Painter): void {
  // reboco claro: a cor do prédio vem do vértice (amarelo, rosa, azul, verde, ocre…)
  p.rect(0, 0, CW, CH, '#f1ebe0');
  p.grain(0, 0, CW, CH, 0.12, 1);
  p.rect(0, 0, 8, CH, '#d8d0c2'); // pilastra de granito pintada
  p.rect(CW - 8, 0, 8, CH, '#d8d0c2');
  sacada(p, 0, '#bfb8aa', { balcony: true, shutters: '#3d5a40' });
  groundFloor(p, '#bdb6a8', 'door', '#5b3a22');
}

function azulejo(p: Painter): void {
  // azulejo azul e branco: quadrados de 16 px com um motivo em losango
  for (let y = 0; y < CH; y += 16)
    for (let x = 0; x < CW; x += 16) {
      p.rect(x, y, 16, 16, '#f4f6f8');
      p.c.fillStyle = '#2f5aa8';
      const cx = p.ox + x + 8,
        cy = p.oy + y + 8;
      p.c.beginPath();
      p.c.moveTo(cx, cy - 6);
      p.c.lineTo(cx + 6, cy);
      p.c.lineTo(cx, cy + 6);
      p.c.lineTo(cx - 6, cy);
      p.c.closePath();
      p.c.fill();
      p.c.fillStyle = '#f4f6f8';
      p.c.fillRect(cx - 2, cy - 2, 4, 4);
      p.c.fillStyle = 'rgba(47,90,168,0.55)';
      p.c.fillRect(p.ox + x, p.oy + y, 16, 1);
      p.c.fillRect(p.ox + x, p.oy + y, 1, 16);
    }
  sacada(p, 0, '#c9c2b4', { balcony: true });
  groundFloor(p, '#b9b2a4', 'door', '#2e3f5c');
}

function granito(p: Painter): void {
  // cantaria de granito: fiadas de blocos
  p.rect(0, 0, CW, CH, '#8d8a84');
  const r = rng(3);
  for (let y = 0; y < CH; y += 32) {
    const off = (y / 32) % 2 ? 0 : 48;
    for (let x = -off; x < CW; x += 96) {
      const v = 0.85 + r() * 0.25;
      p.rect(x + 2, y + 2, 92, 28, shade('#99958e', v));
    }
  }
  p.grain(0, 0, CW, CH, 0.25, 4);
  const x = 72,
    w = 112;
  p.rect(x - 16, 30, w + 32, 200, '#a29d95');
  p.glass(x, 46, w, 176);
  p.rect(x + w / 2 - 3, 46, 6, 176, '#d7d1c4');
  p.rect(x, 110, w, 5, '#d7d1c4');
  p.rect(x - 22, 22, w + 44, 12, '#b0aba2');
  // rés-do-chão: portal em arco de volta perfeita
  p.rect(60, 300, 136, 212, '#a29d95');
  p.c.fillStyle = '#3a2a1e';
  p.c.beginPath();
  p.c.moveTo(p.ox + 76, p.oy + 512);
  p.c.lineTo(p.ox + 76, p.oy + 370);
  p.c.arc(p.ox + 128, p.oy + 370, 52, Math.PI, 0);
  p.c.lineTo(p.ox + 180, p.oy + 512);
  p.c.closePath();
  p.c.fill();
  p.rect(0, 496, CW, 16, '#77736c');
}

function moderno(p: Painter): void {
  p.rect(0, 0, CW, CH, '#d9d6cf');
  p.grain(0, 0, CW, CH, 0.08, 5);
  for (const top of [0, 256]) {
    p.glass(0, top + 70, CW, 120, '#33414a');
    for (let x = 0; x < CW; x += 64) p.rect(x, top + 70, 4, 120, '#5c6066');
    p.rect(0, top + 186, CW, 8, '#c7c3bb');
  }
  p.rect(0, 256, CW, 40, '#bdb9b1');
}

function vidro(p: Painter): void {
  for (let y = 0; y < CH; y += 128)
    for (let x = 0; x < CW; x += 128) {
      p.glass(x, y, 128, 128, '#4b6577');
      p.rect(x, y, 128, 5, '#a4adb4');
      p.rect(x, y, 5, 128, '#a4adb4');
    }
}

function industrial(p: Painter): void {
  // tijolo e chapa
  p.rect(0, 0, CW, CH, '#8a4b36');
  for (let y = 0; y < CH; y += 12) {
    const off = (y / 12) % 2 ? 0 : 16;
    for (let x = -off; x < CW; x += 32) p.rect(x + 1, y + 1, 30, 10, shade('#9a5640', 0.85 + ((x * 7 + y * 13) % 17) / 60));
  }
  p.glass(48, 60, 160, 140, '#3b4248');
  for (let x = 48; x < 208; x += 40) p.rect(x, 60, 4, 140, '#2a2a2a');
  p.rect(48, 128, 160, 4, '#2a2a2a');
  p.rect(36, 300, 184, 212, '#5d6468'); // portão de chapa
  for (let y = 300; y < 512; y += 14) p.rect(36, y, 184, 3, '#4a5054');
}

function telha(p: Painter): void {
  // telha de canudo laranja, fiadas sobrepostas (a célula do telhado cobre 4 × 4 m)
  p.rect(0, 0, CW, CH, '#b5582e');
  const r = rng(7);
  for (let y = 0; y < CH; y += 24)
    for (let x = (y / 24) % 2 ? 0 : 16; x < CW + 32; x += 32) {
      const v = 0.8 + r() * 0.35;
      p.rect(x - 14, y, 28, 22, shade('#c8693a', v));
      p.rect(x - 14, y + 18, 28, 4, shade('#7d3b1e', v));
    }
  p.grain(0, 0, CW, CH, 0.18, 8);
}

function terraco(p: Painter): void {
  p.rect(0, 0, CW, CH, '#8c8984');
  p.grain(0, 0, CW, CH, 0.35, 9, 3);
  p.rect(0, 0, CW, 4, '#a9a59e');
  p.rect(0, 0, 4, CH, '#a9a59e');
}

function ferro(p: Painter): void {
  // treliça de ferro: montantes, banzos e cruzes, com vazio entre as barras
  p.hole(0, 0, CW, CH);
  const col = '#6f5f56';
  p.rect(0, 0, CW, 20, col);
  p.rect(0, CH - 20, CW, 20, col);
  p.rect(0, 0, 14, CH, col);
  p.rect(CW - 14, 0, 14, CH, col);
  p.line(0, 0, CW, CH / 2, 12, col);
  p.line(CW, 0, 0, CH / 2, 12, col);
  p.line(0, CH / 2, CW, CH, 12, col);
  p.line(CW, CH / 2, 0, CH, 12, col);
  p.rect(0, CH / 2 - 8, CW, 16, col);
}

function betao(p: Painter): void {
  p.rect(0, 0, CW, CH, '#bdb8ae');
  p.grain(0, 0, CW, CH, 0.15, 10);
  for (let y = 0; y < CH; y += 128) p.rect(0, y, CW, 3, '#a5a096');
  for (let x = 0; x < CW; x += 128) p.rect(x, 0, 2, CH, '#aaa59b');
}

function muralha(p: Painter): void {
  p.rect(0, 0, CW, CH, '#6f6a62');
  const r = rng(11);
  let y = 0;
  while (y < CH) {
    const h = 26 + r() * 26;
    let x = -r() * 40;
    while (x < CW) {
      const w = 40 + r() * 50;
      p.rect(x + 2, y + 2, w - 4, h - 4, shade('#8a847a', 0.8 + r() * 0.35));
      x += w;
    }
    y += h;
  }
  p.grain(0, 0, CW, CH, 0.3, 12);
}

function ardosia(p: Painter): void {
  p.rect(0, 0, CW, CH, '#3c4047');
  const r = rng(13);
  for (let y = 0; y < CH; y += 20)
    for (let x = (y / 20) % 2 ? 0 : 12; x < CW + 24; x += 24) {
      p.c.fillStyle = shade('#4a4f57', 0.8 + r() * 0.35);
      p.c.beginPath();
      p.c.ellipse(p.ox + x, p.oy + y + 10, 11, 12, 0, 0, Math.PI);
      p.c.fill();
    }
}

const PAINT: Record<number, (p: Painter) => void> = {
  [CELL.reboco]: reboco,
  [CELL.azulejo]: azulejo,
  [CELL.granito]: granito,
  [CELL.moderno]: moderno,
  [CELL.vidro]: vidro,
  [CELL.industrial]: industrial,
  [CELL.telha]: telha,
  [CELL.terraco]: terraco,
  [CELL.ferro]: ferro,
  [CELL.betao]: betao,
  [CELL.muralha]: muralha,
  [CELL.ardosia]: ardosia
};

/** Desenha o atlas e devolve a textura (com mipmaps e filtragem anisotrópica). */
export function createAtlas(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const W = CW * ATLAS_COLS,
    H = CH * ATLAS_ROWS;
  const make = () => {
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    return cv;
  };
  const color = make(),
    mask = make();
  const c = color.getContext('2d')!,
    m = mask.getContext('2d')!;
  m.fillStyle = '#000';
  m.fillRect(0, 0, W, H);
  const p = new Painter(c, m);
  for (const [cell, paint] of Object.entries(PAINT)) {
    const i = Number(cell);
    p.at(i % ATLAS_COLS, Math.floor(i / ATLAS_COLS));
    c.save();
    c.beginPath();
    c.rect(p.ox, p.oy, CW, CH);
    c.clip();
    m.save();
    m.beginPath();
    m.rect(p.ox, p.oy, CW, CH);
    m.clip();
    paint(p);
    c.restore();
    m.restore();
  }
  // o alfa sai da máscara: preto = parede, cinzento = vidro, branco = vazio
  const img = c.getImageData(0, 0, W, H),
    mk = m.getImageData(0, 0, W, H).data;
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = mk[i];
    d[i + 3] = v < 64 ? 255 : v < 200 ? 153 : 0;
  }
  c.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(color);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.premultiplyAlpha = false;
  return tex;
}
