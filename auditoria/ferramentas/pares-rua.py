"""Junta a foto real e a captura do jogo lado a lado. python pares.py <prefixo>"""
import json, sys, os
from PIL import Image, ImageDraw
pref = sys.argv[1]
os.makedirs('pares', exist_ok=True)
for p in json.load(open(f'{pref}-pts.json', encoding='utf-8')):
    a, b = f"fotos/{pref}-{p['id']}.jpg", f"caps/{pref}-{p['id']}.png"
    if not (os.path.exists(a) and os.path.exists(b)): continue
    A = Image.open(a).convert('RGB'); B = Image.open(b).convert('RGB')
    H = 560
    A = A.resize((round(A.width * H / A.height), H)); B = B.resize((round(B.width * H / B.height), H))
    if A.width > 760: A = A.crop(((A.width - 760) // 2, 0, (A.width - 760) // 2 + 760, H))
    out = Image.new('RGB', (A.width + B.width + 6, H + 22), (0, 0, 0))
    out.paste(A, (0, 22)); out.paste(B, (A.width + 6, 22))
    ImageDraw.Draw(out).text((4, 4), f"{p['id']}: {p['what']} | foto real ({p['date']}) a esquerda, jogo a direita", fill=(255, 255, 255))
    out.save(f"pares/{pref}-{p['id']}.jpg", quality=82)
    print(p['id'])
