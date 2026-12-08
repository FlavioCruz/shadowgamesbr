/**
 * A base de edificações do IPP (Prefeitura do Rio, "Edificações (2013)": restituição das imagens de 2013 na escala
 * 1:2.000, CC BY 4.0, Instituto Pereira Passos), baixada por pipeline/baixar_ipp_edificacoes.py. Cobre o município
 * inteiro, com a altura de cada edificação (ALTURA) e a marca das que ficam em favela.
 *
 * - Os prédios do OSM sem altura ganham a do polígono do IPP onde está o centro deles (e a marca de favela); as
 *   projeções do IPP dentro deles (as torres e a cúpula da Candelária, as coberturas recuadas) entram como partes por
 *   cima, se o OSM não tiver já as partes.
 * - Os polígonos do IPP que não repetem um prédio do OSM entram como prédios, com a altura e a marca; as projeções
 *   (os andares de cima, recuados, com o topo mais alto) entram como prédios próprios por cima da base.
 * - Ficam de fora as ruínas, fundações, telheiros, marquises, prismas de ventilação e barracos de obra.
 *
 * Entra antes do Overture: o que o Overture tem por cima destes fica de fora como repetido, e ele só preenche o que
 * foi construído depois de 2013 e o que fica fora do município.
 */
import { closeSync, existsSync, openSync, readSync } from 'node:fs';
import { project } from '../../src/cidade/data/geo.ts';
import { ROAD } from '../../src/cidade/data/format.ts';
import type { Building, Road, Ring } from './osm.ts';
import { pointInRing, ringArea } from './osm.ts';

const G = 25;
const KEEP = /EDIFICACAO|PROJECAO|CONSTRUCAO|GUARITA/;

function* lines(file: URL): Generator<string> {
  const fd = openSync(file, 'r');
  const buf = Buffer.alloc(1 << 24);
  let rest = Buffer.alloc(0);
  try {
    for (;;) {
      const n = readSync(fd, buf, 0, buf.length, null);
      if (!n) break;
      const chunk = rest.length ? Buffer.concat([rest, buf.subarray(0, n)]) : buf.subarray(0, n);
      let start = 0;
      for (let i = chunk.indexOf(10); i !== -1; i = chunk.indexOf(10, start)) {
        yield chunk.toString('utf8', start, i);
        start = i + 1;
      }
      rest = Buffer.from(chunk.subarray(start));
    }
    if (rest.length) yield rest.toString('utf8');
  } finally {
    closeSync(fd);
  }
}

export function ippBuildings(file: URL, osm: Building[], roads: Road[]): { added: Building[]; heights: number; skipped: number } {
  if (!existsSync(file)) return { added: [], heights: 0, skipped: 0 };
  const add = <T>(m: Map<string, T[]>, x0: number, z0: number, x1: number, z1: number, v: T) => {
    for (let gx = Math.floor(x0 / G); gx <= Math.floor(x1 / G); gx++)
      for (let gz = Math.floor(z0 / G); gz <= Math.floor(z1 / G); gz++) {
        const k = `${gx},${gz}`;
        let l = m.get(k);
        if (!l) m.set(k, (l = []));
        l.push(v);
      }
  };
  const bbox = (r: Ring) => {
    let x0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      z1 = -Infinity;
    for (const [x, z] of r) (x0 = Math.min(x0, x)), (z0 = Math.min(z0, z)), (x1 = Math.max(x1, x)), (z1 = Math.max(z1, z));
    return [x0, z0, x1, z1] as const;
  };
  const centroid = (r: Ring): [number, number] => {
    let cx = 0,
      cz = 0;
    for (const [x, z] of r) (cx += x), (cz += z);
    return [cx / r.length, cz / r.length];
  };
  // os prédios do OSM (para não repetir e para lhes dar a altura)
  const bgrid = new Map<string, Building[]>();
  for (const b of osm) {
    const [x0, z0, x1, z1] = bbox(b.outer);
    add(bgrid, x0, z0, x1, z1, b);
  }
  const osmAt = (x: number, z: number) => (bgrid.get(`${Math.floor(x / G)},${Math.floor(z / G)}`) ?? []).find(b => pointInRing(x, z, b.outer));
  // as ruas (um polígono com o centro numa rua é desalinhamento entre as duas bases)
  const rgrid = new Map<string, [number, number, number, number, number][]>();
  for (const r of roads) {
    if (r.tunnel || r.bridge || r.cls > ROAD.service) continue;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i],
        [bx, bz] = r.pts[i + 1];
      const h = r.width / 2 + 0.3;
      add(rgrid, Math.min(ax, bx) - h, Math.min(az, bz) - h, Math.max(ax, bx) + h, Math.max(az, bz) + h, [ax, az, bx, bz, h]);
    }
  }
  // as vias grandes (autoestradas, vias expressas e principais) que atravessam um polígono: o IPP desenha
  // como edificação coberturas e estruturas por cima delas (na Transolímpica, em Magalhães Bastos, uma laje de 2 900 m²
  // em cima das pistas: o carro batia nela). O centro desses polígonos não cai na via, e passavam
  const mgrid = new Map<string, [number, number, number, number][]>();
  // e os viadutos (de rua até às terciárias, de metro e de comboio): visto do ar o tabuleiro é um telhado, e o IPP
  // desenha-o como edificação, à altura dele (o carro batia nela em cima do viaduto)
  for (const r of roads) {
    if (r.tunnel) continue;
    if (r.bridge ? r.cls > ROAD.tertiary && r.cls !== ROAD.rail && r.cls !== ROAD.tram : r.cls > ROAD.primary) continue;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const sgm: [number, number, number, number] = [r.pts[i][0], r.pts[i][1], r.pts[i + 1][0], r.pts[i + 1][1]];
      add(mgrid, Math.min(sgm[0], sgm[2]), Math.min(sgm[1], sgm[3]), Math.max(sgm[0], sgm[2]), Math.max(sgm[1], sgm[3]), sgm);
    }
  }
  const crossedByMajor = (outer: Ring): boolean => {
    const [x0, z0, x1, z1] = bbox(outer);
    const seen = new Set<[number, number, number, number]>();
    for (let gx = Math.floor(x0 / G); gx <= Math.floor(x1 / G); gx++)
      for (let gz = Math.floor(z0 / G); gz <= Math.floor(z1 / G); gz++)
        for (const sg of mgrid.get(`${gx},${gz}`) ?? []) {
          if (seen.has(sg)) continue;
          seen.add(sg);
          const [ax, az, bx, bz] = sg;
          if (pointInRing((ax + bx) / 2, (az + bz) / 2, outer) || pointInRing(ax, az, outer)) return true;
          for (let k = 0; k < outer.length; k++) {
            const [px, pz] = outer[k],
              [qx, qz] = outer[(k + 1) % outer.length];
            const d1x = bx - ax,
              d1z = bz - az,
              d2x = qx - px,
              d2z = qz - pz;
            const den = d1x * d2z - d1z * d2x;
            if (Math.abs(den) < 1e-9) continue;
            const t = ((px - ax) * d2z - (pz - az) * d2x) / den,
              u = ((px - ax) * d1z - (pz - az) * d1x) / den;
            if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
          }
        }
    return false;
  };
  const onRoad = (x: number, z: number) => {
    for (const [ax, az, bx, bz, h] of rgrid.get(`${Math.floor(x / G)},${Math.floor(z / G)}`) ?? []) {
      const vx = bx - ax,
        vz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
      if (Math.hypot(ax + vx * t - x, az + vz * t - z) < h) return true;
    }
    return false;
  };
  // duas passagens: primeiro as edificações (a base de cada prédio), depois as projeções (os andares de cima,
  // recuados), que ficam por cima da base onde caem (min_height = a altura dela); antes subiam do chão e faziam
  // agulhas e lajes soltas no ar (as casas de máquinas, as caixas d'água em cima dos prédios)
  type F = { outer: Ring; holes: Ring[]; h: number; favela: boolean; proj: boolean; area: number; c: [number, number] };
  const feats: F[] = [];
  for (const line of lines(file)) {
    if (!line.trim()) continue;
    const f = JSON.parse(line) as { geometry: { type: string; coordinates: number[][][] | number[][][][] } | null; properties: { ALTURA?: number; Tipo?: string } };
    const tipo = f.properties.Tipo ?? '';
    if (!f.geometry || !KEEP.test(tipo)) continue;
    const alt = f.properties.ALTURA ?? 0;
    const h = alt > 1.5 && alt < 400 ? alt : 0;
    const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []) as number[][][][];
    for (const poly of polys) {
      const rings = poly.map(r => {
        const pts = r.map(([lon, lat]) => project(lon, lat) as [number, number]);
        if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
        return pts;
      });
      const outer = rings[0];
      if (!outer || outer.length < 3) continue;
      const area = Math.abs(ringArea(outer));
      if (area < 6) continue;
      feats.push({ outer, holes: rings.slice(1).filter(r => r.length >= 3), h, favela: tipo.includes('FAVELA'), proj: tipo.includes('PROJECAO'), area, c: centroid(outer) });
    }
  }
  // as bases, numa grelha, para achar debaixo de que base cai cada projeção
  const baseGrid = new Map<string, F[]>();
  for (const f of feats) {
    if (f.proj) continue;
    const [x0, z0, x1, z1] = bbox(f.outer);
    add(baseGrid, x0, z0, x1, z1, f);
  }
  const baseAt = (x: number, z: number) => (baseGrid.get(`${Math.floor(x / G)},${Math.floor(z / G)}`) ?? []).find(f => pointInRing(x, z, f.outer));
  const added: Building[] = [];
  // a altura que cada prédio do OSM recebe: a do maior polígono do IPP que cai nele (não a mais alta: a estação da
  // Central do Brasil inteira ficava com a altura da torre do relógio)
  const given = new Map<Building, { h: number; favela: boolean; area: number }>();
  // as projeções que caem num prédio do OSM: depois de todos os prédios terem a altura, entram como partes por cima
  const over: { f: F; o: Building }[] = [];
  let skipped = 0;
  let id = 8e12;
  const dropped = new Set<F>();
  const later: F[] = [];
  const tagsOf = (f: F): Record<string, string> => ({ building: 'yes', source: 'ipp', 'ipp:favela': f.favela ? 'yes' : 'no' });
  for (const f of feats) {
    const [cx, cz] = f.c;
    // já está no OSM (a importação de 2016-2020 veio desta base): só lhe passa a altura e a marca de favela
    const o = osmAt(cx, cz);
    if (o) {
      if (!f.proj) {
        const g = given.get(o);
        if (!g || f.area > g.area) given.set(o, { h: f.h, favela: f.favela, area: f.area });
      } else if (!o.part && f.h > 0) over.push({ f, o });
      skipped++;
      continue;
    }
    if (onRoad(cx, cz) || crossedByMajor(f.outer)) {
      if (!f.proj) dropped.add(f);
      skipped++;
      continue;
    }
    // as projeções fora do OSM: depois de todas as bases (para saber se a base entrou)
    if (f.proj) {
      later.push(f);
      continue;
    }
    const tags = tagsOf(f);
    if (f.h > 0) tags.height = f.h.toFixed(1);
    added.push({ id: id++, outer: f.outer, holes: f.holes, tags, part: false });
  }
  for (const f of later) {
    const tags = tagsOf(f);
    const base = baseAt(f.c[0], f.c[1]);
    // a base que ficou de fora (o centro dela caía numa rua): a projeção sobe do chão, em vez de flutuar no lugar dela
    if (base && base.h > 0 && !dropped.has(base)) {
      // a projeção que mal passa da base (uma casa de máquinas, uma caixa d'água) não entra: os pormenores do telhado
      // já fazem esse papel
      if (f.h < base.h + 1.5 || (f.area < 30 && f.h < base.h + 4)) continue;
      tags.min_height = base.h.toFixed(1);
    }
    if (f.h > 0) tags.height = f.h.toFixed(1);
    added.push({ id: id++, outer: f.outer, holes: f.holes, tags, part: false });
  }
  let heights = 0;
  for (const [b, g] of given) {
    // a altura medida pelo IPP vale mais que os andares do OSM (que viram altura pela regra dos 3,2 m por andar);
    // a altura explícita do OSM fica
    if (g.h > 0 && !b.tags.height) {
      b.tags = { ...b.tags, height: g.h.toFixed(1), 'height:source': 'ipp' };
      heights++;
    }
    if (!b.tags['ipp:favela']) b.tags['ipp:favela'] = g.favela ? 'yes' : 'no';
  }
  for (const { f, o } of over) {
    const base = parseFloat(o.tags.height ?? '') || given.get(o)?.h || 0;
    if (!(base > 0) || f.h < base + 1.5 || (f.area < 30 && f.h < base + 4)) continue;
    added.push({ id: id++, outer: f.outer, holes: f.holes, tags: { 'building:part': 'yes', height: f.h.toFixed(1), min_height: base.toFixed(1), 'height:source': 'ipp', source: 'ipp', 'ipp:favela': f.favela ? 'yes' : 'no' }, part: true });
  }
  return { added, heights, skipped };
}
