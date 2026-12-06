"""Le o terreno Lidar da DGT (colecao MDT-2m, baixada para pipeline/cache/porto/lidar/MDT-2m/) nos pontos de amostra.
Faz para o Porto o que relevo-lidar-rio.py faz para o Rio: grava <cidade>-terr-real.json, e depois relevo-comparar.py
compara o relevo do jogo com o terreno real.

    python relevo-lidar-porto.py porto              (em auditoria/trabalho/, depois de relevo-pontos.py)
    python relevo-lidar-porto.py --ponto -8.6146 41.1458     (a cota real de um ponto)

Os blocos sao GeoTIFF de 500 x 500 pontos a cada 2 m, em ETRS89 / Portugal TM06 (EPSG:3763), sem dado = -999,
"pixel e ponto" (o ponto de amarracao e o centro do primeiro pixel).
"""
import glob
import json
import math
import os
import sys

import numpy as np
from PIL import Image

PASTA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'pipeline', 'cache', 'porto', 'lidar', 'MDT-2m')

# ETRS89 / Portugal TM06: Mercator transversa no elipsoide GRS80, origem 39 40 05,73 N, 8 07 59,19 O, escala 1
A, F = 6378137.0, 1 / 298.257222101
LAT0, LON0 = math.radians(39 + 40 / 60 + 5.73 / 3600), -math.radians(8 + 7 / 60 + 59.19 / 3600)
E2 = F * (2 - F)


def _m(lat):
    e4, e6 = E2 * E2, E2 ** 3
    return A * ((1 - E2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * lat - (3 * E2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * math.sin(2 * lat)
                + (15 * e4 / 256 + 45 * e6 / 1024) * math.sin(4 * lat) - (35 * e6 / 3072) * math.sin(6 * lat))


def tm06(lon, lat):
    """Longitude/latitude (graus) -> x, y em EPSG:3763 (m)."""
    lat, lon = math.radians(lat), math.radians(lon)
    ep2 = E2 / (1 - E2)
    n = A / math.sqrt(1 - E2 * math.sin(lat) ** 2)
    t = math.tan(lat) ** 2
    c = ep2 * math.cos(lat) ** 2
    a = (lon - LON0) * math.cos(lat)
    x = n * (a + (1 - t + c) * a ** 3 / 6 + (5 - 18 * t + t * t + 72 * c - 58 * ep2) * a ** 5 / 120)
    y = _m(lat) - _m(LAT0) + n * math.tan(lat) * (a * a / 2 + (5 - t + 9 * c + 4 * c * c) * a ** 4 / 24 + (61 - 58 * t + t * t + 600 * c - 330 * ep2) * a ** 6 / 720)
    return x, y


class Lidar:
    def __init__(self, pasta=PASTA):
        self.tiles = {}  # (coluna, linha) do bloco de 1 km -> arquivo (a versao mais nova)
        self.cache = {}
        for f in sorted(glob.glob(os.path.join(pasta, '*.tif'))):
            im = Image.open(f)
            sx, sy, _ = im.tag_v2[33550]
            _, _, _, x0, y0, _ = im.tag_v2[33922]
            w, h = im.size
            self.tiles[(round(x0), round(y0))] = (f, x0, y0, sx, sy, w, h)
        self.n = len(self.tiles)

    def at(self, lon, lat):
        """A cota do terreno (m) em lon/lat, bilinear; None fora dos blocos ou sem dado."""
        x, y = tm06(lon, lat)
        for (kx, ky), (f, x0, y0, sx, sy, w, h) in self.tiles.items():
            # "pixel e ponto": x0, y0 e o centro do primeiro pixel; o bloco vai de x0 - sx/2 a x0 - sx/2 + w*sx
            if x0 - sx / 2 <= x < x0 - sx / 2 + w * sx and y0 + sy / 2 - h * sy < y <= y0 + sy / 2:
                a = self.cache.get(f)
                if a is None:
                    if len(self.cache) > 40:
                        self.cache.clear()
                    a = self.cache[f] = np.array(Image.open(f), dtype=np.float32)
                fx, fy = (x - x0) / sx, (y0 - y) / sy
                i, j = int(max(0, min(w - 2, math.floor(fx)))), int(max(0, min(h - 2, math.floor(fy))))
                u, v = min(1, max(0, fx - i)), min(1, max(0, fy - j))
                q = [a[j, i], a[j, i + 1], a[j + 1, i], a[j + 1, i + 1]]
                if min(q) < -900:
                    return None
                return float(q[0] * (1 - u) * (1 - v) + q[1] * u * (1 - v) + q[2] * (1 - u) * v + q[3] * u * v)
        return None


if __name__ == '__main__':
    L = Lidar()
    if len(sys.argv) >= 4 and sys.argv[1] == '--ponto':
        print(L.n, 'blocos;', 'cota', L.at(float(sys.argv[2]), float(sys.argv[3])))
        sys.exit(0)
    city = sys.argv[1] if len(sys.argv) > 1 else 'porto'
    pts = json.load(open(f'{city}-terr-ll.json'))
    out = [L.at(lon, lat) for lon, lat in pts]
    json.dump(out, open(f'{city}-terr-real.json', 'w'))
    print(L.n, 'blocos; cota lida em', sum(v is not None for v in out), 'de', len(out), 'pontos')
