/**
 * O horizonte: o mapa inteiro em pouca resolução, para se ver para lá dos blocos carregados (os morros, a
 * baía, o recorte dos prédios altos ao longe). O relevo numa grelha de 50 m, com o tipo de chão e o casario
 * baixo (a fração coberta, a altura e a cor dos telhados) em cada ponto; os prédios altos e grandes como
 * caixas orientadas (as plantas em L, em U ou com pátio partidas em fatias).
 */

export interface FarData {
  x0: number;
  z0: number;
  step: number;
  w: number;
  h: number;
  /** Altura do chão em cada ponto (m). */
  height: Float32Array;
  /** O tipo de chão (GROUND) em cada ponto. */
  ground: Uint8Array;
  /** Casario baixo em cada ponto: fração coberta (0-255), altura média (m × 4) e cor dos telhados (rgb565). */
  cover: Uint8Array;
  lowH: Uint8Array;
  roof: Uint16Array;
  /** As caixas: x, z (centro), meia largura, meio fundo, ângulo, base, altura, cor (rgb565), célula da fachada e
   * o bloco do prédio a que pertencem, relativo ao bloco do centro da caixa ((dx + 1) + 3 × (dz + 1): uma fatia de um
   * prédio grande pode cair no bloco ao lado, e só se esconde quando o bloco do prédio está carregado). */
  boxes: Float32Array;
}

/** Floats por caixa em FarData.boxes. */
export const FAR_BOX = 10;

export const rgb565 = (r: number, g: number, b: number): number => ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);
export const unrgb565 = (v: number): [number, number, number] => [((v >> 11) & 31) * 8.226, ((v >> 5) & 63) * 4.048, (v & 31) * 8.226];

/** Cabeçalho (7 × 4 bytes), pontos (7 bytes cada) e caixas (17 bytes cada, posição em `posQ` m a partir de x0, z0). */
export function encodeFar(f: FarData): Uint8Array {
  const n = f.w * f.h,
    nb = f.boxes.length / FAR_BOX;
  const ext = Math.max(f.w, f.h) * f.step;
  const posQ = ext / 65535 <= 0.5 ? 0.5 : Math.ceil(ext / 65535);
  const buf = new ArrayBuffer(28 + n * 7 + nb * 17);
  const v = new DataView(buf);
  v.setUint32(0, f.w, true);
  v.setUint32(4, f.h, true);
  v.setFloat32(8, f.x0, true);
  v.setFloat32(12, f.z0, true);
  v.setFloat32(16, f.step, true);
  v.setUint32(20, nb, true);
  v.setFloat32(24, posQ, true);
  let o = 28;
  for (let i = 0; i < n; i++, o += 2) v.setInt16(o, Math.max(-32768, Math.min(32767, Math.round(f.height[i] * 4))), true);
  new Uint8Array(buf, o, n).set(f.ground);
  o += n;
  new Uint8Array(buf, o, n).set(f.cover);
  o += n;
  new Uint8Array(buf, o, n).set(f.lowH);
  o += n;
  for (let i = 0; i < n; i++, o += 2) v.setUint16(o, f.roof[i], true);
  for (let k = 0; k < nb; k++) {
    const b = f.boxes.subarray(k * FAR_BOX, k * FAR_BOX + FAR_BOX);
    v.setUint16(o, Math.max(0, Math.min(65535, Math.round((b[0] - f.x0) / posQ))), true);
    v.setUint16(o + 2, Math.max(0, Math.min(65535, Math.round((b[1] - f.z0) / posQ))), true);
    v.setUint16(o + 4, Math.min(65535, Math.round(b[2] * 20)), true);
    v.setUint16(o + 6, Math.min(65535, Math.round(b[3] * 20)), true);
    v.setUint8(o + 8, Math.round((((b[4] % Math.PI) + Math.PI) % Math.PI) / Math.PI * 255) & 255);
    v.setInt16(o + 9, Math.max(-32768, Math.min(32767, Math.round(b[5] * 4))), true);
    v.setUint16(o + 11, Math.min(65535, Math.round(b[6] * 10)), true);
    v.setUint16(o + 13, b[7], true);
    v.setUint8(o + 15, b[8]);
    v.setUint8(o + 16, b[9]);
    o += 17;
  }
  return new Uint8Array(buf);
}

export function decodeFar(buf: ArrayBuffer): FarData {
  const v = new DataView(buf);
  const w = v.getUint32(0, true),
    h = v.getUint32(4, true);
  const x0 = v.getFloat32(8, true),
    z0 = v.getFloat32(12, true),
    step = v.getFloat32(16, true),
    nb = v.getUint32(20, true),
    posQ = v.getFloat32(24, true);
  const n = w * h;
  let o = 28;
  const height = new Float32Array(n);
  for (let i = 0; i < n; i++, o += 2) height[i] = v.getInt16(o, true) / 4;
  const ground = new Uint8Array(buf.slice(o, o + n));
  o += n;
  const cover = new Uint8Array(buf.slice(o, o + n));
  o += n;
  const lowH = new Uint8Array(buf.slice(o, o + n));
  o += n;
  const roof = new Uint16Array(n);
  for (let i = 0; i < n; i++, o += 2) roof[i] = v.getUint16(o, true);
  const boxes = new Float32Array(nb * FAR_BOX);
  for (let k = 0; k < nb; k++, o += 17) {
    const b = k * FAR_BOX;
    boxes[b] = x0 + v.getUint16(o, true) * posQ;
    boxes[b + 1] = z0 + v.getUint16(o + 2, true) * posQ;
    boxes[b + 2] = v.getUint16(o + 4, true) / 20;
    boxes[b + 3] = v.getUint16(o + 6, true) / 20;
    boxes[b + 4] = (v.getUint8(o + 8) / 255) * Math.PI;
    boxes[b + 5] = v.getInt16(o + 9, true) / 4;
    boxes[b + 6] = v.getUint16(o + 11, true) / 10;
    boxes[b + 7] = v.getUint16(o + 13, true);
    boxes[b + 8] = v.getUint8(o + 15);
    boxes[b + 9] = v.getUint8(o + 16);
  }
  return { x0, z0, step, w, h, height, ground, cover, lowH, roof, boxes };
}
