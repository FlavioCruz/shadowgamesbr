"""Ortofotos oficiais (Prefeitura do Rio, mosaico 2025; DGT, ortos 2021) recortadas em 641 x 481 m a volta de cada ponto.
python aereo.py <rio|porto> <pontos.json> <prefixo>"""
import json, sys, math, urllib.request, urllib.parse, time
city, ptsf, pref = sys.argv[1:4]
W, H = 641.0, 481.0
for p in json.load(open(ptsf, encoding='utf-8')):
    lon, lat = p['lon'], p['lat']
    dlon = W / 2 / (111320 * math.cos(math.radians(lat))); dlat = H / 2 / 110570
    if city == 'rio':
        q = urllib.parse.urlencode({'bbox': f'{lon - dlon},{lat - dlat},{lon + dlon},{lat + dlat}', 'bboxSR': 4326, 'imageSR': 4326, 'size': '1024,768', 'format': 'jpg', 'f': 'image'})
        url = 'https://pgeo3.rio.rj.gov.br/arcgis/rest/services/Imagens/Mosaico_2025/ImageServer/exportImage?' + q
    else:
        R = 6378137.0
        mx = lambda lo: math.radians(lo) * R
        my = lambda la: math.log(math.tan(math.pi / 4 + math.radians(la) / 2)) * R
        q = urllib.parse.urlencode({'SERVICE': 'WMS', 'VERSION': '1.1.1', 'REQUEST': 'GetMap', 'LAYERS': 'Ortos2021-RGB', 'STYLES': '', 'SRS': 'EPSG:3857', 'BBOX': f'{mx(lon - dlon)},{my(lat - dlat)},{mx(lon + dlon)},{my(lat + dlat)}', 'WIDTH': 1024, 'HEIGHT': 768, 'FORMAT': 'image/png'})
        url = 'https://cartografia.dgterritorio.gov.pt/ortos2021/service?' + q
    ok = False
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'city-audit'}), timeout=90) as r: data = r.read()
            if len(data) > 5000:
                open(f"fotos/{pref}-{p['id']}-orto.{'jpg' if city == 'rio' else 'png'}", 'wb').write(data); ok = True; break
        except Exception as e:
            err = e; time.sleep(3)
    print(p['id'], 'ok' if ok else 'FALHOU', flush=True)
