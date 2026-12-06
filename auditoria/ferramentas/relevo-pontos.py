"""Pontos de amostra nas ruas (pares a 24 m ao longo da rua) para comparar o relevo do jogo com o MDT oficial. python terr1.py <cidade> <n> <lonmax>"""
import sys, json, math, random
from common import *
city, n, lonmax = sys.argv[1], int(sys.argv[2]), float(sys.argv[3])
D = json.load(open(f'{city}-osm.json', encoding='utf-8'))
DR = {'motorway','trunk','primary','secondary','tertiary','unclassified','residential','living_street'}
random.seed(7)
segs = []
for w in D['ways']:
    if 'geom' not in w: continue
    t = w['tags']
    if t.get('highway') not in DR or t.get('bridge') not in (None, 'no') or t.get('tunnel') not in (None, 'no'): continue
    g = w['geom']
    L = sum(math.hypot((b[0] - a[0]) * 102500, (b[1] - a[1]) * 110700) for a, b in zip(g, g[1:]))
    if L < 60 or max(p[0] for p in g) > lonmax: continue
    segs.append((L, g, t.get('name', ''), t.get('highway')))
tot = sum(s[0] for s in segs)
def along(g, d):
    for a, b in zip(g, g[1:]):
        l = math.hypot((b[0] - a[0]) * 102500, (b[1] - a[1]) * 110700)
        if d <= l and l > 0: return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]
        d -= l
    return list(g[-1])
out = []
for _ in range(n):
    r = random.random() * tot
    for L, g, name, hw in segs:
        r -= L
        if r <= 0: break
    d = random.uniform(5, L - 30)
    out.append({'a': along(g, d), 'b': along(g, d + 24), 'name': name, 'hw': hw})
json.dump(out, open(f'{city}-terr-pts.json', 'w', encoding='utf-8'), ensure_ascii=False)
json.dump([p for o in out for p in (o['a'], o['b'])], open(f'{city}-terr-ll.json', 'w'))
print(len(out), 'pares em', len(segs), 'vias,', round(tot / 1000), 'km')
