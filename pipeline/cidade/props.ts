/**
 * Árvores (as do OSM, mais as que enchem parques, jardins e matas, fora de prédios e vias) e os nomes dos
 * bairros para o mapa.
 */
import type { Terrain, Profiled } from './terrain.ts';
import { rasterPolygon, segDist } from './terrain.ts';
import type { OsmData } from './osm.ts';
import type { ChunkSet } from './chunks.ts';
import { city } from './city.ts';
import { GROUND, woodHash as hash, type WoodRule } from '../../src/cidade/data/format.ts';

/** As classes de mata por ponto (`terrain.woods`): as árvores delas nascem na leitura do bloco (format.ts). */
const WOOD = { park: 1, forest: 2, hill: 3, parkInland: 4 } as const;

/**
 * A distância ao mar (m) de cada ponto, numa grelha de ~100 m: as células com mais de 60% de água no terreno são mar
 * (as baías, as lagoas; os rios e canais estreitos não chegam), e a distância corre em 8 direções a partir delas.
 */
function seaDistance(terrain: Terrain): { at: (x: number, z: number) => number; sea: number } {
  const { nx, nz, x0, z0, step, ground } = terrain;
  const cs = Math.max(1, Math.round(100 / step));
  const gx = Math.ceil(nx / cs),
    gz = Math.ceil(nz / cs);
  const dist = new Float32Array(gx * gz).fill(Infinity);
  let sea = 0;
  for (let J = 0; J < gz; J++)
    for (let I = 0; I < gx; I++) {
      let w = 0,
        n = 0;
      for (let j = J * cs; j < Math.min(nz, (J + 1) * cs); j += 2)
        for (let i = I * cs; i < Math.min(nx, (I + 1) * cs); i += 2) {
          n++;
          if (ground[i + nx * j] === GROUND.water) w++;
        }
      if (n && w / n > 0.6) {
        dist[I + gx * J] = 0;
        sea++;
      }
    }
  // duas passagens de chanfro (8 vizinhos), em metros
  const cm = cs * step,
    dm = cm * Math.SQRT2;
  const relax = (k: number, k2: number, d: number) => {
    if (dist[k2] + d < dist[k]) dist[k] = dist[k2] + d;
  };
  for (let J = 0; J < gz; J++)
    for (let I = 0; I < gx; I++) {
      const k = I + gx * J;
      if (I > 0) relax(k, k - 1, cm);
      if (J > 0) {
        relax(k, k - gx, cm);
        if (I > 0) relax(k, k - gx - 1, dm);
        if (I < gx - 1) relax(k, k - gx + 1, dm);
      }
    }
  for (let J = gz - 1; J >= 0; J--)
    for (let I = gx - 1; I >= 0; I--) {
      const k = I + gx * J;
      if (I < gx - 1) relax(k, k + 1, cm);
      if (J < gz - 1) {
        relax(k, k + gx, cm);
        if (I < gx - 1) relax(k, k + gx + 1, dm);
        if (I > 0) relax(k, k + gx - 1, dm);
      }
    }
  const at = (x: number, z: number) => {
    const I = Math.min(gx - 1, Math.max(0, Math.floor((x - x0) / step / cs))),
      J = Math.min(gz - 1, Math.max(0, Math.floor((z - z0) / step / cs)));
    return dist[I + gx * J];
  };
  return { at, sea: sea / (gx * gz) };
}

export function buildProps(osm: OsmData, profiled: Profiled[], terrain: Terrain, chunks: ChunkSet): { trees: number; sea?: number; parksInland?: number } {
  const { nx, nz, x0, z0, step } = terrain;
  // ocupação: prédios e vias (as árvores não nascem em cima)
  const busy = new Uint8Array(nx * nz);
  for (const b of osm.buildings) rasterPolygon([b.outer], x0, z0, step, nx, nz, (i, j) => (busy[i + nx * j] = 1));
  for (const { road, pts } of profiled) {
    const r = road.width / 2 + 1.5;
    for (let s = 0; s + 1 < pts.length; s++) {
      const [ax, , az] = pts[s],
        [bx, , bz] = pts[s + 1];
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - x0) / step)),
        i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx) + r - x0) / step));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - r - z0) / step)),
        j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz) + r - z0) / step));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (segDist(x0 + i * step, z0 + j * step, ax, az, bx, bz)[0] <= r) busy[i + nx * j] = 1;
    }
  }
  let trees = 0;
  const plant = (x: number, z: number, scale: number, kind: number, rot: number) => {
    const parts = chunks.at(x, z);
    if (!parts) return;
    parts.trees.push(x - parts.ox, terrain.at(x, z), z - parts.oz, scale, rot, kind);
    trees++;
  };
  const cfg = city().trees ?? {};
  // as palmeiras pela distância ao mar (City.trees.palmCoast): a orla inteira, o interior com uma parte só
  const coast = cfg.palmCoast;
  const seaD = coast ? seaDistance(terrain) : null;
  const palmK = (x: number, z: number): number => {
    if (!coast || !seaD) return 1;
    const [d0, d1, rest] = coast;
    const t = Math.min(1, Math.max(0, (seaD.at(x, z) - d0) / (d1 - d0)));
    return 1 - (1 - rest) * t * t * (3 - 2 * t);
  };
  const PALM = /arecaceae|palm|palmeira|roystonea|syagrus|cocos|phoenix|washingtonia|archontophoenix|livistona|dypsis|euterpe|butia/i;
  for (const t of osm.trees) {
    const taxon = `${t.tags.genus || ''} ${t.tags.species || ''} ${t.tags.taxon || ''} ${t.tags['species:pt'] || ''}`;
    const needle = /needle/.test(t.tags.leaf_type || '') || /pinus|cupressus|cedrus/i.test(taxon);
    const palm = PALM.test(taxon) || (!taxon.trim() && !needle && hash(Math.round(t.x), Math.round(t.z), 5) < (cfg.palms ?? 0) * palmK(t.x, t.z));
    const h = parseFloat(t.tags.height || '');
    const sc = h > 2 && h < 40 ? h / 9 : 0.8 + hash(Math.round(t.x), Math.round(t.z), 3) * 0.5;
    plant(t.x, t.z, sc, palm ? 2 : needle ? 1 : 0, hash(Math.round(t.x), Math.round(t.z), 4) * 6.283);
  }
  // árvores de alinhamento nos passeios das ruas da cidade (uma a cada ~11 m, fora dos cruzamentos e longe
  // dos prédios)
  if (cfg.street || cfg.avenue) {
    const bld = new Uint8Array(nx * nz);
    for (const b of osm.buildings) rasterPolygon([b.outer], x0, z0, step, nx, nz, (i, j) => (bld[i + nx * j] = 1));
    const use = new Map<number, number>();
    for (const { road } of profiled) for (const id of road.nodes) use.set(id, (use.get(id) || 0) + 1);
    const ends: [number, number][] = [];
    for (const { road } of profiled) road.nodes.forEach((id, k) => (use.get(id) || 0) > 1 && ends.push(road.pts[k]));
    const JG = 20;
    const jgrid = new Map<string, [number, number][]>();
    for (const e of ends) {
      const k = `${Math.floor(e[0] / JG)},${Math.floor(e[1] / JG)}`;
      if (!jgrid.has(k)) jgrid.set(k, []);
      jgrid.get(k)!.push(e);
    }
    const nearJ = (x: number, z: number, r: number) => {
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) for (const [jx, jz] of jgrid.get(`${Math.floor(x / JG) + dx},${Math.floor(z / JG) + dz}`) ?? []) if (Math.hypot(jx - x, jz - z) < r) return true;
      return false;
    };
    for (const { road, pts } of profiled) {
      if (road.cls < 2 || road.cls > 5 || road.cobble || road.tunnel || road.bridge) continue;
      const share = road.cls <= 3 ? (cfg.avenue ?? 0) : (cfg.street ?? 0);
      if (hash(road.id % 100000, 1, 31) >= share) continue;
      const SW = road.cls <= 3 ? 3 : 2.2;
      const off = road.width / 2 + SW * 0.62;
      // avenidas de palmeiras (a avenida toda: a Atlântica, a do Maracanã, a do Brasil na Foz)
      const mid = pts[pts.length >> 1];
      const palmRoad = road.cls <= 3 && hash(road.id % 100000, 2, 37) < (cfg.avenuePalms ?? 0) * palmK(mid[0], mid[2]);
      for (const side of [-1, 1]) {
        let acc = 5 + hash(road.id % 100000, side, 32) * 6;
        for (let i = 0; i + 1 < pts.length; i++) {
          const [ax, , az] = pts[i],
            [bx, , bz] = pts[i + 1];
          const len = Math.hypot(bx - ax, bz - az);
          if (len < 0.01) continue;
          const tx = (bx - ax) / len,
            tz = (bz - az) / len;
          for (; acc < len; acc += 9.5 + hash(Math.round(ax), Math.round(acc), 33) * 3) {
            // no meio do passeio ou, se lá estiver um prédio (os passeios estreitos com as fachadas coladas, como em
            // Copacabana, onde as árvores ficavam todas de fora), junto ao lancil, onde as árvores de rua estão
            let x = 0,
              z = 0,
              ci = 0,
              cj = 0,
              ok = false;
            for (const o of [off, road.width / 2 + 0.8]) {
              x = ax + tx * acc - tz * o * side;
              z = az + tz * acc + tx * o * side;
              ci = Math.round((x - x0) / step);
              cj = Math.round((z - z0) / step);
              if (ci < 1 || cj < 1 || ci >= nx - 1 || cj >= nz - 1) break;
              if (!bld[ci + nx * cj]) {
                ok = true;
                break;
              }
            }
            if (!ok || nearJ(x, z, road.width / 2 + 7)) continue;
            if (hash(Math.round(x), Math.round(z), 34) < 0.12) continue; // falhas (uma árvore que caiu, uma garagem)
            // com a fachada colada ao passeio, a copa é mais pequena (não entra pelas janelas)
            const bx2 = Math.round((x - tz * side * 3 - x0) / step),
              bz2 = Math.round((z + tx * side * 3 - z0) / step);
            const tight = bx2 >= 0 && bz2 >= 0 && bx2 < nx && bz2 < nz && bld[bx2 + nx * bz2] === 1;
            // a escala da cidade (City.trees.streetScale): as árvores de rua do Rio são grandes (oitis, amendoeiras, figueiras)
            // (com a fachada colada, tightScale: no Rio as copas dos oitis e das amendoeiras chegam às janelas, e vistas de
            // cima Copacabana tinha 8% de verde contra 25% no ortofoto)
            const sc = ((tight ? 0.5 : road.cls <= 3 ? 0.75 : 0.62) + hash(Math.round(x), Math.round(z), 35) * 0.35) * (tight ? (cfg.tightScale ?? 1) : (cfg.streetScale ?? 1));
            plant(x, z, palmRoad ? sc * 1.25 : sc, palmRoad ? 2 : 0, hash(Math.round(x), Math.round(z), 36) * 6.283);
          }
          acc -= len;
        }
      }
    }
  }
  // parques e matas: a classe de cada ponto livre; a árvore (uma a cada ~3 pontos nas matas, ~8 nos parques) nasce
  // na leitura do bloco, com o sorteio estável do ponto (antes iam no bloco uma a uma: 6,6 milhões no Rio, um terço
  // do mapa)
  const woods = new Uint8Array(nx * nz);
  // as escarpas (mais de 50° de declive: os penhascos de granito do Pão de Açúcar, do Corcovado, dos Dois Irmãos, da
  // Gávea) ficam em rocha nua, sem árvores, mesmo dentro das matas do OSM
  const slopeAt = (k: number) => {
    const i = k % nx,
      j = (k - i) / nx;
    if (i < 1 || j < 1 || i >= nx - 1 || j >= nz - 1) return 0;
    const h = terrain.h;
    return Math.hypot(h[k + 1] - h[k - 1], h[k + nx] - h[k - nx]) / (2 * step);
  };
  const CLIFF = 1.2;
  // os taludes: o chão de cidade (o pavimento por omissão) com mais de 17° de declive, sem prédio a menos de 8 m e fora
  // das praças, fica relvado: as valas e os aterros das autoestradas (a VCI na Arca d'Água, os nós das Antas e de São
  // Roque) eram rampas enormes de calçada lisa, e nas fotos são relva
  {
    const near = new Uint8Array(nx * nz);
    for (const b of osm.buildings)
      rasterPolygon([b.outer], x0, z0, step, nx, nz, (i, j) => {
        for (let dj = -2; dj <= 2; dj++)
          for (let di = -2; di <= 2; di++) {
            const a2 = i + di,
              b2 = j + dj;
            if (a2 >= 0 && b2 >= 0 && a2 < nx && b2 < nz) near[a2 + nx * b2] = 1;
          }
      });
    for (const a of osm.areas) if (a.kind === 'plaza' || a.kind === 'pitch' || a.kind === 'informal') rasterPolygon([a.outer, ...a.holes], x0, z0, step, nx, nz, (i, j) => (near[i + nx * j] = 1));
    let banks = 0;
    for (let k = 0; k < nx * nz; k++) {
      if (busy[k] || near[k] || terrain.ground[k] !== GROUND.urban) continue;
      const sl = slopeAt(k);
      if (sl < 0.3 || sl >= CLIFF) continue;
      terrain.ground[k] = GROUND.grass;
      banks++;
    }
    if (banks) console.log(`  taludes relvados: ${((banks * step * step) / 1e6).toFixed(2)} km²`);
  }
  const ai = Math.round(x0 / step),
    aj = Math.round(z0 / step);
  for (const a of osm.areas) {
    if (a.kind !== 'park' && a.kind !== 'forest') continue;
    const c = a.kind === 'forest' ? WOOD.forest : WOOD.park;
    rasterPolygon([a.outer, ...a.holes], x0, z0, step, nx, nz, (i, j) => {
      const k = i + nx * j;
      if (!busy[k] && c > woods[k] && slopeAt(k) < CLIFF) woods[k] = c;
    });
  }
  // as encostas por mapear (cidades com mato onde o OSM não diz nada): mata fechada a partir de um declive
  if (cfg.hillForest !== undefined) {
    const h = terrain.h;
    for (let j = 1; j < nz - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const k = i + nx * j;
        if (busy[k] || terrain.ground[k] !== GROUND.grass) continue;
        // a beira da água não é encosta: o declive até ao leito fazia uma fila de árvores em cada cais (o Caju)
        const g = terrain.ground;
        if (g[k - 1] === GROUND.water || g[k + 1] === GROUND.water || g[k - nx] === GROUND.water || g[k + nx] === GROUND.water) continue;
        const slope = Math.hypot(h[k + 1] - h[k - 1], h[k + nx] - h[k - nx]) / (2 * step);
        if (slope < cfg.hillForest) continue;
        if (slope >= CLIFF) {
          terrain.ground[k] = GROUND.rock;
          continue;
        }
        terrain.ground[k] = GROUND.forest;
        if (woods[k] !== WOOD.forest) woods[k] = WOOD.hill;
      }
  }
  // os parques longe do mar: a classe com poucas palmeiras
  let inland = 0;
  if (coast) {
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const k = i + nx * j;
        if (woods[k] === WOOD.park && palmK(x0 + i * step, z0 + j * step) < 0.5) {
          woods[k] = WOOD.parkInland;
          inland++;
        }
      }
  }
  const rules: WoodRule[] = [
    // os parques: copa quase fechada (uma árvore a cada ~80 m²; era ~120 m² e, de cima, eram árvores soltas num relvado
    // onde as fotos têm mata: a Rotunda da Boavista, o Parque da Cidade, o Campo de Santana)
    { density: 0.2, share: cfg.parkPalms ?? 0, alt: 2 },
    { density: 0.32, share: cfg.forestNeedles ?? 0.45, alt: 1 },
    { density: 0.3, share: cfg.forestNeedles ?? 0.45, alt: 1 },
    // os parques longe do mar (só com palmCoast): a mesma copa, com a parte de palmeiras do interior
    { density: 0.2, share: (cfg.parkPalms ?? 0) * (coast ? coast[2] : 1), alt: 2 }
  ];
  terrain.woods = woods;
  terrain.woodRules = rules;
  // quantas vão nascer (para o registo)
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const c = woods[i + nx * j];
      if (c && hash(i + ai, j + aj, 7) <= rules[c - 1].density) trees++;
    }
  // bairros
  for (const p of osm.places) {
    const parts = chunks.at(p.x, p.z);
    if (parts) parts.labels.push({ name: p.name, x: p.x - parts.ox, z: p.z - parts.oz, angle: 0, kind: 1 });
  }
  return { trees, sea: seaD?.sea, parksInland: coast ? inland : undefined };
}
