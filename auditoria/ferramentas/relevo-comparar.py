"""Compara o relevo do jogo com o MDT oficial (Lidar) nos pontos de rua. python terr3.py <cidade>"""
import json, sys, math, statistics as st
city = sys.argv[1]
P = json.load(open(f'{city}-terr-pts.json', encoding='utf-8'))
G = json.load(open(f'{city}-terr-game.json'))
Rl = json.load(open(f'{city}-terr-real.json'))
rows = []
for i, p in enumerate(P):
    ga, gb = G[2 * i], G[2 * i + 1]; ra, rb = Rl[2 * i], Rl[2 * i + 1]
    if ga is None or gb is None or ra is None or rb is None: continue
    if ra < -50 or rb < -50 or ra > 1200: continue
    rows.append({'name': p['name'], 'hw': p['hw'], 'll': p['a'], 'game': ga[0], 'real': ra, 'err': ga[0] - ra, 'gslope': abs(gb[0] - ga[0]) / 24 * 100, 'rslope': abs(rb - ra) / 24 * 100, 'gdir': (gb[0] - ga[0]), 'rdir': (rb - ra)})
n = len(rows)
err = [r['err'] for r in rows]; ae = sorted(abs(e) for e in err)
print('pontos validos', n)
print('erro de cota (jogo - real): media %.2f m, mediana %.2f, RMSE %.2f, |erro| mediano %.2f, p90 %.2f, p99 %.2f, max %.1f' % (st.mean(err), st.median(err), math.sqrt(sum(e * e for e in err) / n), ae[n // 2], ae[int(n * .9)], ae[int(n * .99)], ae[-1]))
for thr in (1, 2, 3, 5, 10): print('  |erro| > %d m: %.1f%%' % (thr, 100 * sum(1 for e in ae if e > thr) / n))
print('  jogo mais ALTO que o real em mais de 2 m: %.1f%%; mais BAIXO: %.1f%%' % (100 * sum(1 for e in err if e > 2) / n, 100 * sum(1 for e in err if e < -2) / n))
flat = [r for r in rows if r['rslope'] < 2]
print('trechos realmente planos (<2%%): %d; destes, no jogo com >5%%: %.1f%%; >8%%: %.1f%%; >12%%: %.1f%%' % (len(flat), 100 * sum(1 for r in flat if r['gslope'] > 5) / len(flat), 100 * sum(1 for r in flat if r['gslope'] > 8) / len(flat), 100 * sum(1 for r in flat if r['gslope'] > 12) / len(flat)))
steep = [r for r in rows if r['rslope'] > 8]
print('trechos realmente ingremes (>8%%): %d; destes, no jogo com <4%%: %.1f%%' % (len(steep), 100 * sum(1 for r in steep if r['gslope'] < 4) / max(1, len(steep))))
ds = [r['gslope'] - r['rslope'] for r in rows]
print('declive jogo - real: media %.2f pp; |dif| mediano %.2f pp; p90 %.2f pp' % (st.mean(ds), sorted(abs(d) for d in ds)[n // 2], sorted(abs(d) for d in ds)[int(n * .9)]))
low = [r for r in rows if r['real'] < 10]
print('na baixada (cota real < 10 m): %d pontos; erro medio %.2f; |erro|>2 m: %.1f%%' % (len(low), st.mean(r['err'] for r in low), 100 * sum(1 for r in low if abs(r['err']) > 2) / len(low)))
print('== piores cotas (jogo x real)')
for r in sorted(rows, key=lambda r: -abs(r['err']))[:22]: print('   %-38s %-12s jogo %6.1f real %6.1f  erro %+6.1f  (%.5f, %.5f)' % (r['name'][:38], r['hw'], r['game'], r['real'], r['err'], r['ll'][1], r['ll'][0]))
print('== relevo que nao existe (real plano, jogo inclinado)')
for r in sorted(flat, key=lambda r: -r['gslope'])[:22]: print('   %-38s %-12s jogo %4.1f%% real %4.1f%%  cota jogo %5.1f real %5.1f (%.5f, %.5f)' % (r['name'][:38], r['hw'], r['gslope'], r['rslope'], r['game'], r['real'], r['ll'][1], r['ll'][0]))
json.dump(rows, open(f'{city}-terr-cmp.json', 'w', encoding='utf-8'), ensure_ascii=False)
