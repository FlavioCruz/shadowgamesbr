"""Auditoria 1: o que ha nos dados publicos (OSM) e o que o gerador aproveita. python an1.py <cidade>"""
import json, sys, math, collections, re
city = sys.argv[1]
D = json.load(open(f'{city}-osm.json', encoding='utf-8'))
W, S, E, N = D['bbox']
lat0 = math.radians((S + N) / 2)
def length(geom):
    s = 0
    for (a, b), (c, d) in zip(geom, geom[1:]):
        s += math.hypot((c - a) * 111320 * math.cos(lat0), (d - b) * 110950)
    return s
C = collections.Counter
km = lambda d: {k: round(v / 1000, 1) for k, v in sorted(d.items(), key=lambda kv: -kv[1])}
ways = [w for w in D['ways'] if 'geom' in w]
print('== contagens', D['counts'], 'vias', len(ways), 'nos', len(D['nodes']), 'relacoes', len(D['rels']))
USED = {'motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','unclassified','residential','living_street','road','service','pedestrian','footway','path','bridleway','steps','cycleway','track'}
hw, hw_drop = C(), C()
tags_cov = C(); tot_drive = 0
surf = C(); tun = C(); brd = C(); brd_layer = C(); tun_drop = C(); acc_drop = C(); ow = C(); lanes = C()
DR = {'motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','unclassified','residential','living_street','road'}
for w in ways:
    t = w['tags']; h = t.get('highway')
    if not h: continue
    L = length(w['geom'])
    hw[h] += L
    if h not in USED: hw_drop[h] += L
    istun = t.get('tunnel') not in (None, 'no')
    isbr = t.get('bridge') not in (None, 'no')
    if istun: tun[h] += L
    if isbr: brd[h] += L; brd_layer[t.get('layer', '(sem)')] += L
    if istun and h in USED and h not in DR and h != 'service' and t.get('tunnel') not in ('building_passage', 'culvert'): tun_drop[h] += L
    if istun and h == 'service': tun_drop['service(mantido)'] += L
    if t.get('access') == 'no' and h in DR: acc_drop[h + ('+bus' if t.get('bus') == 'yes' or t.get('psv') == 'yes' else '')] += L
    if h in DR:
        tot_drive += L
        for k in ('lanes', 'width', 'maxspeed', 'surface', 'oneway', 'sidewalk', 'lit', 'name', 'cycleway', 'turn:lanes', 'lanes:bus', 'busway', 'parking:lane:both', 'parking:both', 'sidewalk:both'):
            if k in t: tags_cov[k] += L
        if any(k.startswith('sidewalk') for k in t): tags_cov['sidewalk*'] += L
        if any(k.startswith('cycleway') for k in t): tags_cov['cycleway*'] += L
        if any(k.startswith('parking:') for k in t): tags_cov['parking:*'] += L
        if any(k.startswith('bus') or k.endswith(':psv') or k.endswith(':bus') for k in t): tags_cov['bus*'] += L
        surf[t.get('surface', '(sem)')] += L
        lanes[t.get('lanes', '(sem)')] += L
print('== highway km', km(hw))
print('== highway DESCARTADO pelo gerador km', km(hw_drop))
print('== ruas de carro km', round(tot_drive / 1000), 'com tag (%):', {k: round(100 * v / tot_drive, 1) for k, v in tags_cov.most_common()})
print('== surface km', dict(list(km(surf).items())[:14]))
print('== lanes km', dict(list(km(lanes).items())[:10]))
print('== pontes km por highway', km(brd)); print('== pontes km por layer', km(brd_layer))
print('== tuneis km por highway', km(tun)); print('== tuneis descartados (a pe/ciclovia/garagens) km', km(tun_drop))
print('== access=no descartado km', km(acc_drop))
# carris
rw = C(); rw_state = C(); rw_drop = C(); names = collections.defaultdict(float)
for w in ways:
    t = w['tags']; r = t.get('railway')
    if not r: continue
    L = length(w['geom'])
    istun = t.get('tunnel') not in (None, 'no'); isbr = t.get('bridge') not in (None, 'no')
    st = 'tunel' if istun else 'ponte' if isbr else 'superficie'
    rw[r] += L; rw_state[f'{r}/{st}/layer={t.get("layer", "-")}'] += L
    lay = 0
    try: lay = int(float(t.get('layer', '0')))
    except: pass
    if r in ('tram', 'light_rail', 'funicular', 'rail', 'subway', 'narrow_gauge'):
        if istun and (r in ('subway', 'light_rail') or lay <= -2): rw_drop[f'{r} (tunel fundo)'] += L
    elif r not in ('platform',): rw_drop[f'{r} (tipo nao usado)'] += L
    if t.get('name') and r in ('rail', 'subway', 'light_rail', 'tram', 'funicular', 'monorail', 'narrow_gauge'): names[f"{r}: {t['name']}"] += L
print('== railway km', km(rw))
print('== railway por estado km', km(rw_state))
print('== railway DESCARTADO km', km(rw_drop))
print('== linhas com nome km', dict(list(km(names).items())[:60]))
for key in ('aeroway', 'waterway', 'aerialway', 'power', 'barrier', 'man_made', 'public_transport'):
    c = C(); cn = C()
    for w in ways:
        v = w['tags'].get(key)
        if v and 'highway' not in w['tags']: c[v] += length(w['geom']); cn[v] += 1
    print(f'== {key} (vias) km', dict(list(km(c).items())[:16]), 'n', dict(cn.most_common(16)))
wt = C()
for w in ways:
    t = w['tags']
    if t.get('waterway') in ('river', 'stream', 'canal', 'drain', 'ditch'):
        wt[t['waterway'] + ('/tunel' if t.get('tunnel') not in (None, 'no') else '/aberto')] += length(w['geom'])
print('== cursos de agua em linha km', km(wt))
for kv in (('route', 'ferry'), ('natural', 'tree_row'), ('natural', 'wetland'), ('leisure', 'swimming_pool'), ('leisure', 'track'), ('amenity', 'fuel'), ('amenity', 'parking'), ('landuse', 'railway'), ('landuse', 'military'), ('landuse', 'cemetery')):
    sel = [w for w in ways if w['tags'].get(kv[0]) == kv[1]]
    print(f'== {kv[0]}={kv[1]}: {len(sel)} vias, {round(sum(length(w["geom"]) for w in sel) / 1000, 1)} km')
# nos
for key in ('highway', 'railway', 'public_transport', 'aerialway', 'power', 'man_made', 'barrier', 'natural', 'amenity', 'traffic_calming', 'emergency', 'advertising', 'historic', 'tourism'):
    c = C(n['tags'][key] for n in D['nodes'] if key in n['tags'])
    print(f'== nos {key}', dict(c.most_common(18)))
# estacoes
st = [n for n in D['nodes'] if n['tags'].get('railway') in ('station', 'halt', 'tram_stop') or n['tags'].get('public_transport') == 'station']
c = C()
for n in st:
    t = n['tags']
    kind = t.get('station') or ('subway' if t.get('subway') == 'yes' else 'light_rail' if t.get('light_rail') == 'yes' else 'tram' if t.get('railway') == 'tram_stop' else 'train' if t.get('train') == 'yes' else t.get('railway'))
    c[kind] += 1
print('== estacoes por tipo', dict(c))
print('== estacoes com layer/level/ele:', sum(1 for n in st if any(k in n['tags'] for k in ('layer', 'level', 'ele', 'depth'))), 'de', len(st))
# relacoes
rc = C(); 
for r in D['rels']:
    t = r['tags']
    if t.get('type') == 'route': rc[t.get('route', '?')] += 1
print('== relacoes de rota', dict(rc.most_common(20)))
for r in D['rels']:
    t = r['tags']
    if t.get('type') == 'route' and t.get('route') in ('subway', 'train', 'light_rail', 'tram', 'ferry', 'funicular', 'monorail', 'aerialway') and r['hit_w']:
        print('   ', t.get('route'), '|', t.get('ref', ''), '|', t.get('name', ''), '|', t.get('operator', ''), '| vias no mapa', r['hit_w'], 'de', len(r['ways']))
