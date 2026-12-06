"""Altura dos tabuleiros das pontes com nome do Porto contra a superficie Lidar da DGT (MDS-2m, com as pontes).
O MDS tem o tabuleiro de verdade; no meio vao de cada ponte (a metade central do comprimento) compara a mediana
do MDS ao longo do eixo do OSM com a mediana do tabuleiro do jogo nos mesmos pontos.

    python pontes-mds.py porto      (em auditoria/trabalho/, depois de jogo-extrair.ts)
"""
import os
import statistics
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import load, Grid  # noqa: E402
import importlib.util  # noqa: E402

spec = importlib.util.spec_from_file_location('rlp', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'relevo-lidar-porto.py'))
rlp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rlp)

city = sys.argv[1] if len(sys.argv) > 1 else 'porto'
G, D, proj, unproj = load(city)
MDS = rlp.Lidar(os.path.join(os.path.dirname(rlp.PASTA), 'MDS-2m'))
deck = Grid(20)
for d in G['decks']:
    if d['kind'] == 2:
        continue
    for i in range(0, len(d['pts']), 3):
        deck.add_pt((d['pts'][i], d['pts'][i + 2]), d['pts'][i + 1])

allpts = Grid(20)
for d in G['decks']:
    if d['kind'] == 2:
        continue
    for i in range(0, len(d['pts']), 3):
        allpts.add_pt((d['pts'][i], d['pts'][i + 2]), d['pts'][i + 1])


def stacked(x, z, y):
    cx, cz = int(x // 20), int(z // 20)
    for i in range(cx - 1, cx + 2):
        for j in range(cz - 1, cz + 2):
            for p, _, yy in allpts.m.get((i, j), ()):
                if yy > y + 10 and ((p[0] - x) ** 2 + (p[1] - z) ** 2) ** 0.5 < 8:
                    return True
    return False


by_name = {}
for w in D['ways']:
    t = w['tags']
    if 'geom' not in w or t.get('bridge') in (None, 'no') or not (t.get('highway') or t.get('railway')):
        continue
    name = t.get('bridge:name') or t.get('name') or ''
    if not name or not any(k in name for k in ('Ponte', 'Viaduto')):
        continue
    by_name.setdefault(name, []).append(w)

rows = []
for name, ways in by_name.items():
    real, game = [], []
    for w in ways:
        pts = [proj(*p) for p in w['geom']]
        L = sum(((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5 for a, b in zip(pts, pts[1:]))
        if L < 60:
            continue
        acc = 0
        for a, b in zip(pts, pts[1:]):
            seg = ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5
            n = max(1, int(seg / 4))
            for k in range(n):
                s = acc + seg * k / n
                if not (0.25 * L <= s <= 0.75 * L):
                    continue
                x, z = a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n
                # o eixo do OSM pode passar ao lado do tabuleiro: o mais alto do MDS a +-6 m, de lado
                sl = ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5 or 1
                nx, nz = -(b[1] - a[1]) / sl, (b[0] - a[0]) / sl
                vals = [MDS.at(*unproj(x + nx * o, z + nz * o)) for o in (-6, -3, 0, 3, 6)]
                vals = [v for v in vals if v is not None]
                r = max(vals) if vals else None
                g, dist = deck.near(x, z, 8)
                # debaixo de outro tabuleiro (o de baixo da Luiz I) o MDS ve o de cima: fica de fora
                if g is not None and stacked(x, z, g):
                    continue
                if r is not None and g is not None:
                    real.append(r)
                    game.append(g)
            acc += seg
    if len(real) >= 5:
        rows.append((name, len(real), statistics.median(real), statistics.median(game)))

ok = 0
print(f'{"ponte":44s} | pontos | MDS (real) | jogo | diferenca')
for name, n, r, g in sorted(rows, key=lambda x: -x[2]):
    print(f'{name[:44]:44s} | {n:6d} | {r:10.1f} | {g:6.1f} | {g - r:+6.1f}')
    ok += abs(g - r) <= 3
print(f'a menos de 3 m do real: {ok} de {len(rows)}')
