"""
Recorta uma área de um extrato do OpenStreetMap da Geofabrik (.osm.pbf) e grava o que o gerador usa, no
mesmo formato JSON que o Overpass devolve ("out body geom"): assim o pipeline não depende do Overpass (que
anda sobrecarregado) e as regiões grandes (o Grande Porto, o Rio e a Baixada) saem de uma vez.

    python pipeline/osm_extract.py <extrato.osm.pbf> <oeste,sul,leste,norte> <saida.json> <saida-extra.json>

As regras dos elementos são as mesmas da consulta em pipeline/cidade/fetch.ts (query e queryExtras).
Precisa de `python -m pip install osmium` (pyosmium). As posições dos nós ficam num índice em disco ao lado
do extrato (o Sudeste do Brasil tem mais de 100 milhões de nós).
"""
import json
import os
import re
import sys

import osmium

pbf, bbox_arg, out_main, out_extra = sys.argv[1:5]
W, S, E, N = map(float, bbox_arg.split(','))
M = 0.004  # margem: as vias que cruzam a borda entram (como no Overpass)


def inside(lat, lon, m=0.0):
    return S - m <= lat <= N + m and W - m <= lon <= E + m


NATURAL_W = re.compile(r'^(water|wood|scrub|beach|sand|bare_rock|grassland|heath|coastline|cliff)$')
NATURAL_R = re.compile(r'^(water|wood|scrub|beach|sand|grassland)$')
LEISURE_W = re.compile(r'^(park|garden|pitch|playground|stadium|marina)$')
LEISURE_R = re.compile(r'^(park|garden|stadium)$')


# desde 06/12: os cursos d'água em linha, o mangue, os aeroportos, os teleféricos, as plataformas e as
# estações, os píeres, os guindastes e tanques, as linhas de energia, as cercas e as rotas de transporte
# (auditoria/AUDITORIA.md: o gerador não tinha estes dados)
WATERWAY_W = re.compile(r'^(riverbank|dock|river|stream|canal|drain|ditch|tidal_channel)$')
MAN_MADE_W = re.compile(r'^(bridge|pier|breakwater|quay|groyne|crane|storage_tank|silo|tower|chimney|lighthouse|gasometer|tunnel|embankment|dyke)$')
BARRIER_W = re.compile(r'^(wall|retaining_wall|city_wall|fence|guard_rail|hedge|jersey_barrier|kerb|handrail)$')


def want_way(t):
    if 'highway' in t or 'railway' in t or 'building' in t or 'building:part' in t or 'landuse' in t:
        return True
    if NATURAL_W.match(t.get('natural', '')) or WATERWAY_W.match(t.get('waterway', '')):
        return True
    if t.get('natural') in ('wetland', 'tree_row', 'mud', 'shingle', 'reef'):
        return True
    if LEISURE_W.match(t.get('leisure', '')) or t.get('leisure') in ('swimming_pool', 'track', 'golf_course', 'sports_centre'):
        return True
    if re.match(r'^(parking|marketplace|fuel|bus_station|ferry_terminal)$', t.get('amenity', '')):
        return True
    if MAN_MADE_W.match(t.get('man_made', '')) or BARRIER_W.match(t.get('barrier', '')):
        return True
    if 'aeroway' in t or 'aerialway' in t or 'public_transport' in t or t.get('route') == 'ferry':
        return True
    if t.get('power') in ('line', 'minor_line', 'substation', 'plant'):
        return True
    return False


def want_rel(t):
    return (
        'building' in t
        or 'building:part' in t
        or 'landuse' in t
        or bool(NATURAL_R.match(t.get('natural', '')))
        or t.get('waterway') == 'riverbank'
        or bool(LEISURE_R.match(t.get('leisure', '')))
    )


def want_node(t):
    return (
        t.get('natural') == 'tree'
        or bool(re.match(r'^(street_lamp|traffic_signals|stop|give_way|speed_camera|motorway_junction|elevator)$', t.get('highway', '')))
        or bool(re.match(r'^(suburb|neighbourhood|quarter|city_block|island|islet)$', t.get('place', '')))
        or bool(re.match(r'^(subway_entrance|train_station_entrance|station|halt|tram_stop|stop|level_crossing|crossing|switch|buffer_stop)$', t.get('railway', '')))
        or 'public_transport' in t
        or 'traffic_calming' in t
        or 'aerialway' in t
        or t.get('power') in ('tower', 'pole', 'portal')
        or bool(re.match(r'^(crane|tower|mast|chimney|lighthouse|storage_tank|silo|water_tower|flagpole)$', t.get('man_made', '')))
        or bool(re.match(r'^(fuel|ferry_terminal|bus_station|taxi|telephone|post_box|fountain|clock|drinking_water)$', t.get('amenity', '')))
        or t.get('emergency') == 'fire_hydrant'
        or 'advertising' in t
    )


# rotas de transporte (para as linhas, as paragens e a ordem delas): só os membros, sem geometria
ROUTES = re.compile(r'^(bus|trolleybus|train|subway|light_rail|tram|monorail|funicular|ferry|aerialway)$')


def want_route(t):
    return (t.get('type') == 'route' and bool(ROUTES.match(t.get('route', '')))) or (t.get('type') == 'route_master' and bool(ROUTES.match(t.get('route_master', ''))))


def want_extra(t):
    return (
        bool(re.match(r'^(crossing|bus_stop)$', t.get('highway', '')))
        or bool(re.match(r'^(bench|waste_basket)$', t.get('amenity', '')))
        or t.get('barrier') == 'bollard'
    )


# pontos de interesse com nome (para o mapa): os mesmos critérios de poiKind em pipeline/cidade/osm.ts
POI = {
    'amenity': {'hospital', 'university', 'college', 'theatre', 'cinema', 'marketplace', 'townhall', 'library', 'bus_station', 'ferry_terminal', 'arts_centre', 'place_of_worship', 'courthouse', 'stadium'},
    'shop': {'mall', 'department_store'},
    'tourism': {'attraction', 'museum', 'viewpoint', 'gallery', 'zoo', 'theme_park', 'aquarium'},
    'leisure': {'stadium', 'park', 'water_park', 'sports_centre', 'nature_reserve'},
    'railway': {'station', 'halt'},
    'public_transport': {'station'},
    'aeroway': {'aerodrome', 'terminal'},
    'historic': {'monument', 'castle', 'fort', 'church', 'building', 'palace', 'aqueduct'},
    'natural': {'peak'},
    'man_made': {'lighthouse'},
    'building': {'stadium', 'cathedral', 'train_station'},
}


def want_poi(t):
    if 'name' not in t:
        return False
    return any(t.get(k) in v for k, v in POI.items())


def tags(o):
    return {k: v for k, v in o.tags}


# 1.ª passagem: as relações que interessam e as vias que são membros delas
members = set()
rels = 0
for r in osmium.FileProcessor(pbf, osmium.osm.RELATION):
    t = tags(r)
    if not want_rel(t) and not want_poi(t):
        continue
    rels += 1
    for m in r.members:
        if m.type == 'w':
            members.add(m.ref)
print(f'  {rels} relações com {len(members)} vias membro', flush=True)

# 2.ª passagem, com as posições de todos os nós (índice em disco)
index = os.path.join(os.path.dirname(os.path.abspath(pbf)), 'nodes.idx')
if os.path.exists(index):
    try:
        os.remove(index)
    except OSError:
        index += '.2'
loc = osmium.index.create_map(f'sparse_file_array,{index}')
main, extra = [], []
kept_ways, kept_nodes = set(), set()
member_geom = {}
# os nós sem tags só servem para as posições (o índice vê-os antes do filtro); as vias sem tags podem ser
# contornos de multipolígonos, por isso o filtro só vale para os nós
fp = osmium.FileProcessor(pbf).with_locations(loc).with_filter(osmium.filter.EmptyTagFilter().enable_for(osmium.osm.NODE))
for o in fp:
    if o.is_node():
        if not inside(o.location.lat, o.location.lon):
            continue
        t = tags(o)
        if want_node(t) or want_poi(t):
            main.append({'type': 'node', 'id': o.id, 'lat': o.location.lat, 'lon': o.location.lon, 'tags': t})
            kept_nodes.add(o.id)
        elif want_extra(t):
            extra.append({'type': 'node', 'id': o.id, 'lat': o.location.lat, 'lon': o.location.lon, 'tags': t})
    elif o.is_way():
        try:
            geom = [{'lat': n.location.lat, 'lon': n.location.lon} for n in o.nodes]
        except osmium.InvalidLocationError:
            continue
        if not any(inside(g['lat'], g['lon'], M) for g in geom):
            continue
        if o.id in members:
            member_geom[o.id] = geom
        t = tags(o)
        if want_way(t) or want_poi(t):
            main.append({'type': 'way', 'id': o.id, 'nodes': [n.ref for n in o.nodes], 'geometry': geom, 'tags': t})
            kept_ways.add(o.id)
    elif o.is_relation():
        t = tags(o)
        if want_route(t):
            ms = [{'type': {'n': 'node', 'w': 'way', 'r': 'relation'}[m.type], 'ref': m.ref, 'role': m.role} for m in o.members]
            if t.get('type') == 'route_master' or any((m['type'] == 'way' and m['ref'] in kept_ways) or (m['type'] == 'node' and m['ref'] in kept_nodes) for m in ms):
                main.append({'type': 'relation', 'id': o.id, 'members': ms, 'tags': t})
            continue
        if not want_rel(t) and not want_poi(t):
            continue
        ms = []
        hit = False
        for m in o.members:
            mm = {'type': {'n': 'node', 'w': 'way', 'r': 'relation'}[m.type], 'ref': m.ref, 'role': m.role}
            if m.type == 'w' and m.ref in member_geom:
                mm['geometry'] = member_geom[m.ref]
                hit = True
            ms.append(mm)
        if hit:
            main.append({'type': 'relation', 'id': o.id, 'members': ms, 'tags': t})
with open(out_main, 'w', encoding='utf8') as f:
    json.dump(main, f)
with open(out_extra, 'w', encoding='utf8') as f:
    json.dump(extra, f)
print(f'  {len(main)} elementos, {len(extra)} de mobiliário', flush=True)
del fp, loc
try:
    os.remove(index)
except OSError:
    pass  # no Windows o ficheiro fica preso até o processo acabar; apaga-se na próxima vez
