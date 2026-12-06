import json, math, collections
def load(city):
    G = json.load(open(f'{city}-game.json', encoding='utf-8'))
    D = json.load(open(f'{city}-osm.json', encoding='utf-8'))
    o = G['manifest']['origin']
    lat0 = math.radians(o['lat'])
    mlat = 111132.92 - 559.82 * math.cos(2 * lat0) + 1.175 * math.cos(4 * lat0)
    mlon = 111412.84 * math.cos(lat0) - 93.5 * math.cos(3 * lat0)
    proj = lambda lon, lat: ((lon - o['lon']) * mlon, -(lat - o['lat']) * mlat)
    unproj = lambda x, z: (o['lon'] + x / mlon, o['lat'] - z / mlat)
    return G, D, proj, unproj
def plen(pts):
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]))
class Grid:
    def __init__(self, cell=50):
        self.c = cell; self.m = collections.defaultdict(list)
    def add_seg(self, a, b, item):
        n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / (self.c / 2)))
        for i in range(n + 1):
            x = a[0] + (b[0] - a[0]) * i / n; z = a[1] + (b[1] - a[1]) * i / n
            self.m[(int(x // self.c), int(z // self.c))].append((a, b, item))
    def add_pt(self, p, item):
        self.m[(int(p[0] // self.c), int(p[1] // self.c))].append((p, p, item))
    def near(self, x, z, r):
        best = None; bd = r
        cx, cz = int(x // self.c), int(z // self.c); k = int(r // self.c) + 1
        for i in range(cx - k, cx + k + 1):
            for j in range(cz - k, cz + k + 1):
                for a, b, item in self.m.get((i, j), ()):
                    vx, vz = b[0] - a[0], b[1] - a[1]; l2 = vx * vx + vz * vz
                    t = 0 if l2 == 0 else max(0, min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / l2))
                    d = math.hypot(a[0] + vx * t - x, a[1] + vz * t - z)
                    if d < bd: bd = d; best = item
        return best, bd
