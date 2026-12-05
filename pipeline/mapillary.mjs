/**
 * Fotos de rua do Mapillary (CC BY-SA 4.0) para comparar com o jogo, bairro a bairro: baixa as fotos à volta de
 * um ponto, com a posição e a direção da câmara, para pipeline/cache/<cidade>/mapillary/. Depois,
 * tests/.compare.mjs (local) põe a câmara do jogo no mesmo sítio e a olhar para o mesmo lado.
 *
 *   node pipeline/mapillary.mjs <cidade> <lon> <lat> [raio em m = 150] [quantas = 12]
 *
 * O token (gratuito, "Client Token" em mapillary.com/dashboard/developers) vem de MAPILLARY_TOKEN ou de
 * pipeline/cache/mapillary-token.txt (fora do git).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const [city, lonS, latS, rS = '150', nS = '12'] = process.argv.slice(2);
if (!city || !lonS || !latS) throw new Error('uso: node pipeline/mapillary.mjs <cidade> <lon> <lat> [raio] [quantas]');
const tokenFile = new URL('cache/mapillary-token.txt', import.meta.url);
const token = process.env.MAPILLARY_TOKEN || (existsSync(tokenFile) ? readFileSync(tokenFile, 'utf8').trim() : '');
if (!token) throw new Error('falta o token do Mapillary (MAPILLARY_TOKEN ou pipeline/cache/mapillary-token.txt)');
const lon = Number(lonS),
  lat = Number(latS),
  r = Number(rS),
  n = Number(nS);
const dLat = r / 111320,
  dLon = r / (111320 * Math.cos((lat * Math.PI) / 180));
const bbox = [lon - dLon, lat - dLat, lon + dLon, lat + dLat].map(v => v.toFixed(6)).join(',');
const fields = 'id,thumb_1024_url,computed_geometry,geometry,computed_compass_angle,compass_angle,captured_at,is_pano,camera_type';
const url = `https://graph.mapillary.com/images?fields=${fields}&bbox=${bbox}&limit=200`;
const res = await fetch(url, { headers: { Authorization: `OAuth ${token}` } });
if (!res.ok) throw new Error(`Mapillary: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
const { data } = await res.json();
// as mais recentes, sem panorâmicas, espalhadas (no máximo uma por célula de 25 m)
const seen = new Set();
const pick = data
  .filter(d => !d.is_pano && d.thumb_1024_url)
  .sort((a, b) => b.captured_at - a.captured_at)
  .filter(d => {
    const [x, y] = (d.computed_geometry ?? d.geometry).coordinates;
    const k = `${Math.round(x * 4000)},${Math.round(y * 4000)}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  })
  .slice(0, n);
const dir = new URL(`cache/${city}/mapillary/`, import.meta.url);
mkdirSync(dir, { recursive: true });
const out = [];
for (const d of pick) {
  const [plon, plat] = (d.computed_geometry ?? d.geometry).coordinates;
  const img = await fetch(d.thumb_1024_url);
  writeFileSync(new URL(`${d.id}.jpg`, dir), Buffer.from(await img.arrayBuffer()));
  out.push({ id: d.id, lon: plon, lat: plat, heading: d.computed_compass_angle ?? d.compass_angle, date: new Date(d.captured_at).toISOString().slice(0, 10), file: `${d.id}.jpg` });
}
writeFileSync(new URL(`pontos-${lon.toFixed(4)}_${lat.toFixed(4)}.json`, dir), JSON.stringify(out, null, 1));
console.log(`${out.length} fotos em ${dir.pathname} (de ${data.length} à volta)`);
