"""O símbolo do MakeHuman nas camisolas: tapado com o tecido das costas (usado por texturas.py e atlas.py)."""
from PIL import Image, ImageDraw, ImageFilter

# o símbolo do MakeHuman nas camisolas (uma marca real): tapado com o mesmo tecido das costas, que fica na mesma
# textura ao lado (caixa do símbolo e deslocamento até ao tecido liso, em píxeis da textura de 2048)
LOGOS = {
    'female_casualsuit01_diffuse.png': [((1460, 340, 1780, 720), -1020, 0)],
    'female_casualsuit02_diffuse.png': [((1460, 340, 1780, 620), -1020, 0)],
    'male_casualsuit02_diffuse.png': [((1032, 220, 1272, 460), -760, 0)],
    'male_casualsuit04_diffuse.png': [((1020, 220, 1260, 480), -780, 0)],
}


def unlogo(im, name):
    for (x0, y0, x1, y1), dx, dy in LOGOS.get(name, []):
        k = im.size[0] / 2048
        # com margem: a borda suave da máscara não pode cair em cima do anel do símbolo
        x0, y0, x1, y1 = x0 - 70, y0 - 70, x1 + 70, y1 + 70
        box = tuple(round(v * k) for v in (x0, y0, x1, y1))
        src = im.crop((box[0] + round(dx * k), box[1] + round(dy * k), box[2] + round(dx * k), box[3] + round(dy * k)))
        w, h = box[2] - box[0], box[3] - box[1]
        m = Image.new('L', (w, h), 0)
        ImageDraw.Draw(m).ellipse((w * 0.06, h * 0.06, w * 0.94, h * 0.94), fill=255)
        m = m.filter(ImageFilter.GaussianBlur(min(w, h) * 0.03))
        im.paste(src, box[:2], m)
    return im
