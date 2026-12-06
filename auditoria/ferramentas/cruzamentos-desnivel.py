"""Auditoria 3: cruzamentos desnivelados (uma ponte por cima de outra via): que desnivel tem no jogo? python an3.py <cidade>"""
import sys, math, collections
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
city = sys.argv[1]
G, D, proj, unproj = load(city)
ways = [w for w in D['ways'] if 'geom' in w]
CAR = {'motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','tertiary_link','unclassified','residential','living_street','service'}
RAILS = {'rail', 'light_rail', 'tram', 'subway'}
def kind(t):
    if t.get('highway') in CAR: return 'rua'
    if t.get('railway') in RAILS: return 'carril'
    return None
# pontos dos tabuleiros do jogo
dg = Grid(20)
for d in G['decks']:
    if d['kind'] == 2: continue
    for i in range(0, len(d['pts']), 3):
        gg = d['g'][i // 3]
        if gg is not None: dg.add_pt((d['pts'][i], d['pts'][i + 2]), (d['pts'][i + 1], gg, d['kind']))
low = Grid(60); nb = 0
proj_ways = {}
for w in ways:
    t = w['tags']; k = kind(t)
    if not k: continue
    pts = [proj(*p) for p in w['geom']]
    proj_ways[w['id']] = (w, pts, k)
    isbr = t.get('bridge') not in (None, 'no'); istun = t.get('tunnel') not in (None, 'no')
    if isbr or istun: continue
    for i, (a, b) in enumerate(zip(pts, pts[1:])): low.add_seg(a, b, (w['id'], i))
def inter(p, q, a, b):
    d1x, d1z = q[0] - p[0], q[1] - p[1]; d2x, d2z = b[0] - a[0], b[1] - a[1]
    den = d1x * d2z - d1z * d2x
    if abs(den) < 1e-9: return None
    t = ((a[0] - p[0]) * d2z - (a[1] - p[1]) * d2x) / den
    u = ((a[0] - p[0]) * d1z - (a[1] - p[1]) * d1x) / den
    if 0 <= t <= 1 and 0 <= u <= 1: return (p[0] + d1x * t, p[1] + d1z * t)
    return None
bins = collections.Counter(); worst = []; total = 0; nodeck = 0
seen = set()
for wid, (w, pts, k) in proj_ways.items():
    t = w['tags']
    if t.get('bridge') in (None, 'no'): continue
    mynodes = set(w['nodes'])
    for a, b in zip(pts, pts[1:]):
        cx, cz = int(((a[0] + b[0]) / 2) // 60), int(((a[1] + b[1]) / 2) // 60)
        cand = set()
        for i in range(cx - 2, cx + 3):
            for j in range(cz - 2, cz + 3):
                for sa, sb, item in low.m.get((i, j), ()): cand.add((sa, sb, item))
        for sa, sb, (oid, si) in cand:
            ow = proj_ways[oid][0]
            if mynodes & set(ow['nodes'][si:si + 2]): continue
            x = inter(a, b, sa, sb)
            if not x: continue
            key = (wid, oid, round(x[0]), round(x[1]))
            if key in seen: continue
            seen.add(key)
            total += 1
            it, dist = dg.near(x[0], x[1], 12)
            if it is None: nodeck += 1; bins['sem tabuleiro no jogo'] += 1; continue
            sep = it[0] - max(0, it[1])
            bn = '<1.5 m' if sep < 1.5 else '1.5-5 m' if sep < 5 else '>=5 m (passa)'
            bins[f"{k} sobre {proj_ways[oid][2]}: {bn}"] += 1
            if sep < 5: worst.append((sep, t.get('bridge:name') or t.get('name') or t.get('ref') or '?', ow['tags'].get('name') or ow['tags'].get('ref') or ow['tags'].get('highway') or ow['tags'].get('railway'), unproj(*x)))
print('cruzamentos desnivelados no OSM (ponte por cima de via em terra):', total)
for k in sorted(bins): print('  ', k, bins[k])
ok = sum(v for k, v in bins.items() if 'passa' in k)
print(f'  com 5 m ou mais (o topo do tabuleiro acima do chao): {ok} de {total} ({100 * ok / max(1, total):.1f}%)')
c = collections.Counter((a[1], a[2]) for a in worst)
print('== exemplos onde o jogo nao tem desnivel (ponte | via de baixo | n cruzamentos)')
for (n1, n2), v in c.most_common(45): print('   ', n1, '|', n2, '|', v)
import json
json.dump([{'sep': round(s, 1), 'over': a, 'under': b, 'lon': round(ll[0], 6), 'lat': round(ll[1], 6)} for s, a, b, ll in worst], open(f'{city}-nograde.json', 'w', encoding='utf-8'), ensure_ascii=False)
