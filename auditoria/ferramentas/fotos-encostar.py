"""Encosta os pontos das fotos ao eixo da rua mais perto (OSM). python snap.py <cidade> <pref>"""
import sys, json, math
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
city, pref = sys.argv[1], sys.argv[2]
G, D, proj, unproj = load(city)
DR = {'motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','unclassified','residential','living_street','pedestrian','service'}
g = Grid(40); segs = []
for w in D['ways']:
    if 'geom' not in w or w['tags'].get('highway') not in DR or w['tags'].get('tunnel') not in (None, 'no'): continue
    pts = [proj(*p) for p in w['geom']]
    for a, b in zip(pts, pts[1:]): g.add_seg(a, b, (a, b))
P = json.load(open(f'{pref}-pts.json', encoding='utf-8'))
for p in P:
    x, z = proj(p['lon'], p['lat'])
    it, d = g.near(x, z, 18)
    if it:
        a, b = it; vx, vz = b[0] - a[0], b[1] - a[1]; l2 = vx * vx + vz * vz or 1
        t = max(0, min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2))
        sx, sz = a[0] + vx * t, a[1] + vz * t
        # o rumo da foto alinhado com a rua (no sentido mais perto do da foto)
        hd = math.degrees(math.atan2(vx, -vz)) % 360
        if abs((hd - p['heading'] + 180) % 360 - 180) > 90: hd = (hd + 180) % 360
        if abs((hd - p['heading'] + 180) % 360 - 180) < 35: p['heading'] = hd
        p['lon'], p['lat'] = unproj(sx, sz); p['snap'] = round(d, 1)
    else: p['snap'] = None
json.dump(P, open(f'{pref}s-pts.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(pref, [(p['id'], p['snap']) for p in P])
