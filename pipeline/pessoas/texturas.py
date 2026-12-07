"""
Reduz as texturas do MakeHuman para o jogo: python pipeline/pessoas/texturas.py <lado> <ficheiro> [...]
Grava ao lado, em pipeline/cache/makehuman/tex/, um JPEG (sem transparência) ou PNG (com) com o lado pedido,
e escreve no ecrã o caminho de cada um, pela ordem dos pedidos.
"""
import os
import sys
import hashlib
from PIL import Image

from logos import LOGOS, unlogo

OUT = 'pipeline/cache/makehuman/tex'
os.makedirs(OUT, exist_ok=True)
side = int(sys.argv[1])
for f in sys.argv[2:]:
    h = hashlib.sha1(f'{f}:{side}:{LOGOS.get(os.path.basename(f))}:m70'.encode()).hexdigest()[:12]
    im = Image.open(f)
    alpha = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
    if alpha:
        im = im.convert('RGBA')
        a = im.getchannel('A')
        alpha = a.getextrema()[0] < 250
    out = os.path.join(OUT, f'{os.path.splitext(os.path.basename(f))[0]}_{side}_{h}.{"png" if alpha else "jpg"}')
    if not os.path.exists(out):
        im = unlogo(im.convert('RGBA' if alpha else 'RGB'), os.path.basename(f))
        w, hh = im.size
        k = side / max(w, hh)
        if k < 1:
            im = im.resize((max(1, round(w * k)), max(1, round(hh * k))), Image.LANCZOS)
        if alpha:
            im.save(out, optimize=True)
        else:
            im.save(out, quality=88, optimize=True)
    print(out)
