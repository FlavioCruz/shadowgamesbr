"""
Texturas fotográficas d'A Invicta: baixa do Poly Haven (todas CC0, domínio público) e prepara para o jogo.

Para cada material saem dois JPG de 1024 px em public/cidade/tex/:
  <nome>_c.jpg  a cor (já com a oclusão do relevo), ajustada: dessaturada e com o brilho médio pedido, para
                o jogo poder tingir (o reboco de cada prédio tem a sua cor)
  <nome>_n.jpg  R e G = a normal (OpenGL), B = a rugosidade
e o index.json com a ordem (a camada de cada um nas texturas do jogo) e o tamanho real de cada uma.

Uso (Python 3 com o Pillow): python pipeline/texturas.py
Os originais ficam em pipeline/cache/tex/ (fora do git).
"""
import json
import os
import sys
import urllib.request
from PIL import Image, ImageOps, ImageStat

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'pipeline', 'cache', 'tex')
OUT = os.path.join(ROOT, 'public', 'cidade', 'tex')
UA = {'User-Agent': 'Mozilla/5.0 (texture-pipeline)'}
SIZE = 1024

# nome no jogo, id no Poly Haven, saturação mantida (0 = cinzento), brilho médio (0-1, sRGB; None = como está),
# tamanho real (m) se o Poly Haven não disser
MATERIALS = [
    ('asphalt', 'asphalt_02', 0.5, 0.24, None),
    ('cobble', 'cobblestone_floor_001', 0.35, 0.40, None),
    ('calcada', 'cobblestone_floor_08', 0.25, 0.72, None),
    ('slab', 'granite_tile_04', 0.3, 0.44, None),
    ('grass', 'leafy_grass', 1.0, None, None),
    ('rock', 'rock_face', 0.3, 0.42, None),
    ('plaster', 'painted_plaster_wall', 0.0, 0.80, None),
    ('grime', 'grey_plaster', 0.15, 0.66, None),
    ('ashlar', 'stone_block_wall', 0.12, 0.55, None),
    ('roof', 'clay_roof_tiles_02', 1.0, None, None),
    ('slate', 'grey_roof_tiles', 0.4, 0.32, None),
    ('wood', 'distressed_painted_planks', 0.0, 0.70, None),
    ('metal', 'green_metal_rust', 0.0, 0.55, None),
    ('concrete', 'concrete_wall_008', 0.3, 0.60, None),
    ('shutter', 'painted_metal_shutter', 0.0, 0.62, None),
    ('bark', 'bark_platanus', 0.8, None, None),
    ('brick', 'red_brick_03', 0.85, 0.42, None),
]


def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return path
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r, open(path, 'wb') as f:
        f.write(r.read())
    return path


def files(asset):
    req = urllib.request.Request(f'https://api.polyhaven.com/files/{asset}', headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def info(asset):
    req = urllib.request.Request(f'https://api.polyhaven.com/info/{asset}', headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def adjust(color, keep, mean):
    """Dessatura (mantém `keep` da cor) e leva o brilho médio para `mean`."""
    gray = ImageOps.grayscale(color).convert('RGB')
    out = Image.blend(gray, color, keep) if keep < 1 else color
    if mean is not None:
        cur = sum(ImageStat.Stat(ImageOps.grayscale(out)).mean) / 255
        k = mean / max(cur, 1e-3)
        out = out.point(lambda v: max(0, min(255, round(v * k))))
    return out


def main():
    os.makedirs(CACHE, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    index = []
    # com nomes na linha de comando, só refaz esses (os outros ficam como estão, sem mexer nos JPG)
    only = set(sys.argv[1:])
    for name, asset, keep, mean, size_m in MATERIALS:
        if only and name not in only:
            dims = info(asset).get('dimensions') or [2000, 2000]
            index.append({'name': name, 'asset': asset, 'meters': size_m or round(dims[0] / 1000, 3)})
            continue
        f = files(asset)
        urls = {k: f[k]['1k']['jpg']['url'] for k in ('Diffuse', 'nor_gl', 'arm')}
        paths = {k: get(u, os.path.join(CACHE, os.path.basename(u))) for k, u in urls.items()}
        diff = Image.open(paths['Diffuse']).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)
        nor = Image.open(paths['nor_gl']).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)
        arm = Image.open(paths['arm']).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)
        ao, rough, _ = arm.split()
        # a oclusão entra na cor (suave: o SSAO e a luz do jogo fazem o resto)
        ao_soft = ao.point(lambda v: round(255 - (255 - v) * 0.7))
        diff = Image.composite(diff, Image.new('RGB', diff.size), ao_soft)
        diff = adjust(diff, keep, mean)
        nr, ng, _ = nor.split()
        data = Image.merge('RGB', (nr, ng, rough))
        diff.save(os.path.join(OUT, f'{name}_c.jpg'), quality=86, optimize=True, progressive=True)
        data.save(os.path.join(OUT, f'{name}_n.jpg'), quality=90, optimize=True, progressive=True)
        dims = info(asset).get('dimensions') or [2000, 2000]
        meters = size_m or round(dims[0] / 1000, 3)
        index.append({'name': name, 'asset': asset, 'meters': meters})
        print(f'  {name:9s} {asset:26s} {meters} m')
    with open(os.path.join(OUT, 'index.json'), 'w', encoding='utf8') as fp:
        json.dump({'source': 'Poly Haven (polyhaven.com), CC0', 'size': SIZE, 'materials': index}, fp, indent=1)


if __name__ == '__main__':
    main()
