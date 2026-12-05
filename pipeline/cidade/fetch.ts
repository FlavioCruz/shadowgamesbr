/**
 * Baixa os dados de uma escala e guarda em pipeline/cache/<cidade>/ (fora do git):
 * - OpenStreetMap pelo Overpass, em ladrilhos de ~4 × 3 km (o servidor recusa pedidos grandes), com
 *   novas tentativas e servidores de reserva; os elementos repetidos entre ladrilhos são juntados pelo id.
 * - Relevo Copernicus GLO-30 (DSM de 1″, ~30 m), lido direto do GeoTIFF otimizado no espelho público da
 *   AWS, só a janela da bbox (pedidos por intervalo de bytes).
 */
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fromUrl } from 'geotiff';
import type { BBox } from '../../src/cidade/data/geo.ts';
import { city } from './city.ts';

/** pipeline/cache/<cidade>/ (fora do git). */
const cacheDir = () => new URL(`../cache/${city().id}/`, import.meta.url);
const UA = 'shadowgames-pipeline/1.0 (gerador de mapa offline)';
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];

export interface OsmNode {
  type: 'node';
  id: number;
  lat: number;
  lon: number;
  tags?: Record<string, string>;
}
export interface OsmWay {
  type: 'way';
  id: number;
  nodes: number[];
  geometry: { lat: number; lon: number }[];
  tags?: Record<string, string>;
}
export interface OsmMember {
  type: 'node' | 'way' | 'relation';
  ref: number;
  role: string;
  geometry?: { lat: number; lon: number }[];
}
export interface OsmRelation {
  type: 'relation';
  id: number;
  members: OsmMember[];
  tags?: Record<string, string>;
}
export type OsmElement = OsmNode | OsmWay | OsmRelation;

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

function query(b: BBox): string {
  const bb = `(${b[1]},${b[0]},${b[3]},${b[2]})`;
  return `[out:json][timeout:240][maxsize:1073741824];
(
  way["highway"]${bb};
  way["railway"]${bb};
  way["building"]${bb};
  way["building:part"]${bb};
  relation["building"]${bb};
  relation["building:part"]${bb};
  way["natural"~"^(water|wood|scrub|beach|sand|bare_rock|grassland|heath|coastline|cliff)$"]${bb};
  relation["natural"~"^(water|wood|scrub|beach|sand|grassland)$"]${bb};
  way["waterway"~"^(riverbank|dock)$"]${bb};
  relation["waterway"="riverbank"]${bb};
  way["landuse"]${bb};
  relation["landuse"]${bb};
  way["leisure"~"^(park|garden|pitch|playground|stadium|marina)$"]${bb};
  relation["leisure"~"^(park|garden|stadium)$"]${bb};
  way["amenity"~"^(parking|marketplace)$"]${bb};
  way["man_made"~"^(bridge|pier|breakwater|quay)$"]${bb};
  way["barrier"~"^(wall|retaining_wall|city_wall)$"]${bb};
  node["natural"="tree"]${bb};
  node["highway"~"^(street_lamp|traffic_signals)$"]${bb};
  node["place"~"^(suburb|neighbourhood|quarter|city_block)$"]${bb};
);
out body geom;`;
}

/** O mobiliário urbano (pedido à parte, para não ter de voltar a baixar tudo). */
function queryExtras(b: BBox): string {
  const bb = `(${b[1]},${b[0]},${b[3]},${b[2]})`;
  return `[out:json][timeout:180];
(
  node["highway"~"^(crossing|bus_stop)$"]${bb};
  node["amenity"~"^(bench|waste_basket)$"]${bb};
  node["barrier"="bollard"]${bb};
);
out body;`;
}

async function overpass(b: BBox, label: string, q = query(b)): Promise<OsmElement[]> {
  let wait = 4000;
  for (let attempt = 0; attempt < 12; attempt++) {
    const url = OVERPASS[attempt % OVERPASS.length];
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(q)
      });
      const text = await res.text();
      if (!res.ok || !text.trimStart().startsWith('{')) throw new Error(`HTTP ${res.status}: ${text.slice(0, 120).replace(/\s+/g, ' ')}`);
      const json = JSON.parse(text) as { elements: OsmElement[]; remark?: string };
      if (json.remark && /runtime error|timed out|out of memory/i.test(json.remark)) throw new Error(json.remark);
      return json.elements;
    } catch (e) {
      console.log(`  ${label}: ${url.split('/')[2]} falhou (${(e as Error).message}); nova tentativa em ${wait / 1000} s`);
      await sleep(wait);
      wait = Math.min(60000, wait * 1.6);
    }
  }
  throw new Error(`Overpass não respondeu para ${label}`);
}

/** Ladrilhos de no máximo ~0,04° × 0,03° cobrindo a bbox. */
function tiles(b: BBox): BBox[] {
  const nx = Math.max(1, Math.ceil((b[2] - b[0]) / 0.04)),
    ny = Math.max(1, Math.ceil((b[3] - b[1]) / 0.03));
  const out: BBox[] = [];
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const w = b[0] + ((b[2] - b[0]) * i) / nx,
        e = b[0] + ((b[2] - b[0]) * (i + 1)) / nx,
        s = b[1] + ((b[3] - b[1]) * j) / ny,
        n = b[1] + ((b[3] - b[1]) * (j + 1)) / ny;
      out.push([w, s, e, n]);
    }
  return out;
}

/** OSM da bbox (do cache, se já baixou). */
export async function fetchOsm(scale: string, b: BBox): Promise<OsmElement[]> {
  const CACHE = cacheDir();
  mkdirSync(CACHE, { recursive: true });
  const file = new URL(`osm-${scale}.json`, CACHE);
  if (existsSync(file)) return withExtras(scale, b, JSON.parse(readFileSync(file, 'utf8')) as OsmElement[]);
  const byKey = new Map<string, OsmElement>();
  const list = tiles(b);
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    const label = `OSM ${i + 1}/${list.length}`;
    const tileFile = new URL(`osm-${scale}-${i}.json`, CACHE);
    let els: OsmElement[];
    if (existsSync(tileFile)) els = JSON.parse(readFileSync(tileFile, 'utf8')) as OsmElement[];
    else {
      els = await overpass(t, label);
      writeFileSync(tileFile, JSON.stringify(els));
    }
    for (const e of els) byKey.set(`${e.type}${e.id}`, e);
    console.log(`  ${label}: ${els.length} elementos`);
  }
  const all = [...byKey.values()];
  writeFileSync(file, JSON.stringify(all));
  return withExtras(scale, b, all);
}

/** Junta o mobiliário urbano (passadeiras, bancos, papeleiras, pilaretes, paragens), do cache ou do Overpass. */
async function withExtras(scale: string, b: BBox, els: OsmElement[]): Promise<OsmElement[]> {
  const file = new URL(`osm-${scale}-extra.json`, cacheDir());
  let extra: OsmElement[];
  if (existsSync(file)) extra = JSON.parse(readFileSync(file, 'utf8')) as OsmElement[];
  else {
    extra = [];
    const list = tiles(b);
    for (let i = 0; i < list.length; i++) extra.push(...(await overpass(list[i], `mobiliário ${i + 1}/${list.length}`, queryExtras(list[i]))));
    writeFileSync(file, JSON.stringify(extra));
  }
  const seen = new Set(els.map(e => `${e.type}${e.id}`));
  return [...els, ...extra.filter(e => !seen.has(`${e.type}${e.id}`))];
}

export interface Dem {
  /** Graus do canto noroeste do primeiro pixel e tamanho do pixel. */
  west: number;
  north: number;
  dLon: number;
  dLat: number;
  width: number;
  height: number;
  data: Float32Array;
}

/** Ladrilho Copernicus GLO-30 que contém (lon, lat). */
function demUrl(lon: number, lat: number): string {
  const la = Math.floor(lat),
    lo = Math.floor(lon);
  const ns = (la >= 0 ? 'N' : 'S') + String(Math.abs(la)).padStart(2, '0');
  const ew = (lo >= 0 ? 'E' : 'W') + String(Math.abs(lo)).padStart(3, '0');
  const name = `Copernicus_DSM_COG_10_${ns}_00_${ew}_00_DEM`;
  return `https://copernicus-dem-30m.s3.amazonaws.com/${name}/${name}.tif`;
}

/** Relevo da bbox (com 0,01° de margem), do cache se já baixou. */
export async function fetchDem(scale: string, b: BBox): Promise<Dem> {
  const CACHE = cacheDir();
  mkdirSync(CACHE, { recursive: true });
  const metaFile = new URL(`dem-${scale}.json`, CACHE),
    dataFile = new URL(`dem-${scale}.bin`, CACHE);
  if (existsSync(metaFile) && existsSync(dataFile)) {
    const meta = JSON.parse(readFileSync(metaFile, 'utf8')) as Omit<Dem, 'data'>;
    const raw = readFileSync(dataFile);
    return { ...meta, data: new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)) };
  }
  const m = 0.01;
  const w = b[0] - m,
    s = b[1] - m,
    e = b[2] + m,
    n = b[3] + m;
  if (Math.floor(w) !== Math.floor(e) || Math.floor(s) !== Math.floor(n)) throw new Error('a bbox atravessa dois ladrilhos do Copernicus (não suportado)');
  const tiff = await fromUrl(demUrl(w, s), { headers: { 'User-Agent': UA } } as never);
  const img = await tiff.getImage();
  const [ox, oy] = img.getOrigin();
  const [rx, ry] = img.getResolution(); // ry negativo
  const x0 = Math.floor((w - ox) / rx),
    x1 = Math.ceil((e - ox) / rx),
    y0 = Math.floor((n - oy) / ry),
    y1 = Math.ceil((s - oy) / ry);
  const rasters = await img.readRasters({ window: [x0, y0, x1, y1], interleave: true });
  const data = Float32Array.from(rasters as unknown as ArrayLike<number>);
  const dem: Dem = { west: ox + x0 * rx, north: oy + y0 * ry, dLon: rx, dLat: -ry, width: x1 - x0, height: y1 - y0, data };
  writeFileSync(metaFile, JSON.stringify({ ...dem, data: undefined }));
  writeFileSync(dataFile, Buffer.from(data.buffer));
  return dem;
}
