"""
Estende um arquivo do Overture (prédios, geojsonseq) já baixado para uma bbox maior, baixando só as faixas que
faltam (norte, sul, leste, oeste) e juntando-as ao arquivo sem repetir prédios (pelo id do Overture). Assim um
mapa que cresce (Paquetá, a Zona Oeste, São Gonçalo) não baixa outra vez as centenas de MB que já tem.

    python pipeline/overture_estender.py <arquivo.geojsonseq> <oeste,sul,leste,norte>

A bbox já coberta vem do arquivo .state que o `overturemaps` grava ao lado; no fim ele passa a ter a bbox nova.
"""
import json
import os
import subprocess
import sys

arquivo, bbox_txt = sys.argv[1:3]
W, S, E, N = map(float, bbox_txt.split(','))
state_f = arquivo + '.state'
state = json.load(open(state_f, encoding='utf-8'))
b = state['bbox']
w0, s0, e0, n0 = b['xmin'], b['ymin'], b['xmax'], b['ymax']
if w0 <= W and s0 <= S and e0 >= E and n0 >= N:
    print('  Overture: o arquivo já cobre a bbox')
    sys.exit(0)

# as faixas que faltam: norte e sul na largura toda da bbox nova, leste e oeste só na altura antiga
faixas = []
if N > n0:
    faixas.append((min(W, w0), n0, max(E, e0), N))
if S < s0:
    faixas.append((min(W, w0), S, max(E, e0), s0))
if W < w0:
    faixas.append((W, max(S, s0), w0, min(N, n0)))
if E > e0:
    faixas.append((e0, max(S, s0), E, min(N, n0)))

ids = set()
with open(arquivo, encoding='utf-8') as f:
    for linha in f:
        if '"id"' in linha:
            try:
                ids.add(json.loads(linha).get('id') or json.loads(linha)['properties'].get('id'))
            except Exception:
                pass
print(f'  Overture: {len(ids)} prédios no arquivo; {len(faixas)} faixa(s) a baixar', flush=True)

novos = 0
for i, (fw, fs, fe, fn) in enumerate(faixas):
    tmp = f'{arquivo}.faixa{i}'
    print(f'  Overture: faixa {fw:.4f},{fs:.4f},{fe:.4f},{fn:.4f}…', flush=True)
    subprocess.run([sys.executable, '-m', 'overturemaps.cli', 'download', f'--bbox={fw},{fs},{fe},{fn}', '-f', 'geojsonseq', '-t', 'building', '-o', tmp], check=True)
    with open(tmp, encoding='utf-8') as f, open(arquivo, 'a', encoding='utf-8') as out:
        for linha in f:
            if not linha.strip():
                continue
            d = json.loads(linha)
            k = d.get('id') or d.get('properties', {}).get('id')
            if k in ids:
                continue
            ids.add(k)
            out.write(linha if linha.endswith('\n') else linha + '\n')
            novos += 1
    os.remove(tmp)
    for extra in (tmp + '.state',):
        if os.path.exists(extra):
            os.remove(extra)

state['bbox'] = {'xmin': min(W, w0), 'ymin': min(S, s0), 'xmax': max(E, e0), 'ymax': max(N, n0)}
json.dump(state, open(state_f, 'w', encoding='utf-8'), indent=2)
print(f'  Overture: {novos} prédios novos juntados; o arquivo cobre {state["bbox"]}')
