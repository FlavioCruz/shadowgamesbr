"""
O atlas de uma pessoa: python pipeline/pessoas/atlas.py <pedido.json>
O pedido traz o lado do atlas, o ficheiro de saída (.webp) e as peças: a textura, o retângulo do atlas
(frações x0, y0, x1, y1) e, se for o caso, a nova cor de zonas da peça (a camisola) em HSV.
Tira também o símbolo do MakeHuman das camisolas que o têm (logos.py).
"""
import sys
import json
import os
import numpy as np
from PIL import Image
from logos import unlogo

req = json.load(open(sys.argv[1], encoding='utf-8'))
S = req['side']
PAD = 4
atlas = Image.new('RGBA', (S, S), (128, 128, 128, 255))


def recolor(im, zones):
    """Muda o tom e a saturação do tecido nas zonas (frações da textura); o claro-escuro fica."""
    rgb = np.asarray(im.convert('RGB'), dtype=np.float32) / 255
    hsv = np.asarray(im.convert('RGB').convert('HSV'), dtype=np.float32) / 255
    out = rgb.copy()
    H, W = rgb.shape[:2]
    for z in zones:
        x0, y0, x1, y1 = z['box']
        sl = (slice(round(y0 * H), round(y1 * H)), slice(round(x0 * W), round(x1 * W)))
        h, s, v = hsv[sl][..., 0], hsv[sl][..., 1], hsv[sl][..., 2]
        h0, h1 = z.get('from', [0.5, 0.75])
        m = (s > 0.25) & (h >= h0) & (h <= h1)
        th, ts, tv = z['hsv']
        # a cor nova: o tom pedido, a saturação e o valor relativos ao tecido (as dobras e a trama ficam)
        nh = np.full_like(h, th)
        ns = np.clip(s * ts, 0, 1)
        nv = np.clip(v * tv, 0, 1)
        i = np.floor(nh * 6) % 6
        f = nh * 6 - np.floor(nh * 6)
        p_ = nv * (1 - ns)
        q_ = nv * (1 - f * ns)
        t_ = nv * (1 - (1 - f) * ns)
        r = np.choose(i.astype(int), [nv, q_, p_, p_, t_, nv])
        g = np.choose(i.astype(int), [t_, nv, nv, q_, p_, p_])
        b = np.choose(i.astype(int), [p_, p_, t_, nv, nv, q_])
        reg = out[sl]
        reg[m] = np.stack([r, g, b], -1)[m]
        out[sl] = reg
    res = Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGB').convert('RGBA')
    res.putalpha(im.getchannel('A'))
    return res


for p in req['parts']:
    x0, y0, x1, y1 = [round(v * S) for v in p['rect']]
    w, h = x1 - x0 - 2 * PAD, y1 - y0 - 2 * PAD
    if not p.get('file'):
        c = tuple(round(v * 255) for v in p.get('color', [0.5, 0.5, 0.5])) + (255,)
        atlas.paste(Image.new('RGBA', (x1 - x0, y1 - y0), c), (x0, y0))
        continue
    im = unlogo(Image.open(p['file']).convert('RGBA'), os.path.basename(p['file']))
    im = im.resize((max(1, w), max(1, h)), Image.LANCZOS)
    # o cabelo e as sobrancelhas são madeixas quase transparentes: reduzidas, a opacidade média fica abaixo do corte
    # e a pessoa ficava careca; a opacidade sobe (gama) e a cor das madeixas espalha-se para o transparente
    if p.get('alphaBoost'):
        a = np.asarray(im, dtype=np.float32) / 255
        al = a[..., 3]
        al2 = np.clip(1 - (1 - al) ** p['alphaBoost'], 0, 1)
        # a cor média das madeixas onde não havia nada (evita a franja escura no corte)
        m = al > 0.2
        if m.any():
            mean = a[..., :3][m].mean(0)
            a[..., :3] = np.where(al[..., None] > 0.05, a[..., :3] / np.maximum(al[..., None], 0.05) * np.minimum(al[..., None] * 4, 1) + mean * (1 - np.minimum(al[..., None] * 4, 1)), mean)
        a[..., 3] = al2
        im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    if p.get('recolor'):
        im = recolor(im, p['recolor'])
    # o tom (a pele dos pardos: a pele clara tingida a meio caminho)
    if p.get('tint'):
        a = np.asarray(im, dtype=np.float32)
        a[..., :3] = np.clip(a[..., :3] * np.array(p['tint'], dtype=np.float32), 0, 255)
        im = Image.fromarray(a.astype(np.uint8), 'RGBA')
    # a margem: a borda da peça estendida (os mipmaps não puxam a cor do vizinho)
    cell = im.resize((w + 2 * PAD, h + 2 * PAD), Image.NEAREST)
    cell.paste(im, (PAD, PAD))
    atlas.paste(cell, (x0, y0))
atlas.save(req['out'], 'WEBP', quality=req.get('quality', 86), method=6)
print(req['out'])
