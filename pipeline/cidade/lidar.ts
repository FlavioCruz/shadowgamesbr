/**
 * Relevo de levantamento Lidar (terreno sem prédios), para as cidades que o têm. Duas fontes:
 *
 * - `tiff`: blocos GeoTIFF em EPSG:3763 (o MDT de 2 m da DGT, no Porto: blocos de 1 km, sem dado = -999, "pixel é
 *   ponto": o ponto de amarração é o centro do primeiro pixel). Baixados com pipeline/cache/dgt_baixar.py.
 * - `lerc`: blocos de elevação LERC em Web Mercator, 257 × 257 com a borda partilhada (o MDT do Lidar 2019 da
 *   Prefeitura do Rio, 5 m). Baixados com pipeline/baixar_mdt_rio.py.
 *
 * Saída: uma grelha em longitude/latitude (como o Dem do Copernicus) com NaN onde não há Lidar (fora do
 * município, mar alto). O montador do terreno (terrain.ts) usa o Lidar onde há e o Copernicus no resto, com uma
 * transição. Fica em cache (lidar-<escala>.json/.bin), refeita quando chegam blocos novos.
 */
import { readdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fromFile } from 'geotiff';
import * as Lerc from 'lerc';
import type { BBox } from '../../src/cidade/data/geo.ts';
import { cacheDir, type Dem } from './fetch.ts';
import type { CityDef } from './city.ts';

/** Margem à volta da bbox (graus): os blocos de 500 m passam um pouco da borda. */
const MARGIN = 0.012;

// ETRS89 / Portugal TM06: Mercator transversa no GRS80, origem 39°40′05,73″ N, 8°07′59,19″ O, escala 1
const A = 6378137,
  F = 1 / 298.257222101,
  E2 = F * (2 - F),
  EP2 = E2 / (1 - E2);
const LAT0 = ((39 + 40 / 60 + 5.73 / 3600) * Math.PI) / 180,
  LON0 = (-(8 + 7 / 60 + 59.19 / 3600) * Math.PI) / 180;
const meridian = (lat: number) => {
  const e4 = E2 * E2,
    e6 = e4 * E2;
  return (
    A *
    ((1 - E2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * lat -
      ((3 * E2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) * Math.sin(2 * lat) +
      ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * lat) -
      ((35 * e6) / 3072) * Math.sin(6 * lat))
  );
};
const M0 = meridian(LAT0);
/** Longitude/latitude (graus) → x, y em EPSG:3763 (m). */
export function tm06(lon: number, lat: number): [number, number] {
  const la = (lat * Math.PI) / 180,
    lo = (lon * Math.PI) / 180;
  const s = Math.sin(la),
    c = Math.cos(la);
  const n = A / Math.sqrt(1 - E2 * s * s);
  const t = (s / c) ** 2,
    cc = EP2 * c * c,
    a = (lo - LON0) * c;
  const x = n * (a + ((1 - t + cc) * a ** 3) / 6 + ((5 - 18 * t + t * t + 72 * cc - 58 * EP2) * a ** 5) / 120);
  const y =
    meridian(la) - M0 + n * (s / c) * ((a * a) / 2 + ((5 - t + 9 * cc + 4 * cc * cc) * a ** 4) / 24 + ((61 - 58 * t + t * t + 600 * cc - 330 * EP2) * a ** 6) / 720);
  return [x, y];
}

/** Uma fonte: a cota (m) em longitude/latitude, NaN sem dado. */
interface Source {
  tiles: number;
  /** Passo natural da fonte (m). */
  step: number;
  at(lon: number, lat: number): number;
}

const bilinear = (data: Float32Array, w: number, h: number, fx: number, fy: number, nodata: (v: number) => boolean): number => {
  const i = Math.max(0, Math.min(w - 2, Math.floor(fx))),
    j = Math.max(0, Math.min(h - 2, Math.floor(fy)));
  const u = Math.max(0, Math.min(1, fx - i)),
    v = Math.max(0, Math.min(1, fy - j));
  const k = i + w * j;
  const a = data[k],
    b = data[k + 1],
    c = data[k + w],
    d = data[k + w + 1];
  if (nodata(a) || nodata(b) || nodata(c) || nodata(d)) {
    // na borda do que tem dado: o vizinho mais perto que tenha
    const near = data[Math.max(0, Math.min(w - 1, Math.round(fx))) + w * Math.max(0, Math.min(h - 1, Math.round(fy)))];
    return nodata(near) ? NaN : near;
  }
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
};

/** Blocos GeoTIFF de 1 km em EPSG:3763 (DGT). */
async function tiffSource(dir: string): Promise<Source> {
  const tiles = new Map<string, { cx: number; cy: number; sx: number; sy: number; w: number; h: number; data: Float32Array }>();
  for (const f of readdirSync(dir).filter(f => f.endsWith('.tif')).sort()) {
    const img = await (await fromFile(`${dir}/${f}`)).getImage();
    const [tx, ty] = img.getOrigin();
    const [sx, syNeg] = img.getResolution();
    const sy = Math.abs(syNeg);
    const raster = (await img.readRasters({ interleave: true })) as unknown as Float32Array;
    // o quadrado de 1 km onde o bloco cai, pelo canto noroeste do primeiro pixel. Os blocos da costa vêm recortados
    // (só a parte de terra, com o canto fora da grelha de 1 km): arredondar o canto metia-os no quadrado do vizinho, que
    // os apagava. A versão mais recente de cada bloco (os nomes acabam em _vNN e vêm ordenados) fica por cima
    tiles.set(`${Math.floor((tx - sx / 2 + 0.5) / 1000)},${Math.ceil((ty + sy / 2 - 0.5) / 1000)}`, { cx: tx, cy: ty, sx, sy, w: img.getWidth(), h: img.getHeight(), data: Float32Array.from(raster) });
  }
  const nodata = (v: number) => !(v > -900);
  return {
    tiles: tiles.size,
    step: 2,
    at(lon, lat) {
      const [x, y] = tm06(lon, lat);
      const t = tiles.get(`${Math.floor(x / 1000)},${Math.ceil(y / 1000)}`);
      if (!t) return NaN;
      const fx = (x - t.cx) / t.sx,
        fy = (t.cy - y) / t.sy;
      // fora da extensão do bloco (a parte recortada dos blocos da costa) não há dado
      if (fx < -0.5 || fy < -0.5 || fx > t.w - 0.5 || fy > t.h - 0.5) return NaN;
      return bilinear(t.data, t.w, t.h, fx, fy, nodata);
    }
  };
}

const ORIGIN = 20037508.342789244;
/** Blocos de elevação LERC em Web Mercator (<y>_<x>.lerc de um nível), 257 × 257 com a borda partilhada. */
async function lercSource(dir: string, zoom: number): Promise<Source> {
  await Lerc.load();
  const files = new Set(readdirSync(dir).filter(f => f.endsWith('.lerc')));
  const size = (2 * ORIGIN) / 2 ** zoom;
  const cache = new Map<string, { data: Float32Array; w: number; h: number } | null>();
  const tile = (ty: number, tx: number) => {
    const key = `${ty}_${tx}`;
    let t = cache.get(key);
    if (t !== undefined) return t;
    if (!files.has(`${key}.lerc`)) t = null;
    else {
      const buf = readFileSync(`${dir}/${key}.lerc`);
      const d = Lerc.decode(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
      const px = Float32Array.from(d.pixels[0] as ArrayLike<number>);
      if (d.mask) for (let i = 0; i < px.length; i++) if (!d.mask[i]) px[i] = NaN;
      t = { data: px, w: d.width, h: d.height };
    }
    // as linhas de saída percorrem a grelha de norte para sul: basta guardar umas duas filas de blocos
    if (cache.size > 400) cache.delete(cache.keys().next().value!);
    cache.set(key, t);
    return t;
  };
  const nodata = (v: number) => Number.isNaN(v);
  return {
    tiles: files.size,
    step: size / 256,
    at(lon, lat) {
      const mx = (lon * Math.PI * 6378137) / 180;
      const my = 6378137 * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
      const tx = Math.floor((mx + ORIGIN) / size),
        ty = Math.floor((ORIGIN - my) / size);
      const t = tile(ty, tx);
      if (!t) return NaN;
      // as amostras ficam nos cantos: 256 intervalos por bloco, 257 pontos
      const fx = ((mx + ORIGIN - tx * size) / size) * (t.w - 1),
        fy = ((ORIGIN - my - ty * size) / size) * (t.h - 1);
      return bilinear(t.data, t.w, t.h, fx, fy, nodata);
    }
  };
}

/** O relevo Lidar da escala (NaN onde não há), em cache; null se a cidade não o tem. */
export async function lidarDem(scale: string, b: BBox, spec: NonNullable<CityDef['lidar']>): Promise<Dem | null> {
  const opt = typeof spec === 'string' ? { kind: 'tiff' as const, dir: spec } : spec;
  const CACHE = cacheDir();
  const dir = new URL(`${opt.dir}/`, CACHE);
  if (!existsSync(dir)) return null;
  const dirPath = decodeURIComponent(dir.pathname).replace(/^\/([A-Za-z]:)/, '$1');
  const ext = opt.kind === 'lerc' ? '.lerc' : '.tif';
  const nTiles = readdirSync(dirPath).filter(f => f.endsWith(ext)).length;
  if (!nTiles) return null;
  const metaFile = new URL(`lidar-${scale}.json`, CACHE),
    dataFile = new URL(`lidar-${scale}.bin`, CACHE);
  if (existsSync(metaFile) && existsSync(dataFile)) {
    const meta = JSON.parse(readFileSync(metaFile, 'utf8')) as Omit<Dem, 'data'> & { tiles?: number; version?: number };
    // refaz se chegaram blocos novos ou se a cache é do formato antigo (sem NaN fora da cobertura)
    if (meta.tiles === nTiles && meta.version === 3) {
      const raw = readFileSync(dataFile);
      return { ...meta, data: new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)) };
    }
  }
  const src = opt.kind === 'lerc' ? await lercSource(dirPath, opt.zoom ?? 15) : await tiffSource(dirPath);
  // a grelha de saída: o passo natural da fonte, no mínimo 4 m (o do terreno do jogo)
  const stepM = Math.max(4, src.step);
  const w = b[0] - MARGIN,
    s = b[1] - MARGIN,
    e = b[2] + MARGIN,
    n = b[3] + MARGIN;
  const midLat = ((s + n) / 2) * (Math.PI / 180);
  const dLat = stepM / 111132,
    dLon = stepM / (111320 * Math.cos(midLat));
  const width = Math.ceil((e - w) / dLon),
    height = Math.ceil((n - s) / dLat);
  const data = new Float32Array(width * height);
  let have = 0;
  for (let y = 0; y < height; y++) {
    const lat = n - (y + 0.5) * dLat;
    for (let x = 0; x < width; x++) {
      const v = src.at(w + (x + 0.5) * dLon, lat);
      data[x + width * y] = v;
      if (!Number.isNaN(v)) have++;
    }
  }
  const meta = { west: w, north: n, dLon, dLat, width, height, tiles: nTiles, version: 3 };
  writeFileSync(metaFile, JSON.stringify(meta));
  writeFileSync(dataFile, Buffer.from(data.buffer));
  console.log(`  relevo Lidar: ${nTiles} blocos, ${width} × ${height} pontos de ${stepM.toFixed(1)} m (${((100 * have) / (width * height)).toFixed(1)}% com dado)`);
  return { ...meta, data };
}
