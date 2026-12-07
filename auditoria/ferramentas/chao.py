"""Tipos de chao, alturas e estilos dos predios no mapa do jogo. python chao.py <cidade>   (em auditoria/trabalho/, depois de dump.ts)"""
import json, sys, collections
city = sys.argv[1]
G = json.load(open(f'{city}-game.json', encoding='utf-8'))
tot = [0] * 11; built = [0] * 11; nb = 0
for v in G['grid'].values():
    v = list(v) + [0] * (11 - len(v))
    for i in range(11): tot[i] += v[i]
    if v[9] >= 3:
        nb += 1
        for i in range(11): built[i] += v[i]
land = sum(tot[1:6]) + tot[10]; bl = sum(built[1:6]) + built[10]
print(city, 'chao em terra: cidade %.1f%% | grama %.1f%% | areia %.1f%% | rocha %.1f%% | mata %.1f%%' % tuple(100 * tot[i] / land for i in range(1, 6)))
print('  nas quadras construidas (%d celulas de 100 m com 3+ predios): cidade %.1f%% | quintais e lotes %.1f%% | grama %.1f%% | mata %.1f%% | predios cobrem %.1f%% | arvores/ha %.1f' % (nb, 100 * built[1] / bl, 100 * built[10] / bl, 100 * built[2] / bl, 100 * built[5] / bl, 100 * built[7] / (nb * 10000), built[0] / nb))
hs = sorted(b[4] for b in G['buildings']); n = len(hs)
print('  alturas: mediana %.1f m, p90 %.1f, p99 %.1f, max %.1f | >=25 m: %d (%.2f%%) | >=60 m: %d' % (hs[n // 2], hs[int(n * .9)], hs[int(n * .99)], hs[-1], sum(h >= 25 for h in hs), 100 * sum(h >= 25 for h in hs) / n, sum(h >= 60 for h in hs)))
names = {0: 'reboco', 1: 'azulejo', 2: 'granito', 3: 'moderno', 4: 'vidro', 5: 'industrial', 9: 'betao', 13: 'estacao', 14: 'tijolo (favela)', 15: 'pastilha', 17: 'tijolinho'}
print('  fachadas:', {names.get(k, k): '%.1f%%' % (100 * v / n) for k, v in collections.Counter(b[5] for b in G['buildings']).most_common()})
print('  telhados (6 telha, 7 laje, 16 fibrocimento):', {k: '%.1f%%' % (100 * v / n) for k, v in collections.Counter(b[6] for b in G['buildings']).most_common()})
