"""
Baixa os limites oficiais das favelas do Rio (Prefeitura, camada Hosted/Limites_de_Favelas do servidor do IPP) para
pipeline/cache/rio/favelas.json (os anéis em longitude/latitude, com o nome). O gerador dá o estilo de favela aos
prédios dentro deles (os da base do IPP já vêm marcados; nos outros, o limite decide).

    python pipeline/baixar_favelas_rio.py
"""
import json
import os
import urllib.parse
import urllib.request

URL = 'https://pgeo3.rio.rj.gov.br/arcgis/rest/services/Hosted/Limites_de_Favelas/FeatureServer/0/query?'
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cache', 'rio', 'favelas.json')
feats = []
off = 0
while True:
    q = urllib.parse.urlencode({'where': '1=1', 'outFields': 'nome', 'outSR': 4326, 'f': 'json', 'resultOffset': off, 'resultRecordCount': 500, 'geometryPrecision': 6})
    d = json.loads(urllib.request.urlopen(urllib.request.Request(URL + q, headers={'User-Agent': 'shadowgames-pipeline'}), timeout=120).read())
    fs = d.get('features', [])
    feats += [{'nome': f['attributes'].get('nome'), 'rings': f['geometry'].get('rings', [])} for f in fs if f.get('geometry')]
    off += len(fs)
    if not fs or not d.get('exceededTransferLimit'):
        break
json.dump(feats, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
print(f'{len(feats)} favelas em {out}')
