"""Auditoria 2: pontes, viadutos e tuneis do jogo (altura livre) contra o OSM. python an2.py <cidade>"""
import sys, math, collections
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
city = sys.argv[1]
G, D, proj, unproj = load(city)
ways = [w for w in D['ways'] if 'geom' in w]
# pontes do OSM (rua e carril)
g = Grid(60)
br = {}
for w in ways:
    t = w['tags']
    if t.get('bridge') in (None, 'no') or not (t.get('highway') or t.get('railway')): continue
    pts = [proj(*p) for p in w['geom']]
    br[w['id']] = (w, pts)
    for a, b in zip(pts, pts[1:]): g.add_seg(a, b, w['id'])
KN = {0: 'rua', 1: 'carril', 2: 'tunel', 3: 'pe'}
per = collections.defaultdict(lambda: {'len': 0, 'maxc': -99, 'maxy': -99, 'kind': None, 'n': 0})
unmatched = 0
cl = collections.Counter(); tun = collections.Counter(); tlen = 0
for d in G['decks']:
    P = [(d['pts'][i], d['pts'][i + 1], d['pts'][i + 2]) for i in range(0, len(d['pts']), 3)]
    L = sum(math.hypot(b[0] - a[0], b[2] - a[2]) for a, b in zip(P, P[1:]))
    if d['kind'] == 2:
        tun['tunel'] += 1; tlen += L; continue
    cs = [p[1] - max(0, gg) for p, gg in zip(P, d['g']) if gg is not None]
    if not cs: continue
    mid = P[len(P) // 2]
    wid, dist = g.near(mid[0], mid[2], 25)
    key = wid
    if wid is None:
        unmatched += 1; key = ('?', round(mid[0], -2), round(mid[2], -2))
    e = per[key]
    e['len'] += L; e['maxc'] = max(e['maxc'], max(cs)); e['maxy'] = max(e['maxy'], max(p[1] for p in P)); e['kind'] = d['kind']; e['n'] += 1
print('tabuleiros', len(G['decks']), 'tuneis', tun['tunel'], round(tlen / 1000, 1), 'km; pontes sem via do OSM por perto', unmatched)
# junta por nome
byname = collections.defaultdict(lambda: {'len': 0, 'maxc': -99, 'maxy': -99, 'layers': set(), 'hw': set()})
bins = collections.Counter(); binlen = collections.Counter()
for key, e in per.items():
    b = '<1.5 m (colado ao chao)' if e['maxc'] < 1.5 else '1.5-4.5 m (baixo demais para passar por baixo)' if e['maxc'] < 4.5 else '4.5-12 m' if e['maxc'] < 12 else '>12 m'
    kind = KN[e['kind']]
    bins[kind + ' ' + b] += 1; binlen[kind + ' ' + b] += e['len']
    if isinstance(key, int):
        t = br[key][0]['tags']
        name = t.get('bridge:name') or t.get('name') or t.get('ref') or '(sem nome)'
        n = byname[name]; n['len'] += e['len']; n['maxc'] = max(n['maxc'], e['maxc']); n['maxy'] = max(n['maxy'], e['maxy']); n['layers'].add(t.get('layer', '-')); n['hw'].add(t.get('highway') or t.get('railway'))
print('== altura livre maxima de cada ponte/viaduto (n; km)')
for k in sorted(bins): print('  ', k, bins[k], round(binlen[k] / 1000, 1))
# pontes do OSM sem tabuleiro no jogo
have = {k for k in per if isinstance(k, int)}
miss = collections.Counter(); misslen = collections.Counter()
for wid, (w, pts) in br.items():
    if wid in have: continue
    t = w['tags']; k = t.get('highway') or ('railway=' + t.get('railway', ''))
    miss[k] += 1; misslen[k] += plen(pts)
print('== pontes do OSM cujo meio nao coincide com um tabuleiro do jogo (aprox.)', {k: (v, round(misslen[k] / 1000, 1)) for k, v in miss.most_common(12)})
print('== pontes com nome (maiores): nome | tipo | layer | comprimento no jogo | altura livre max | cota max do tabuleiro')
for name, n in sorted(byname.items(), key=lambda kv: -kv[1]['len'])[:70]:
    if name == '(sem nome)': continue
    print(f"   {name[:48]:48} | {','.join(sorted(x for x in n['hw'] if x))[:22]:22} | {','.join(sorted(n['layers']))} | {n['len']:6.0f} m | {n['maxc']:5.1f} | {n['maxy']:5.1f}")
