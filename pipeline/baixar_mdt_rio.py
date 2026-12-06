"""
Baixa o Modelo Digital de Terreno do Lidar 2019 da Prefeitura do Rio (5 m, município inteiro), publicado pelo
Instituto Pereira Passos como serviço de blocos de elevação em LERC (Web Mercator, blocos de 256 × 256):

    python pipeline/baixar_mdt_rio.py [nivel]          (nível 15 por omissão: ~4,4 m no Rio)

Os blocos vão para pipeline/cache/rio/lidar/z<nivel>/<y>_<x>.lerc (fora do git); os que o serviço não tem (fora
do município) ficam listados em vazios.txt, para não se pedirem de novo. Retoma o que faltar. O gerador lê-os
em pipeline/cidade/lidar.ts.
"""
import json
import math
import os
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

URL = 'https://tiles.arcgis.com/tiles/OlP4dGNtIcnD3RYf/arcgis/rest/services/Painel_de_Monitoramento_3D_Reviver_Centro__23032022__WEL/ImageServer'
Z = int(sys.argv[1]) if len(sys.argv) > 1 else 15
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cache', 'rio', 'lidar', f'z{Z}')
os.makedirs(OUT, exist_ok=True)
UA = {'User-Agent': 'shadowgames-pipeline/1.0 (gerador de mapa offline)'}

ORIGIN = 20037508.342789244
info = json.loads(urllib.request.urlopen(urllib.request.Request(URL + '?f=json', headers=UA), timeout=60).read())
ext = info['fullExtent']
size = 2 * ORIGIN / 2 ** Z  # metros de Web Mercator por bloco
x0, x1 = int((ext['xmin'] + ORIGIN) // size), int((ext['xmax'] + ORIGIN) // size)
y0, y1 = int((ORIGIN - ext['ymax']) // size), int((ORIGIN - ext['ymin']) // size)
vazios_f = os.path.join(OUT, 'vazios.txt')
vazios = set(open(vazios_f).read().split()) if os.path.exists(vazios_f) else set()
todos = [(y, x) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
falta = [(y, x) for y, x in todos if f'{y}_{x}' not in vazios and not os.path.exists(os.path.join(OUT, f'{y}_{x}.lerc'))]
print(f'nível {Z}: {len(todos)} blocos na extensão do serviço, {len(falta)} por baixar', flush=True)


def baixa(yx):
    y, x = yx
    for tentativa in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(f'{URL}/tile/{Z}/{y}/{x}', headers=UA), timeout=60) as r:
                data = r.read()
            if len(data) < 64:
                return 'vazio', yx
            tmp = os.path.join(OUT, f'{y}_{x}.part')
            open(tmp, 'wb').write(data)
            os.replace(tmp, os.path.join(OUT, f'{y}_{x}.lerc'))
            return 'ok', yx
        except urllib.error.HTTPError as e:
            if e.code in (404, 400):
                return 'vazio', yx
            time.sleep(2 + 3 * tentativa)
        except Exception:
            time.sleep(2 + 3 * tentativa)
    return 'falhou', yx


n = {'ok': 0, 'vazio': 0, 'falhou': 0}
with ThreadPoolExecutor(4) as ex:
    for i, (res, (y, x)) in enumerate(ex.map(baixa, falta)):
        n[res] += 1
        if res == 'vazio':
            vazios.add(f'{y}_{x}')
        if (i + 1) % 200 == 0:
            print(f'  {i + 1} / {len(falta)}: {n}', flush=True)
            open(vazios_f, 'w').write('\n'.join(sorted(vazios)))
open(vazios_f, 'w').write('\n'.join(sorted(vazios)))
print('RESULTADO', n, 'em', OUT)
