"""Ortofoto oficial (esquerda) x jogo visto de cima (direita), mesma area (641 x 481 m, norte para cima). python pares2.py <rio|porto> <pontos.json> <prefixo>"""
import json, sys, os
from PIL import Image, ImageDraw
city, ptsf, pref = sys.argv[1:4]
os.makedirs('pares', exist_ok=True)
for p in json.load(open(ptsf, encoding='utf-8')):
    a = f"fotos/{pref}-{p['id']}-orto.{'jpg' if city == 'rio' else 'png'}"; b = f"caps/{pref}-{p['id']}-top.png"
    if not (os.path.exists(a) and os.path.exists(b)): continue
    A = Image.open(a).convert('RGB').resize((760, 570)); B = Image.open(b).convert('RGB').resize((760, 570))
    out = Image.new('RGB', (760 * 2 + 6, 570 + 22), (0, 0, 0))
    out.paste(A, (0, 22)); out.paste(B, (766, 22))
    ImageDraw.Draw(out).text((4, 4), f"{p['id']}: {p['what']} | foto aerea oficial a esquerda, jogo visto de cima a direita (641 x 481 m, norte em cima)", fill=(255, 255, 255))
    out.save(f"pares/{pref}-{p['id']}-top.jpg", quality=80)
    print(p['id'], end=' ')
