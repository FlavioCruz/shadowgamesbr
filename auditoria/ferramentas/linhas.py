"""Auditoria 5: cada linha de transporte sobre carris (relacao de rota): km em tunel / superficie / elevado, camadas, e quanto existe no jogo. python an5.py <cidade>"""
import sys, math, collections
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
city = sys.argv[1]
G, D, proj, unproj = load(city)
W = {w['id']: w for w in D['ways'] if 'geom' in w}
gg = Grid(60)
for e in G['rail']: gg.add_seg((e[1], e[3]), (e[4], e[6]), e[0])
seen = set()
rows = []
for r in D['rels']:
    t = r['tags']
    if t.get('type') != 'route' or t.get('route') not in ('subway', 'train', 'light_rail', 'tram', 'funicular', 'monorail'): continue
    key = (t.get('route'), t.get('ref') or t.get('name'))
    if key in seen: continue
    seen.add(key)
    st = collections.Counter(); lay = collections.Counter(); ingame = 0; tot = 0
    for wid in r['ways']:
        w = W.get(wid)
        if not w or w['tags'].get('railway') in (None, 'platform', 'station'): continue
        pts = [proj(*p) for p in w['geom']]; L = plen(pts)
        tt = w['tags']
        s = 'tunel' if tt.get('tunnel') not in (None, 'no') else 'elevado' if tt.get('bridge') not in (None, 'no') else 'trincheira' if tt.get('cutting') in ('yes', 'both', 'left', 'right') else 'superficie'
        st[s] += L; tot += L
        if s != 'superficie': lay[f"{s} layer {tt.get('layer', '?')}"] += L
        mid = pts[len(pts) // 2]
        if gg.near(mid[0], mid[1], 12)[0] is not None: ingame += L
    if tot < 300: continue
    rows.append((t.get('route'), t.get('ref', ''), t.get('name', '')[:46], tot, st, lay, ingame))
for route, ref, name, tot, st, lay, ingame in sorted(rows, key=lambda r: (r[0], r[1])):
    print('%-10s %-12s %-46s %5.1f km no mapa | tunel %4.1f | elevado %4.1f | trincheira %4.1f | superficie %5.1f | no jogo %3.0f%% | %s' % (route, ref[:12], name, tot / 1000, st['tunel'] / 1000, st['elevado'] / 1000, st['trincheira'] / 1000, st['superficie'] / 1000, 100 * ingame / tot, ', '.join(f'{k}: {v / 1000:.1f} km' for k, v in lay.most_common(4))))
