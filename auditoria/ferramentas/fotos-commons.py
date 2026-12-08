"""Fotos de referência do Wikimedia Commons perto dos pontos dos pares (só para comparar à vista; não entram no jogo).

python fotos-commons.py <pontos.json> <prefixo> [raio_m=150] [n=4]

Para cada ponto, as n fotos geolocalizadas mais perto (a menos de raio metros) com licença livre: grava a miniatura
(800 px) em fotos/commons/<prefixo>-<id>-<k>.jpg e, em fotos/commons/<prefixo>-fontes.tsv, o título, o autor, a licença
e o endereço de cada uma (a atribuição, caso alguma vá parar a um documento). Ficam em auditoria/trabalho, fora do git.
"""
import json, os, sys, time, urllib.parse, urllib.request, html, re

UA = 'city-reference-check/1.0'
pts = json.load(open(sys.argv[1], encoding='utf-8'))
# (IDS=a,b,c: só esses pontos, para repetir os que falharam)
if os.environ.get('IDS'):
    pts = [p for p in pts if p['id'] in os.environ['IDS'].split(',')]
pref = sys.argv[2]
R = int(sys.argv[3]) if len(sys.argv) > 3 else 150
N = int(sys.argv[4]) if len(sys.argv) > 4 else 4
os.makedirs('fotos/commons', exist_ok=True)


def get(url):
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=40) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            err = e
            time.sleep(2 + k * 3)
    raise err


def clean(s):
    return re.sub(r'<[^>]+>', '', html.unescape(s or '')).strip()


rows = []
for p in pts:
    q = urllib.parse.urlencode({
        'action': 'query', 'format': 'json', 'generator': 'geosearch', 'ggscoord': f"{p['lat']}|{p['lon']}", 'ggsradius': R,
        # (15 de cada vez: com 50, o Commons só devolve as miniaturas e os metadados de parte delas e o resto fica para
        # uma continuação, e as praças mais fotografadas saíam com zero)
        'ggsnamespace': 6, 'ggslimit': 15, 'prop': 'imageinfo|coordinates', 'iiprop': 'url|extmetadata|mime', 'iiurlwidth': 800,
    })
    try:
        data = json.loads(get('https://commons.wikimedia.org/w/api.php?' + q))
    except Exception as e:  # noqa: BLE001
        print(p['id'], 'ERRO', str(e)[:80])
        continue
    pages = list((data.get('query') or {}).get('pages', {}).values())
    cands = []
    for pg in pages:
        ii = (pg.get('imageinfo') or [{}])[0]
        if ii.get('mime') != 'image/jpeg' or not ii.get('thumburl'):
            continue
        meta = ii.get('extmetadata') or {}
        lic = clean((meta.get('LicenseShortName') or {}).get('value'))
        if not re.search(r'CC|public domain|PD|GFDL', lic, re.I):
            continue
        co = (pg.get('coordinates') or [{}])[0]
        d = ((co.get('lat', p['lat']) - p['lat']) * 111000) ** 2 + ((co.get('lon', p['lon']) - p['lon']) * 111000 * 0.75) ** 2
        cands.append((d, pg['title'], ii['thumburl'], ii.get('descriptionurl', ''), clean((meta.get('Artist') or {}).get('value')), lic))
    cands.sort()
    for k, (d, title, thumb, page, artist, lic) in enumerate(cands[:N]):
        f = f"fotos/commons/{pref}-{p['id']}-{k}.jpg"
        try:
            open(f, 'wb').write(get(thumb))
        except Exception as e:  # noqa: BLE001
            print(p['id'], 'ERRO foto', str(e)[:60])
            continue
        rows.append('\t'.join([p['id'], str(k), title, artist[:80], lic, page, f'{d ** 0.5:.0f} m']))
    print(p['id'], len(cands), 'fotos livres a menos de', R, 'm; gravadas', min(N, len(cands)), flush=True)
    # (o Commons limita os pedidos: com 0,5 s dava 429)
    time.sleep(2)
open(f'fotos/commons/{pref}-fontes.tsv', 'a' if os.environ.get('IDS') else 'w', encoding='utf-8').write('ponto\tk\ttítulo\tautor\tlicença\tpágina\tdistância\n' + '\n'.join(rows) + '\n')
