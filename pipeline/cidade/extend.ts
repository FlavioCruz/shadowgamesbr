/**
 * As pontes curtas demais do OSM: muitas pontes e viadutos acabam logo depois da via que passam por cima (o tabuleiro
 * mapeado só por cima das faixas), e a via de acesso, em terra, fica com o aterro em cima da via de baixo: o terreno
 * aplainado à altura do acesso invadia a faixa de baixo, e a autoestrada ou a rua acabava contra uma parede de 4 a 9 m
 * (os nós da VCI nas Antas, os acessos ao aeroporto; `auditoria/ferramentas/vias-bloqueadas.ts`, os degraus).
 *
 * Aqui, antes do terreno: onde uma ponte cruza uma via em terra (sem nó em comum) a menos de meia largura de cada uma
 * mais 3 m da sua ponta, e nessa ponta continua uma só via em terra do mesmo tipo, os primeiros metros dessa via
 * passam a ser ponte (a mesma camada e o mesmo nome), até a ponta ficar fora da via de baixo. A via é cortada num nó
 * novo (id negativo).
 */
import { ROAD } from '../../src/cidade/data/format.ts';
import type { Road, P2 } from './osm.ts';

const kindOf = (r: Road) => (r.cls === ROAD.rail || r.cls === ROAD.tram ? 'f' : r.cls >= ROAD.pedestrian && r.cls <= ROAD.steps ? 'p' : 'r');

function crossT(p: P2, q: P2, a: P2, b: P2): number | null {
  const d1x = q[0] - p[0],
    d1z = q[1] - p[1],
    d2x = b[0] - a[0],
    d2z = b[1] - a[1];
  const den = d1x * d2z - d1z * d2x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((a[0] - p[0]) * d2z - (a[1] - p[1]) * d2x) / den,
    u = ((a[0] - p[0]) * d1z - (a[1] - p[1]) * d1x) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}

/** Corta a via `r` a `d` metros da ponta `atStart` (true: a partir de nodes[0]); devolve [o pedaço da ponta, o resto],
 * cada um no sentido do desenho; null se o resto ficasse com menos de 3 m. */
function split(r: Road, d: number, atStart: boolean, id: number): [Road, Road] | null {
  const pts = atStart ? r.pts : [...r.pts].reverse();
  const nodes = atStart ? r.nodes : [...r.nodes].reverse();
  let acc = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    if (acc + L >= d) {
      const t = (d - acc) / (L || 1);
      const P: P2 = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
      let headPts = [...pts.slice(0, i + 1), P],
        headNodes = [...nodes.slice(0, i + 1), id];
      let tailPts = [P, ...pts.slice(i + 1)],
        tailNodes = [id, ...nodes.slice(i + 1)];
      // o resto curto demais não fica (a via inteira vira ponte)
      if (acc + L - d < 3 && i + 1 === pts.length - 1) return null;
      if (!atStart) {
        // de volta ao sentido do desenho (a mão única segue-o)
        [headPts, headNodes, tailPts, tailNodes] = [[...headPts].reverse(), [...headNodes].reverse(), [...tailPts].reverse(), [...tailNodes].reverse()];
      }
      return [
        { ...r, pts: headPts, nodes: headNodes },
        { ...r, pts: tailPts, nodes: tailNodes }
      ];
    }
    acc += L;
  }
  return null;
}

export function extendShortBridges(roads: Road[]): { extended: number; meters: number; where: P2[] } {
  const G = 40;
  const grid = new Map<string, Road[]>();
  for (const r of roads) {
    if (r.tunnel) continue;
    const seen = new Set<string>();
    for (let s = 0; s + 1 < r.pts.length; s++)
      for (let i = Math.floor(Math.min(r.pts[s][0], r.pts[s + 1][0]) / G); i <= Math.floor(Math.max(r.pts[s][0], r.pts[s + 1][0]) / G); i++)
        for (let j = Math.floor(Math.min(r.pts[s][1], r.pts[s + 1][1]) / G); j <= Math.floor(Math.max(r.pts[s][1], r.pts[s + 1][1]) / G); j++) {
          const k = `${i},${j}`;
          if (seen.has(k)) continue;
          seen.add(k);
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k)!.push(r);
        }
  }
  // as vias por nó das pontas e do meio
  const byNode = new Map<number, Road[]>();
  for (const r of roads)
    for (const id of r.nodes) {
      if (!byNode.has(id)) byNode.set(id, []);
      byNode.get(id)!.push(r);
    }
  let nextId = -1,
    extended = 0,
    meters = 0;
  const where: P2[] = [];
  const replace = new Map<Road, Road[]>();
  const taken = new Set<Road>();
  for (const br of roads) {
    if (!br.bridge || br.tunnel || br.pts.length < 2) continue;
    const mine = new Set(br.nodes);
    // o comprimento acumulado ao longo da ponte
    const acc: number[] = [0];
    for (let i = 1; i < br.pts.length; i++) acc.push(acc[i - 1] + Math.hypot(br.pts[i][0] - br.pts[i - 1][0], br.pts[i][1] - br.pts[i - 1][1]));
    const total = acc[acc.length - 1];
    // quanto falta em cada ponta (0 = a de nodes[0], 1 = a outra)
    const want = [0, 0];
    for (let s = 0; s + 1 < br.pts.length; s++) {
      const p = br.pts[s],
        q = br.pts[s + 1];
      const cand = new Set<Road>();
      for (let i = Math.floor(Math.min(p[0], q[0]) / G); i <= Math.floor(Math.max(p[0], q[0]) / G); i++)
        for (let j = Math.floor(Math.min(p[1], q[1]) / G); j <= Math.floor(Math.max(p[1], q[1]) / G); j++) for (const c of grid.get(`${i},${j}`) ?? []) cand.add(c);
      for (const low of cand) {
        if (low === br || low.bridge || low.tunnel || low.layer > 0 || low.layer >= br.layer || low.cls > ROAD.service) continue;
        if (low.nodes.some(n => mine.has(n))) continue;
        for (let os = 0; os + 1 < low.pts.length; os++) {
          const t = crossT(p, q, low.pts[os], low.pts[os + 1]);
          if (t === null) continue;
          const at = acc[s] + (acc[s + 1] - acc[s]) * t;
          for (const end of [0, 1]) {
            const e = end ? total - at : at;
            // o acesso: a meia largura dele (a de uma via comum) e a da via de baixo, mais 3 m
            const need = low.width / 2 + 4 + 3;
            if (e < need) want[end] = Math.max(want[end], need - e);
          }
        }
      }
    }
    for (const end of [0, 1]) {
      const ext = Math.min(40, want[end]);
      if (ext < 1) continue;
      const node = end ? br.nodes[br.nodes.length - 1] : br.nodes[0];
      const others = (byNode.get(node) ?? []).filter(r => r !== br);
      // só onde a ponte continua numa única via em terra do mesmo tipo (e não noutra ponte)
      if (others.length !== 1) continue;
      const a = others[0];
      if (a.bridge || a.tunnel || taken.has(a) || kindOf(a) !== kindOf(br)) continue;
      const atStart = a.nodes[0] === node;
      if (!atStart && a.nodes[a.nodes.length - 1] !== node) continue;
      const parts = split(a, ext, atStart, nextId--);
      const asBridge = (r: Road): Road => ({ ...r, bridge: true, layer: br.layer, bridgeName: br.bridgeName || br.name });
      if (parts) {
        // (o pedaço da ponta vira ponte; os dois ficam pela ordem do desenho)
        const [head, tail] = parts;
        replace.set(a, atStart ? [asBridge(head), tail] : [tail, asBridge(head)]);
      } else replace.set(a, [asBridge(a)]);
      taken.add(a);
      where.push(atStart ? a.pts[0] : a.pts[a.pts.length - 1]);
      extended++;
      meters += ext;
    }
  }
  // troca as vias cortadas pelos pedaços (no mesmo sítio da lista)
  for (let i = roads.length - 1; i >= 0; i--) {
    const rep = replace.get(roads[i]);
    if (rep) roads.splice(i, 1, ...rep);
  }
  return { extended, meters, where };
}
