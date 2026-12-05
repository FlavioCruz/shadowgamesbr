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
  bark: 15
} as const;
const COUNT = Object.keys(TEX).length;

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

/** Carrega as texturas com `size` px por camada (1024 no alto e no ultra, 512 nos outros). */
export async function loadPhotoTextures(base: string, size: number, anisotropy: number): Promise<PhotoTextures> {
  const index = (await (await fetch(`${base}index.json`)).json()) as { materials: { name: string }[] };
  const order = index.materials.map(m => m.name);
  for (const name of Object.keys(TEX)) if (!order.includes(name)) throw new Error(`textura sem camada: ${name}`);
  const color = new Uint8Array(new ArrayBuffer(size * size * 4 * COUNT));
  const data = new Uint8Array(new ArrayBuffer(size * size * 4 * COUNT));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  await Promise.all(
    Object.entries(TEX).map(async ([name, layer]) => {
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
