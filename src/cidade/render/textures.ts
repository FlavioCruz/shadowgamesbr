/**
 * As texturas fotográficas (Poly Haven, CC0): duas texturas em camadas, uma com a cor (sRGB) e outra com a
 * normal (RG) e a rugosidade (B). A ordem e o tamanho real de cada uma vêm do index.json gerado por
 * pipeline/texturas.py; os shaders usam as constantes de TEX.
 */
import * as THREE from 'three';

export const TEX = {
  asphalt: 0,
  cobble: 1,
  calcada: 2,
  slab: 3,
  grass: 4,
  rock: 5,
  plaster: 6,
  grime: 7,
  ashlar: 8,
  roof: 9,
  slate: 10,
  wood: 11,
  metal: 12,
  concrete: 13,
  shutter: 14,
  bark: 15,
  /** Azulejo de padrão (pintado no código, 8 × 8 azulejos de 14 cm = 1,12 m). */
  azulejo: 16,
  brick: 17
} as const;
const COUNT = Object.keys(TEX).length;
/** As camadas que são pintadas no código (não vêm do index.json). */
const PAINTED = new Set<string>(['azulejo']);

/** As camadas como #defines para os shaders (TEX_ASPHALT 0.0, …). */
export const TEX_DEFINES = Object.entries(TEX)
  .map(([k, v]) => `#define TEX_${k.toUpperCase()} ${v}.0`)
  .join('\n');

export interface PhotoTextures {
  color: THREE.DataTexture2DArray;
  data: THREE.DataTexture2DArray;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`textura em falta: ${url}`));
    img.src = url;
  });
}

/** O motivo de um azulejo de padrão (um quarto do desenho; os quatro azulejos rodados fazem o motivo). */
function motif(c: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number, blue: string): void {
  c.save();
  c.translate(x + s / 2, y + s / 2);
  c.rotate(rot);
  c.translate(-s / 2, -s / 2);
  c.fillStyle = blue;
  c.strokeStyle = blue;
  // quarto de flor no canto, folhas em arco e um losango ao centro
  c.beginPath();
  c.arc(0, 0, s * 0.42, 0, Math.PI / 2);
  c.lineTo(0, 0);
  c.fill();
  c.fillStyle = '#eef0ec';
  c.beginPath();
  c.arc(0, 0, s * 0.3, 0, Math.PI / 2);
  c.lineTo(0, 0);
  c.fill();
  c.fillStyle = blue;
  c.beginPath();
  c.arc(0, 0, s * 0.16, 0, Math.PI / 2);
  c.lineTo(0, 0);
  c.fill();
  c.lineWidth = s * 0.05;
  c.beginPath();
  c.arc(s, s, s * 0.5, Math.PI, Math.PI * 1.5);
  c.stroke();
  for (const [px, py] of [
    [0.62, 0.2],
    [0.2, 0.62]
  ]) {
    c.beginPath();
    c.ellipse(px * s, py * s, s * 0.09, s * 0.05, Math.PI / 4, 0, Math.PI * 2);
    c.fill();
  }
  c.beginPath();
  c.moveTo(s * 0.78, s * 0.62);
  c.lineTo(s * 0.92, s * 0.78);
  c.lineTo(s * 0.78, s * 0.94);
  c.lineTo(s * 0.62, s * 0.78);
  c.closePath();
  c.fill();
  c.restore();
}

/** A cor do azulejo: 8 × 8 azulejos brancos com o padrão azul, juntas e um pouco de variação. */
function paintAzulejo(c: CanvasRenderingContext2D, size: number): void {
  const s = size / 8;
  let seed = 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  c.fillStyle = '#9a9a92';
  c.fillRect(0, 0, size, size);
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 8; i++) {
      const x = i * s,
        y = j * s;
      const w = Math.round(232 + r() * 16);
      c.fillStyle = `rgb(${w},${w + 2},${w - 4})`;
      c.fillRect(x + 1.5, y + 1.5, s - 3, s - 3);
      const b = `rgb(${Math.round(20 + r() * 20)},${Math.round(55 + r() * 25)},${Math.round(140 + r() * 40)})`;
      motif(c, x + 1.5, y + 1.5, s - 3, ((i % 2) + (j % 2) * 2 === 1 ? 1 : (i % 2) + (j % 2) * 2 === 2 ? 3 : (i % 2) + (j % 2) * 2) * (Math.PI / 2), b);
      // o vidrado nunca é perfeito
      c.fillStyle = `rgba(255,255,255,${r() * 0.06})`;
      c.fillRect(x + s * 0.1, y + s * 0.1, s * 0.5, s * 0.3);
    }
}

/** Normal (RG) e rugosidade (B) do azulejo: juntas fundas e baças, vidrado liso e brilhante, aresta boleada. */
function paintAzulejoData(c: CanvasRenderingContext2D, size: number): void {
  const s = size / 8;
  const img = c.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const fx = (x % s) / s,
        fy = (y % s) / s;
      const ex = Math.min(fx, 1 - fx),
        ey = Math.min(fy, 1 - fy);
      const e = Math.min(ex, ey) * s;
      let nx = 0,
        ny = 0,
        rough = 0.1;
      if (e < 1.5) rough = 0.85;
      else if (e < 4) {
        const k = (4 - e) / 2.5;
        if (ex < ey) nx = (fx < 0.5 ? -1 : 1) * k * 0.6;
        else ny = (fy < 0.5 ? 1 : -1) * k * 0.6;
      }
      const i = (y * size + x) * 4;
      d[i] = Math.round((nx * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round(rough * 255);
      d[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
}

/** Carrega as texturas com `size` px por camada (1024 no alto e no ultra, 512 nos outros). */
export async function loadPhotoTextures(base: string, size: number, anisotropy: number): Promise<PhotoTextures> {
  const index = (await (await fetch(`${base}index.json`)).json()) as { materials: { name: string }[] };
  const order = index.materials.map(m => m.name);
  for (const name of Object.keys(TEX)) if (!PAINTED.has(name) && !order.includes(name)) throw new Error(`textura sem camada: ${name}`);
  const color = new Uint8Array(new ArrayBuffer(size * size * 4 * COUNT));
  const data = new Uint8Array(new ArrayBuffer(size * size * 4 * COUNT));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  await Promise.all(
    Object.entries(TEX)
      .filter(([name]) => !PAINTED.has(name))
      .map(async ([name, layer]) => {
      const [c, n] = await Promise.all([loadImage(`${base}${name}_c.jpg`), loadImage(`${base}${name}_n.jpg`)]);
      return { layer, c, n };
    })
  ).then(list => {
    for (const { layer, c, n } of list) {
      for (const [img, out] of [
        [c, color],
        [n, data]
      ] as const) {
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        out.set(ctx.getImageData(0, 0, size, size).data, layer * size * size * 4);
      }
    }
  });
  paintAzulejo(ctx, size);
  color.set(ctx.getImageData(0, 0, size, size).data, TEX.azulejo * size * size * 4);
  paintAzulejoData(ctx, size);
  data.set(ctx.getImageData(0, 0, size, size).data, TEX.azulejo * size * size * 4);
  const make = (buf: Uint8Array<ArrayBuffer>) => {
    const t = new THREE.DataTexture2DArray(buf, size, size, COUNT);
    t.format = THREE.RGBAFormat;
    t.type = THREE.UnsignedByteType;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = anisotropy;
    t.needsUpdate = true;
    return t;
  };
  return { color: make(color), data: make(data) };
}
