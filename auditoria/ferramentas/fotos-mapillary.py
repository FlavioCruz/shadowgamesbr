"""Fotos do Mapillary para os pontos da auditoria. python mly.py <pontos.json> <prefixo-saida>
pontos: [{id, lon, lat, r?}] -> grava fotos/<prefixo>-<id>.jpg e <prefixo>-pts.json (para tests/.compare.mjs)"""
import json, sys, urllib.request, urllib.parse, time, os
tok = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'pipeline', 'cache', 'mapillary-token.txt')).read().strip()
pts = json.load(open(sys.argv[1], encoding='utf-8'))
pref = sys.argv[2]
out = []
def get(url):
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'city-audit'}), timeout=40) as r: return r.read()
        except Exception as e:
            err = e; time.sleep(2)
    raise err
for p in pts:
    best = None
    for r in (p.get('r', 0.0004), 0.0009, 0.0018):
        q = urllib.parse.urlencode({'access_token': tok, 'fields': 'id,captured_at,compass_angle,computed_compass_angle,geometry,computed_geometry,is_pano,thumb_1024_url,camera_type', 'bbox': f"{p['lon'] - r},{p['lat'] - r},{p['lon'] + r},{p['lat'] + r}", 'limit': 200})
        try: data = json.loads(get('https://graph.mapillary.com/images?' + q)).get('data', [])
        except Exception as e:
            print(p['id'], 'ERRO', str(e)[:80]); data = []
        c = [d for d in data if not d.get('is_pano') and d.get('thumb_1024_url') and d.get('camera_type', 'perspective') == 'perspective']
        if 'h' in p:  # rumo pedido: a 50 graus
            def dh(d):
                a = d.get('computed_compass_angle', d.get('compass_angle', 0)); return abs((a - p['h'] + 180) % 360 - 180)
            c2 = [d for d in c if dh(d) < 50]
            c = c2 or c
        if c:
            c.sort(key=lambda d: -d['captured_at'])
            # a mais recente das 12 mais recentes que esteja mais perto do ponto
            top = c[:12]
            g = lambda d: (d.get('computed_geometry') or d['geometry'])['coordinates']
            top.sort(key=lambda d: (g(d)[0] - p['lon']) ** 2 + (g(d)[1] - p['lat']) ** 2)
            best = top[0]; break
    if not best:
        print(p['id'], 'sem foto'); continue
    geo = (best.get('computed_geometry') or best['geometry'])['coordinates']
    hd = best.get('computed_compass_angle', best.get('compass_angle', 0))
    f = f"fotos/{pref}-{p['id']}.jpg"
    try: open(f, 'wb').write(get(best['thumb_1024_url']))
    except Exception as e:
        print(p['id'], 'ERRO foto', str(e)[:80]); continue
    date = time.strftime('%Y-%m', time.gmtime(best['captured_at'] / 1000))
    out.append({'id': p['id'], 'lon': geo[0], 'lat': geo[1], 'heading': hd, 'date': date, 'what': p.get('what', ''), 'mly': best['id']})
    print(p['id'], date, round(hd), geo, flush=True)
json.dump(out, open(f'{pref}-pts.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
