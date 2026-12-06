"""As cotas do chao nos lugares de partida do manifesto contra o terreno real (Lidar da DGT, no Porto).
python cotas-lugares.py <jogo>/<escala>       (a partir da raiz do repositorio ou de qualquer pasta)"""
import importlib.util, json, os, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('lp', os.path.join(AQUI, 'relevo-lidar-porto.py')); lp = importlib.util.module_from_spec(spec); spec.loader.exec_module(lp)
L = lp.Lidar()
# os lugares de pipeline/cidades/porto.ts (lon, lat)
LL = {'aliados': (-8.611, 41.148), 'ribeira': (-8.6133, 41.1405), 'clerigos': (-8.6142, 41.1459), 'se': (-8.6112, 41.1424), 'sao-bento': (-8.6106, 41.1455), 'fontainhas': (-8.6045, 41.1418), 'gaia': (-8.614, 41.1375), 'serra-do-pilar': (-8.6078, 41.1383), 'casa-da-musica': (-8.6307, 41.1588), 'foz': (-8.6745, 41.15), 'parque-cidade': (-8.678, 41.169), 'matosinhos': (-8.693, 41.182), 'dragao': (-8.5837, 41.1617), 'sao-joao': (-8.6005, 41.1817), 'aeroporto': (-8.6781, 41.237), 'maia': (-8.623, 41.235), 'gondomar': (-8.532, 41.144)}
m = json.load(open(os.path.join(AQUI, '..', '..', 'public', sys.argv[1], 'manifest.json'), encoding='utf-8'))
worst = 0
for p in m['places']:
    if p['id'] not in LL: continue
    r = L.at(*LL[p['id']]); g = p['y'] - 1  # o manifesto guarda o chao + 1 m
    if r is None: print('%-16s jogo %6.1f | real: sem bloco' % (p['id'], g)); continue
    worst = max(worst, abs(g - r))
    print('%-16s jogo %6.1f | real %6.1f | dif %+6.1f' % (p['id'], g, r, g - r))
print('maior diferenca: %.1f m' % worst)
