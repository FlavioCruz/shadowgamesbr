"""Relevo do jogo contra o Copernicus (DSM de 30 m do cache do gerador) nos pontos de rua sorteados por terr1.py.
O DSM inclui os predios: o chao real fica 0 a ~8 m abaixo dele em cidade. O jogo muito abaixo do DSM = relevo desabado.
python terr-dsm.py <cidade> <dem.json do cache>      (corre em auditoria/trabalho/, depois de terr1.py e hsample.ts)"""
import json, sys, math, statistics as st
import numpy as np
city, demf = sys.argv[1], sys.argv[2]
meta = json.load(open(demf))
dem = np.fromfile(demf.replace('.json', '.bin'), dtype=np.float32).reshape(meta['height'], meta['width'])
def alt(lon, lat):
    fx = (lon - meta['west']) / meta['dLon'] - 0.5; fy = (meta['north'] - lat) / meta['dLat'] - 0.5
    i = max(0, min(meta['width'] - 2, int(math.floor(fx)))); j = max(0, min(meta['height'] - 2, int(math.floor(fy))))
    u = min(1, max(0, fx - i)); v = min(1, max(0, fy - j))
    return float(dem[j, i] * (1 - u) * (1 - v) + dem[j, i + 1] * u * (1 - v) + dem[j + 1, i] * (1 - u) * v + dem[j + 1, i + 1] * u * v)
P = json.load(open(f'{city}-terr-pts.json', encoding='utf-8')); G = json.load(open(f'{city}-terr-game.json'))
rows = []
for i, p in enumerate(P):
    ga = G[2 * i]
    if ga is None: continue
    d = alt(*p['a'])
    rows.append((ga[0] - d, ga[0], d, p['name'], p['a']))
n = len(rows); dif = [r[0] for r in rows]
print(city, ': jogo - DSM em', n, 'pontos de rua | media %.1f m | mediana %.1f m' % (st.mean(dif), st.median(dif)))
for thr in (-5, -10, -20, -40): print('  jogo mais BAIXO que o DSM em mais de %d m: %.1f%%' % (-thr, 100 * sum(1 for d in dif if d < thr) / n))
for thr in (3, 8): print('  jogo mais ALTO que o DSM em mais de %d m: %.1f%%' % (thr, 100 * sum(1 for d in dif if d > thr) / n))
print('== piores')
for r in sorted(rows)[:25]: print('   %-40s jogo %6.1f  DSM %6.1f  dif %+6.1f  (%.5f, %.5f)' % (r[3][:40], r[1], r[2], r[0], r[4][1], r[4][0]))
json.dump(rows, open(f'{city}-terr-dsm.json', 'w', encoding='utf-8'), ensure_ascii=False)
