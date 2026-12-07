/**
 * A água rasa junto às praias: do mapa geral (as classes de cada célula) sai uma máscara reduzida (até 4096 células de
 * lado) com, em cada célula de água, quanto está perto da areia (1 na beira, 0 a ~140 m). O shader da água mistura aí
 * o turquesa da água sobre a areia (Copacabana, Ipanema, Matosinhos: nos pares aéreos o mar era azul-marinho até à
 * praia).
 */
import * as THREE from 'three';
import { MAP_KIND, type Overview } from '../data/format.ts';
import { shared } from './shaders.ts';

export function buildShallow(o: Overview): void {
  const f = Math.max(1, Math.ceil(Math.max(o.w, o.h) / 4096));
  const w = Math.ceil(o.w / f),
    h = Math.ceil(o.h / f);
  // água (1) e areia (2) em cada célula reduzida: areia se alguma célula é areia, água se a maioria é água
  const kind = new Uint8Array(w * h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let water = 0,
        sand = 0,
        n = 0;
      for (let dj = 0; dj < f; dj++)
        for (let di = 0; di < f; di++) {
          const x = i * f + di,
            y = j * f + dj;
          if (x >= o.w || y >= o.h) continue;
          const c = o.cells[x + y * o.w];
          n++;
          if (c === MAP_KIND.water) water++;
          else if (c === MAP_KIND.sand) sand++;
        }
      kind[i + j * w] = sand ? 2 : water * 2 > n ? 1 : 0;
    }
  // a distância (em células) à areia, por chanfro em duas passagens
  const INF = 1e6;
  const d = new Float32Array(w * h);
  for (let k = 0; k < w * h; k++) d[k] = kind[k] === 2 ? 0 : INF;
  const relax = (k: number, k2: number, c: number) => {
    if (d[k2] + c < d[k]) d[k] = d[k2] + c;
  };
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = i + j * w;
      if (i > 0) relax(k, k - 1, 1);
      if (j > 0) {
        relax(k, k - w, 1);
        if (i > 0) relax(k, k - w - 1, 1.414);
        if (i + 1 < w) relax(k, k - w + 1, 1.414);
      }
    }
  for (let j = h - 1; j >= 0; j--)
    for (let i = w - 1; i >= 0; i--) {
      const k = i + j * w;
      if (i + 1 < w) relax(k, k + 1, 1);
      if (j + 1 < h) {
        relax(k, k + w, 1);
        if (i + 1 < w) relax(k, k + w + 1, 1.414);
        if (i > 0) relax(k, k + w - 1, 1.414);
      }
    }
  const cell = o.step * f;
  const reach = 140 / cell;
  let v = new Float32Array(w * h);
  for (let k = 0; k < w * h; k++) v[k] = kind[k] === 0 ? 0 : Math.max(0, 1 - d[k] / reach);
  // esbatida (duas passagens de caixa 3 × 3 separáveis): as células de 24 m faziam degraus na borda
  // (quatro passagens: com duas, a beira da areia molhada ainda desenhava os degraus das células, vista de cima na Foz e
  // em Ipanema)
  for (let pass = 0; pass < 4; pass++) {
    const t = new Float32Array(w * h);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const k = i + j * w;
        t[k] = (v[k] + (i > 0 ? v[k - 1] : v[k]) + (i + 1 < w ? v[k + 1] : v[k])) / 3;
      }
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const k = i + j * w;
        v[k] = (t[k] + (j > 0 ? t[k - w] : t[k]) + (j + 1 < h ? t[k + w] : t[k])) / 3;
      }
  }
  // no canal verde, onde há mar (com mais duas células à volta, para a beira não ficar seca): o plano do mar só se
  // desenha aí. Antes desenhava-se por toda a parte ao nível do mar, e qualquer buraco em terra abaixo dele (as
  // escadas da estação do Catete, as rampas abertas dos túneis) aparecia cheio de água
  const sea = new Uint8Array(w * h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      // (e nas praias: a areia molhada entra pela água abaixo do nível do mar, e sem o plano a beira saía aos degraus de
      // 12 m em Ipanema)
      if (kind[i + j * w] === 0) continue;
      for (let dj = -2; dj <= 2; dj++)
        for (let di = -2; di <= 2; di++) {
          const x = i + di,
            y = j + dj;
          if (x >= 0 && y >= 0 && x < w && y < h) sea[x + y * w] = 255;
        }
    }
  const data = new Uint8Array(w * h * 2);
  for (let k = 0; k < w * h; k++) (data[k * 2] = Math.round(255 * v[k])), (data[k * 2 + 1] = sea[k]);
  v = new Float32Array(0);
  const tex = new THREE.DataTexture(data, w, h, THREE.RGFormat, THREE.UnsignedByteType);
  // uma linha de cada vez (a largura não é múltipla de 4: 2 bytes por célula)
  tex.unpackAlignment = 1;
  (tex as THREE.DataTexture & { internalFormat: string }).internalFormat = 'RG8';
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  shared.shallowTex.value = tex;
  shared.shallowRect.value.set(o.x0, o.z0, w * cell, h * cell);

}
