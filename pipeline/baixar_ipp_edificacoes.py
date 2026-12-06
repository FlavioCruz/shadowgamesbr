"""
Baixa a base de edificações do IPP (Prefeitura do Rio, "Edificações (2013)", restituição de imagens de 2013 na
escala 1:2.000; CC BY 4.0, Instituto Pereira Passos) do serviço público do ArcGIS Online, em páginas de 2.000, para
pipeline/cache/rio/ipp/. Cada polígono traz a altura (ALTURA), as cotas da base e do topo (BASE, TOPO) e o tipo
(edificação, edificação em favela, as projeções dos andares de cima, construção, ruína, telheiro...).

    python pipeline/baixar_ipp_edificacoes.py

Retoma de onde parou (as páginas já baixadas ficam). No fim junta tudo em ipp-edificacoes.geojsonseq (um polígono
por linha, em longitude/latitude).
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

URL = 'https://services5.arcgis.com/mgrvZxGU0bSJbVld/arcgis/rest/services/Quadras_Lotes_Edificacoes/FeatureServer/0/query'
PAGE = 2000
DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cache', 'rio', 'ipp')
os.makedirs(DIR, exist_ok=True)


def get(params):
    q = urllib.parse.urlencode(params)
    for k in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(URL + '?' + q, headers={'User-Agent': 'shadowgames-pipeline'}), timeout=120) as r:
                return json.loads(r.read())
        except Exception as e:
            err = e
            time.sleep(3 + k * 5)
    raise RuntimeError(f'falhou: {err}')


total = get({'where': '1=1', 'returnCountOnly': 'true', 'f': 'json'})['count']
pages = (total + PAGE - 1) // PAGE
print(f'{total} edificações, {pages} páginas', flush=True)


def page(i):
    f = os.path.join(DIR, f'p{i:05d}.json')
    if os.path.exists(f):
        return 0
    d = get({'where': '1=1', 'outFields': 'ALTURA,BASE,TOPO,Tipo,cod_unico', 'orderByFields': 'FID', 'resultOffset': i * PAGE, 'resultRecordCount': PAGE, 'outSR': 4326, 'geometryPrecision': 7, 'f': 'geojson'})
    tmp = f + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as out:
        json.dump(d.get('features', []), out)
    os.replace(tmp, f)
    return len(d.get('features', []))


done = 0
with ThreadPoolExecutor(4) as ex:
    for i, n in enumerate(ex.map(page, range(pages))):
        done += 1
        if done % 50 == 0:
            print(f'  {done} de {pages} páginas', flush=True)

out = os.path.join(os.path.dirname(DIR), 'ipp-edificacoes.geojsonseq')
n = 0
with open(out + '.tmp', 'w', encoding='utf-8') as o:
    for i in range(pages):
        for feat in json.load(open(os.path.join(DIR, f'p{i:05d}.json'), encoding='utf-8')):
            o.write(json.dumps(feat, ensure_ascii=False) + '\n')
            n += 1
os.replace(out + '.tmp', out)
print(f'{n} edificações em {out}')
if n < total * 0.99:
    sys.exit(f'faltam edificações: {n} de {total}')
