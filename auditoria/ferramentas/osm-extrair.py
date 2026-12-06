"""Auditoria: tira do extrato do OSM o que o gerador nao usa (e o que usa, para contar).
python extract.py <pbf> <W,S,E,N> <saida.json>"""
import json, sys, osmium
pbf, bbox, out = sys.argv[1:4]
W, S, E, N = map(float, bbox.split(','))
def inside(loc):
    return S <= loc.lat <= N and W <= loc.lon <= E
WAY_KEYS = ('highway', 'railway', 'aeroway', 'waterway', 'aerialway', 'power', 'man_made', 'barrier', 'public_transport', 'bridge', 'tunnel')
WAY_KV = {'route': {'ferry'}, 'natural': {'tree_row', 'wetland', 'mud', 'cliff'}, 'leisure': {'swimming_pool', 'track', 'golf_course', 'marina'}, 'amenity': {'fuel', 'bus_station', 'ferry_terminal', 'parking'}, 'landuse': {'railway', 'military', 'cemetery', 'quarry', 'landfill'}}
NODE_KEYS = ('railway', 'public_transport', 'aerialway', 'aeroway', 'power', 'man_made', 'traffic_sign', 'traffic_calming')
NODE_KV = {'highway': None, 'natural': {'tree', 'peak'}, 'amenity': {'fuel', 'taxi', 'ferry_terminal', 'bus_station', 'bicycle_rental', 'parking_entrance', 'bench', 'waste_basket', 'telephone', 'post_box', 'kiosk', 'fountain', 'drinking_water', 'vending_machine', 'clock'}, 'barrier': None, 'emergency': {'fire_hydrant'}, 'tourism': {'artwork', 'information'}, 'historic': None, 'advertising': None}
def want(t, keys, kv):
    for k in keys:
        if k in t: return True
    for k, vs in kv.items():
        v = t.get(k)
        if v is not None and (vs is None or v in vs): return True
    return False
nodes, ways, rels = [], [], []
way_ids = set()
node_ids = set()
n_all = {'building': 0, 'building_h': 0, 'building_lv': 0, 'tree': 0}
fp = osmium.FileProcessor(pbf).with_locations().with_filter(osmium.filter.EmptyTagFilter().enable_for(osmium.osm.NODE))
for o in fp:
    if o.is_node():
        if not inside(o.location): continue
        t = o.tags
        if want(t, NODE_KEYS, NODE_KV):
            nodes.append({'id': o.id, 'lon': o.location.lon, 'lat': o.location.lat, 'tags': dict(t)})
            node_ids.add(o.id)
    elif o.is_way():
        t = o.tags
        isb = 'building' in t or 'building:part' in t
        if not isb and not want(t, WAY_KEYS, WAY_KV): continue
        try:
            geom = [(n.location.lon, n.location.lat) for n in o.nodes]
        except osmium.InvalidLocationError:
            continue
        if not any(S <= la <= N and W <= lo <= E for lo, la in geom): continue
        if isb:
            n_all['building'] += 1
            if 'height' in t: n_all['building_h'] += 1
            if 'building:levels' in t: n_all['building_lv'] += 1
            if not ('height' in t or 'building:levels' in t or 'name' in t or 'railway' in t or 'public_transport' in t): continue
            # predios com altura/nome: so o centro e as tags
            lo = sum(g[0] for g in geom) / len(geom); la = sum(g[1] for g in geom) / len(geom)
            ways.append({'id': o.id, 'b': 1, 'c': [round(lo, 7), round(la, 7)], 'tags': dict(t)})
            continue
        way_ids.add(o.id)
        ways.append({'id': o.id, 'nodes': [n.ref for n in o.nodes], 'geom': [[round(lo, 7), round(la, 7)] for lo, la in geom], 'tags': dict(t)})
    elif o.is_relation():
        t = o.tags
        ty = t.get('type')
        if ty not in ('route', 'route_master', 'public_transport', 'bridge', 'tunnel', 'site'): continue
        mw = [m.ref for m in o.members if m.type == 'w']
        mn = [m.ref for m in o.members if m.type == 'n']
        hit_w = sum(1 for r in mw if r in way_ids)
        hit_n = sum(1 for r in mn if r in node_ids)
        if ty == 'route_master' or hit_w or hit_n:
            rels.append({'id': o.id, 'tags': dict(t), 'ways': mw, 'nodes': mn, 'roles_n': [m.role for m in o.members if m.type == 'n'], 'rels': [m.ref for m in o.members if m.type == 'r'], 'hit_w': hit_w, 'hit_n': hit_n})
json.dump({'bbox': [W, S, E, N], 'counts': n_all, 'nodes': nodes, 'ways': ways, 'rels': rels}, open(out, 'w', encoding='utf-8'))
print(out, len(nodes), 'nos', len(ways), 'vias', len(rels), 'relacoes', n_all, flush=True)
