"""Le o MDT Lidar 2019 da Prefeitura do Rio (5 m) nos pontos de amostra. python terr2.py rio"""
import json, sys, urllib.request, urllib.parse, time
city = sys.argv[1]
pts = json.load(open(f'{city}-terr-ll.json'))
U = 'https://pgeo3.rio.rj.gov.br/arcgis/rest/services/Cartografia/Modelo_Digital_de_Terreno__Lidar_2019__escala_1_10_000_/MapServer/identify?'
out = []
for i, (lon, lat) in enumerate(pts):
    q = urllib.parse.urlencode({'f': 'json', 'geometry': f'{lon},{lat}', 'geometryType': 'esriGeometryPoint', 'sr': 4326, 'tolerance': 1, 'mapExtent': f'{lon - .002},{lat - .002},{lon + .002},{lat + .002}', 'imageDisplay': '400,400,96', 'returnGeometry': 'false'})
    v = None
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(U + q, headers={'User-Agent': 'city-audit'}), timeout=30) as r:
                res = json.loads(r.read()).get('results', [])
            if res:
                try: v = float(res[0]['attributes'].get('Classify.Pixel Value'))
                except Exception: v = None
            break
        except Exception as e:
            time.sleep(2)
    out.append(v)
    if i % 100 == 0: print(i, v, flush=True)
    time.sleep(0.05)
json.dump(out, open(f'{city}-terr-real.json', 'w'))
print('feito', sum(1 for v in out if v is not None), 'de', len(out))
