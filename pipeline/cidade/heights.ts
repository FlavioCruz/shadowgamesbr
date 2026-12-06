/**
 * A altura dos prédios pelo Lidar, onde a cidade tem as duas coleções (o Porto: o MDT da DGT, o terreno, e o MDS, a
 * superfície com os prédios): dentro de cada contorno, a superfície menos o terreno, a cada 2 m; a altura do prédio
 * é o percentil 60 dessa diferença (as bordas e as árvores por cima puxam pouco; o telhado de duas águas fica pelo
 * meio). Vale para os prédios sem altura e sem andares no OSM: contra os 616 prédios do Porto com altura explícita, os
 * andares (3,2 m cada) acertam 83% e o Lidar 66%, e nos que não têm andares o percentil 60 acerta 72%, com viés de
 * -0,3 m (o 80 ficava 1,2 m acima).
 *
 * Grava também a cota do telhado (`lidar:roof`, o percentil 60 da superfície): na encosta o gerador põe o topo ali, e
 * não a altura acima do "chão" do prédio (que fica entre a rua de baixo e a de cima), senão as casas encaixadas na
 * encosta ficavam com o telhado abaixo do terreno de cima. Ficam de fora as leituras de agulha (mais de 20 m numa
 * planta estreita: a copa de uma árvore ou a torre do lado por cima de um anexo).
 */
import { unproject } from '../../src/cidade/data/geo.ts';
import type { Dem } from './fetch.ts';
import type { Building } from './osm.ts';
import { pointInRing, ringArea } from './osm.ts';

export function lidarHeights(list: Building[], mdt: Dem, mds: Dem): { given: number } {
  const at = (d: Dem, lon: number, lat: number): number => {
    const fx = (lon - d.west) / d.dLon - 0.5,
      fy = (d.north - lat) / d.dLat - 0.5;
    const i = Math.floor(fx),
      j = Math.floor(fy);
    if (i < 0 || j < 0 || i >= d.width - 1 || j >= d.height - 1) return NaN;
    const u = fx - i,
      v = fy - j;
    const k = i + d.width * j;
    return (d.data[k] * (1 - u) + d.data[k + 1] * u) * (1 - v) + (d.data[k + d.width] * (1 - u) + d.data[k + d.width + 1] * u) * v;
  };
  let given = 0;
  for (const b of list) {
    if (b.tags.height || b.tags['building:levels'] || b.part) continue;
    let x0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      z1 = -Infinity;
    for (const [x, z] of b.outer) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
    const dh: number[] = [],
      top: number[] = [];
    // a cada 2 m dentro do contorno, a 1 m da parede (a superfície na borda já é rua ou quintal)
    for (let x = x0 + 1; x <= x1 - 1; x += 2)
      for (let z = z0 + 1; z <= z1 - 1; z += 2) {
        if (!pointInRing(x, z, b.outer) || b.holes.some(h => pointInRing(x, z, h))) continue;
        const [lon, lat] = unproject(x, z);
        const s = at(mds, lon, lat);
        const v = s - at(mdt, lon, lat);
        if (Number.isFinite(v)) dh.push(v), top.push(s);
      }
    if (dh.length < 3) continue;
    dh.sort((a, c) => a - c);
    top.sort((a, c) => a - c);
    const h = dh[Math.floor(dh.length * 0.6)];
    if (!(h > 2.2 && h < 250)) continue;
    if (h > 20 && h / Math.sqrt(Math.abs(ringArea(b.outer))) > 6) continue;
    b.tags = { ...b.tags, height: h.toFixed(1), 'height:source': 'lidar', 'lidar:roof': top[Math.floor(top.length * 0.6)].toFixed(2) };
    given++;
  }
  return { given };
}
