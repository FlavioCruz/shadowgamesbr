"""Rio: os predios do jogo dentro dos limites oficiais de favela (Prefeitura, Hosted/Limites_de_Favelas) saem com o estilo de favela?
python favelas.py      (corre em auditoria/trabalho/, depois de dump.ts; baixa rio-favelas.json se faltar)"""
import json, math, collections, os, urllib.request, urllib.parse
if not os.path.exists('rio-favelas.json'):
    U = 'https://pgeo3.rio.rj.gov.br/arcgis/rest/services/Hosted/Limites_de_Favelas/FeatureServer/0/query?'
    feats = []; off = 0
    while True:
        q = urllib.parse.urlencode({'where': '1=1', 'outFields': '*', 'outSR': 4326, 'f': 'json', 'resultOffset': off, 'resultRecordCount': 500, 'geometryPrecision': 6})
        d = json.loads(urllib.request.urlopen(urllib.request.Request(U + q, headers={'User-Agent': 'city-audit'}), timeout=120).read())
        fs = d.get('features', []); feats += fs; off += len(fs)
        if not fs or not d.get('exceededTransferLimit'): break
    json.dump(feats, open('rio-favelas.json', 'w'))
G = json.load(open('rio-game.json', encoding='utf-8'))
o = G['manifest']['origin']; lat0 = math.radians(o['lat'])
mlat = 111132.92 - 559.82 * math.cos(2 * lat0) + 1.175 * math.cos(4 * lat0); mlon = 111412.84 * math.cos(lat0) - 93.5 * math.cos(3 * lat0)
proj = lambda lon, lat: ((lon - o['lon']) * mlon, -(lat - o['lat']) * mlat)
polys = []; grid = collections.defaultdict(list); C = 200
for f in json.load(open('rio-favelas.json')):
    for ring in f['geometry'].get('rings', []):
        pts = [proj(*p) for p in ring]; xs = [p[0] for p in pts]; zs = [p[1] for p in pts]
        idx = len(polys); polys.append((pts, f['attributes'].get('nome'), min(xs), max(xs), min(zs), max(zs)))
        for i in range(int(min(xs) // C), int(max(xs) // C) + 1):
            for j in range(int(min(zs) // C), int(max(zs) // C) + 1): grid[(i, j)].append(idx)
def inside(x, z, r):
    ins = False; j = len(r) - 1
    for i in range(len(r)):
        xi, zi = r[i]; xj, zj = r[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi: ins = not ins
        j = i
    return ins
TIJOLO = 14  # CELL.tijolo (src/cidade/data/atlas.ts)
xmax = proj(-43.155, 0)[0]  # so o municipio do Rio (a oeste da baia)
tot = infav = brick = out_brick = out_n = 0
per = collections.Counter(); perb = collections.Counter(); cells = collections.Counter()
for _id, x, z, area, h, cell, roof, lm, spire in G['buildings']:
    if x > xmax: continue
    tot += 1; hit = None
    for idx in grid.get((int(x // C), int(z // C)), ()):
        p = polys[idx]
        if p[2] <= x <= p[3] and p[4] <= z <= p[5] and inside(x, z, p[0]): hit = p[1]; break
    if hit:
        infav += 1; per[hit] += 1; cells[cell] += 1
        if cell == TIJOLO: brick += 1; perb[hit] += 1
    else:
        out_n += 1; out_brick += cell == TIJOLO
print('predios no municipio:', tot, '| dentro dos limites oficiais de favela:', infav, '| com o estilo de favela: %d = %.1f%%' % (brick, 100 * brick / infav))
print('estilos dentro das favelas (celula: n):', dict(cells.most_common()))
print('fora das favelas com estilo de favela: %d de %d = %.1f%%' % (out_brick, out_n, 100 * out_brick / out_n))
for name, n in per.most_common(40): print('   %-42s %6d  %5.1f%%' % ((name or '?')[:42], n, 100 * perb[name] / n))
