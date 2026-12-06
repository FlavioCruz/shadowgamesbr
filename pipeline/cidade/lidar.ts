/**
 * Relevo de levantamento Lidar (terreno sem prédios) no lugar do Copernicus, para as cidades que o têm.
 *
 * Hoje: o Porto, com o MDT de 2 m da DGT (blocos de 1 km em GeoTIFF, ETRS89 / Portugal TM06, EPSG:3763, sem
 * dado = -999, "pixel é ponto": o ponto de amarração é o centro do primeiro pixel). Os blocos são baixados à
 * parte (pipeline/cache/dgt_baixar.py) para pipeline/cache/<cidade>/<pasta da cidade>.
 *
 * Saída: um Dem em longitude/latitude, como o do Copernicus, mas com ~4 m de passo e `bare` (já sem prédios nem
 * árvores: o gerador não lhe aplica a remoção de prédios nem a abertura). Onde não há bloco (mar alto, fora da
 * cobertura) usa o Copernicus; fica em cache (lidar-<escala>.json/.bin).
 */
import { readdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fromFile } from 'geotiff';
import type { BBox } from '../../src/cidade/data/geo.ts';
import { cacheDir, fetchDem, type Dem } from './fetch.ts';

/** Passo da grelha de saída (m). O terreno do jogo tem 4 m. */
const STEP_M = 4;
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

interface Tile {
  /** Centro do primeiro pixel (canto noroeste). */
  cx: number;
  cy: number;
  sx: number;
  sy: number;
  w: number;
  h: number;
  data: Float32Array;
}

async function readTiles(dir: string): Promise<Map<string, Tile>> {
  const tiles = new Map<string, Tile>();
  // a versão mais recente de cada bloco (o nome acaba em _vNN)
  const files = readdirSync(dir)
    .filter(f => f.endsWith('.tif'))
    .sort();
  for (const f of files) {
    const img = await (await fromFile(`${dir}/${f}`)).getImage();
    const [tx, ty] = img.getOrigin();
    const [sx, syNeg] = img.getResolution();
    const sy = Math.abs(syNeg);
    const raster = (await img.readRasters({ interleave: true })) as unknown as Float32Array;
    // o bloco de 1 km onde cai: chave pelo canto (múltiplo de 1000 m)
    const key = `${Math.round((tx - sx / 2) / 1000)},${Math.round((ty + sy / 2) / 1000)}`;
    tiles.set(key, { cx: tx, cy: ty, sx, sy, w: img.getWidth(), h: img.getHeight(), data: Float32Array.from(raster) });
  }
  return tiles;
}

/** Cota do terreno em (x, y) de EPSG:3763, bilinear; NaN fora dos blocos ou sem dado. */
function sample(tiles: Map<string, Tile>, x: number, y: number): number {
  const t = tiles.get(`${Math.floor(x / 1000)},${Math.ceil(y / 1000)}`);
  if (!t) return NaN;
  const fx = (x - t.cx) / t.sx,
    fy = (t.cy - y) / t.sy;
  const i = Math.max(0, Math.min(t.w - 2, Math.floor(fx))),
    j = Math.max(0, Math.min(t.h - 2, Math.floor(fy)));
  const u = Math.max(0, Math.min(1, fx - i)),
    v = Math.max(0, Math.min(1, fy - j));
  const k = i + t.w * j;
  const a = t.data[k],
    b = t.data[k + 1],
    c = t.data[k + t.w],
    d = t.data[k + t.w + 1];
  if (a < -900 || b < -900 || c < -900 || d < -900) {
    // na borda do que tem dado: o vizinho mais perto que tenha
    const near = t.data[Math.round(fx) + t.w * Math.round(fy)];
    return near > -900 ? near : NaN;
  }
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

/** O relevo Lidar da escala, em cache; null se a cidade não tem os blocos. */
export async function lidarDem(scale: string, b: BBox, sub: string): Promise<Dem | null> {
  const CACHE = cacheDir();
  const dir = new URL(`${sub}/`, CACHE);
  if (!existsSync(dir)) return null;
  const metaFile = new URL(`lidar-${scale}.json`, CACHE),
    dataFile = new URL(`lidar-${scale}.bin`, CACHE);
  const dirPath = decodeURIComponent(dir.pathname).replace(/^\/([A-Za-z]:)/, '$1');
  const nTiles = readdirSync(dirPath).filter(f => f.endsWith('.tif')).length;
  if (existsSync(metaFile) && existsSync(dataFile)) {
    const meta = JSON.parse(readFileSync(metaFile, 'utf8')) as Omit<Dem, 'data'> & { tiles?: number };
    // refaz se chegaram blocos novos desde a última vez
    if (meta.tiles === nTiles) {
      const raw = readFileSync(dataFile);
      return { ...meta, bare: true, data: new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)) };
    }
  }
  if (!nTiles) return null;
  const tiles = await readTiles(dirPath);
  const fallback = await fetchDem(scale, b);
  const w = b[0] - MARGIN,
    s = b[1] - MARGIN,
    e = b[2] + MARGIN,
    n = b[3] + MARGIN;
  const midLat = ((s + n) / 2) * (Math.PI / 180);
  const dLat = STEP_M / 111132,
    dLon = STEP_M / (111320 * Math.cos(midLat));
  const width = Math.ceil((e - w) / dLon),
    height = Math.ceil((n - s) / dLat);
  const data = new Float32Array(width * height);
  const cop = (lon: number, lat: number) => {
    const fx = (lon - fallback.west) / fallback.dLon - 0.5,
      fy = (fallback.north - lat) / fallback.dLat - 0.5;
    const i = Math.max(0, Math.min(fallback.width - 2, Math.floor(fx))),
      j = Math.max(0, Math.min(fallback.height - 2, Math.floor(fy)));
    const u = Math.max(0, Math.min(1, fx - i)),
      v = Math.max(0, Math.min(1, fy - j));
    const k = i + fallback.width * j,
      d = fallback.data;
    return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + fallback.width] * (1 - u) + d[k + fallback.width + 1] * u) * v;
  };
  let missing = 0;
  for (let y = 0; y < height; y++) {
    const lat = n - (y + 0.5) * dLat;
    for (let x = 0; x < width; x++) {
      const lon = w + (x + 0.5) * dLon;
      const [px, py] = tm06(lon, lat);
      let v = sample(tiles, px, py);
      if (Number.isNaN(v)) {
        missing++;
        v = cop(lon, lat);
      }
      data[x + width * y] = v;
    }
  }
  const meta = { west: w, north: n, dLon, dLat, width, height, tiles: nTiles };
  writeFileSync(metaFile, JSON.stringify(meta));
  writeFileSync(dataFile, Buffer.from(data.buffer));
  console.log(`  relevo Lidar: ${nTiles} blocos, ${width} × ${height} pontos de ${STEP_M} m (${((100 * missing) / (width * height)).toFixed(1)}% do Copernicus, fora dos blocos)`);
  return { ...meta, bare: true, data };
}
