"""Auditoria 4: estacoes (metro, trem, VLT, bonde, funicular): onde ficam, a que nivel, e se a linha existe no jogo. python an4.py <cidade> <dem.json>"""
import sys, math, json, collections, struct, csv
import numpy as np
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
city, demf = sys.argv[1], sys.argv[2]
G, D, proj, unproj = load(city)
meta = json.load(open(demf)); dem = np.fromfile(demf.replace('.json', '.bin'), dtype=np.float32).reshape(meta['height'], meta['width'])
def alt(lon, lat):
    i = int((lon - meta['west']) / meta['dLon']); j = int((meta['north'] - lat) / meta['dLat'])
    if 0 <= i < meta['width'] and 0 <= j < meta['height']: return float(dem[j, i])
    return float('nan')
ways = [w for w in D['ways'] if 'geom' in w]
# no Rio, a cota da superficie vem do MDT Lidar 2019 da Prefeitura (terreno sem predios), uma consulta por estacao
LIDAR = city == 'rio'
import urllib.request, urllib.parse, time
def lidar(lon, lat):
    U = 'https://pgeo3.rio.rj.gov.br/arcgis/rest/services/Cartografia/Modelo_Digital_de_Terreno__Lidar_2019__escala_1_10_000_/MapServer/identify?'
    q = urllib.parse.urlencode({'f': 'json', 'geometry': f'{lon},{lat}', 'geometryType': 'esriGeometryPoint', 'sr': 4326, 'tolerance': 1, 'mapExtent': f'{lon - .002},{lat - .002},{lon + .002},{lat + .002}', 'imageDisplay': '400,400,96', 'returnGeometry': 'false'})
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(U + q, headers={'User-Agent': 'city-audit'}), timeout=30) as r:
                res = json.loads(r.read()).get('results', [])
            v = float(res[0]['attributes'].get('Classify.Pixel Value')) if res else None
            return v if v is not None and -50 < v < 1200 else None
        except Exception:
            time.sleep(2)
    return None
TR = {'rail', 'subway', 'light_rail', 'tram', 'funicular', 'narrow_gauge', 'monorail'}
g = Grid(80)
for w in ways:
    t = w['tags']
    if t.get('railway') not in TR: continue
    pts = [proj(*p) for p in w['geom']]
    for a, b in zip(pts, pts[1:]): g.add_seg(a, b, w['id'])
wt = {w['id']: w['tags'] for w in ways}
gg = Grid(80)
for e in G['rail']: gg.add_seg((e[1], e[3]), (e[4], e[6]), (e[0], (e[2] + e[5]) / 2))
# linhas (relacoes de rota) por estacao: pelos nos membros
line_of = collections.defaultdict(set)
for r in D['rels']:
    t = r['tags']
    if t.get('type') == 'route' and t.get('route') in ('subway', 'train', 'light_rail', 'tram', 'funicular', 'monorail'):
        for n in r['nodes']: line_of[n].add((t.get('route'), t.get('ref') or t.get('name', '')))
st = []
seen = set()
for n in D['nodes']:
    t = n['tags']
    if not (t.get('railway') in ('station', 'halt', 'tram_stop') or (t.get('public_transport') == 'station' and any(t.get(k) == 'yes' for k in ('subway', 'train', 'light_rail', 'tram', 'funicular', 'monorail')))): continue
    name = t.get('name', '?')
    x, z = proj(n['lon'], n['lat'])
    kind = t.get('station') or ('subway' if t.get('subway') == 'yes' else 'light_rail' if t.get('light_rail') == 'yes' else 'tram' if (t.get('railway') == 'tram_stop' or t.get('tram') == 'yes') else 'funicular' if t.get('funicular') == 'yes' else 'train')
    key = (name, kind, round(x / 150), round(z / 150))
    if key in seen: continue
    seen.add(key)
    wid, d = g.near(x, z, 70)
    state = '?'; layer = ''
    if wid is not None:
        tt = wt[wid]
        state = 'tunel' if tt.get('tunnel') not in (None, 'no') else 'elevado' if tt.get('bridge') not in (None, 'no') else 'trincheira' if tt.get('cutting') in ('yes', 'both', 'left', 'right') else 'aterro' if tt.get('embankment') in ('yes', 'both') else 'superficie'
        layer = tt.get('layer', '')
    it, d2 = gg.near(x, z, 45)
    try: lay = int(float(layer))
    except Exception: lay = 0
    # estimativa do nivel da via em relacao a rua, pela camada do OSM (nao ha profundidade publica por estacao)
    rel = {-1: -10, -2: -18, -3: -28, -4: -36, -5: -45}.get(lay, -18) if state == 'tunel' else (7 * max(1, lay) if state == 'elevado' else -6 if state == 'trincheira' else 0)
    cota = lidar(n['lon'], n['lat']) if LIDAR else None
    fonte = 'Lidar 2019 (Prefeitura do Rio)' if cota is not None else 'Copernicus (inclui predios)'
    if cota is None: cota = alt(n['lon'], n['lat'])
    st.append({'nome': name, 'tipo': kind, 'rede': t.get('network', t.get('operator', '')), 'lon': round(n['lon'], 6), 'lat': round(n['lat'], 6), 'via': state, 'layer': layer, 'cota_superficie_m': round(cota, 1), 'fonte_da_cota': fonte, 'nivel_da_via_estimado_m': '' if (state == 'tunel' and cota > 25) else rel, 'cota_da_via_estimada_m': '' if (state == 'tunel' and cota > 25) else round(cota + rel, 1), 'nota': 'sob morro: a via segue a cota das estacoes vizinhas; o acesso e pela rua ao pe do morro' if (state == 'tunel' and cota > 25) else ('estimativa pela camada do OSM' if state in ('tunel', 'elevado', 'trincheira') else ''), 'linha_no_jogo': 'sim' if it else 'NAO', 'y_no_jogo': round(it[1], 1) if it else '', 'tags_nivel': ';'.join(f'{k}={t[k]}' for k in ('layer', 'level', 'ele') if k in t)})
c = collections.Counter((s['tipo'], s['via'], s['linha_no_jogo']) for s in st)
print('estacoes:', len(st))
for k, v in sorted(c.items()): print('  ', k, v)
with open(f'{city}-estacoes.csv', 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=list(st[0].keys())); w.writeheader(); w.writerows(sorted(st, key=lambda s: (s['tipo'], s['nome'])))
for kind in ('subway', 'light_rail', 'train', 'funicular'):
    print('==', kind)
    for s in sorted((s for s in st if s['tipo'] == kind), key=lambda s: s['nome']):
        print(f"   {s['nome'][:34]:34} {s['via']:10} layer={s['layer'] or '-':3} rua={s['cota_superficie_m']:6} via~{s['cota_da_via_estimada_m']:6} jogo={s['linha_no_jogo']} {s['y_no_jogo']}")
