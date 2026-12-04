/**
 * A obra que você toca: o quarteirão (world/block.js), as ferramentas (marreta, britadeira, bola de
 * demolição, garra, dinamite, implosão e raio orbital), o desabamento (motor comum: o peso, a dobradiça,
 * o amasso em entulho) e a conta de cada prédio: quanto já saiu (o dinheiro pinga) e quando ele vai
 * abaixo (sobrou menos de HANDS.fallen de pé: o resto desmorona sozinho).
 *
 * Eventos (site.events): hit, boom, swing (bola), beam (raio), chunk { id, share }, down { id, x, y, z },
 * clear, impact, crush, crumble, rubble. Sem desenho: os testes rodam isto no Node.
 */
import { createWorldSim } from '../../../shared/voxel/worldsim.js';
import { createCollapse } from '../../../shared/voxel/collapse.js';
import { VOXEL, SOLID, AIR } from '../../../shared/voxel/materials.js';
import { generateBlock, GROUND, BUILDING, REACH, rubbleOf, isRubble, standing } from '../world/block.js';
import { TOOLS, HANDS } from '../config/economy.js';

const V = 1 / VOXEL;
const Y0 = GROUND + 1;
export const toolById = id => TOOLS.find(t => t.id === id) || TOOLS[0];

export function createSite({ theme, seed, rng = Math.random, hooks = {} }) {
  const { world, buildings, info } = generateBlock(theme, seed);
  const events = [];
  const emit = e => events.push(e);
  let col = null;
  const ws = createWorldSim(world, rng, {
    shard: (x, y, z, m, cause) => hooks.shard?.(x, y, z, m, cause),
    bodySpawn: b => hooks.bodySpawn?.(b),
    bodyRemove: b => hooks.bodyRemove?.(b),
    bodySettle: (b, placed) => col.onSettle(b, placed),
    bodyImpact: (b, speed) => {
      emit({ t: 'impact', x: b.pos[0], y: b.pos[1], z: b.pos[2], speed, size: b.mass });
      col.onImpact(b, speed, 3.5);
    }
  });
  col = createCollapse({ world, ws, reach: REACH, isPart: m => BUILDING[m] === 1, rubbleOf, isGrain: isRubble, ground: GROUND, rng, emit, hooks, limit: 120000 });

  const site = {
    world,
    ws,
    info,
    buildings,
    events,
    charges: [], // dinamites acesas { id, x, y, z, t }
    swings: [], // bolas a caminho { x, y, z, t, from }
    time: 0,
    cleared: false,
    nextId: 1,
    busy: () => ws.debris.bodies.length > 0 || col.busy()
  };

  /* ---------------- golpes ---------------- */
  /** Ponto do golpe em metros, um pouco para dentro da face atingida. */
  const inside = (hit, k = 0.3) => [(hit.x + 0.5 - hit.nx * k) * VOXEL, (hit.y + 0.5 - hit.ny * k) * VOXEL, (hit.z + 0.5 - hit.nz * k) * VOXEL];
  function blastAt(p, radius, power, cause = 'hit', kick = null) {
    const out = ws.blast(p[0], p[1], p[2], radius, power, { cause, kick });
    col.seedList(out);
    return out;
  }

  /**
   * Usa a ferramenta no voxel mirado (hit do raycast). `held` = segurando (britadeira, garra, raio).
   * Devolve se fez alguma coisa.
   */
  site.use = (toolId, hit, held = false) => {
    const tool = toolById(toolId);
    if (!hit) return false;
    if (held && !tool.rate) return false;
    const p = inside(hit);
    switch (tool.id) {
      case 'marreta':
      case 'britadeira':
      case 'garra': {
        const n = blastAt(p, tool.radius, tool.power).length;
        emit({ t: 'hit', tool: tool.id, x: p[0], y: p[1], z: p[2], n, m: hit.mat });
        return true;
      }
      case 'bola': {
        // a bola vem de um guindaste do lado da rua e bate em 0,55 s
        if (site.swings.length >= 2) return false;
        const from = [p[0] + (p[0] < 32 ? -18 : 18), p[1] + 14, p[2]];
        site.swings.push({ x: p[0], y: p[1], z: p[2], t: 0.55, from, dir: [Math.sign(p[0] - from[0]), 0, 0] });
        emit({ t: 'swing', x: p[0], y: p[1], z: p[2], from });
        return true;
      }
      case 'dinamite': {
        if (site.charges.length >= 6) return false;
        const c = { id: site.nextId++, x: p[0], y: p[1], z: p[2], nx: hit.nx, ny: hit.ny, nz: hit.nz, t: 1.5 };
        site.charges.push(c);
        emit({ t: 'charge', id: c.id });
        return true;
      }
      case 'implosao':
        return implode(hit, tool);
      case 'raio': {
        beam(p[0], p[2], tool);
        return true;
      }
    }
    return false;
  };

  /** Implosão: cargas no térreo do prédio mirado — o térreo some e o resto desce inteiro. */
  function implode(hit, tool) {
    const b = buildingAt(hit.x, hit.z);
    if (!b || b.down) return false;
    const xyz = [0, 0, 0];
    const removed = [];
    for (let i = 0; i < b.keys.length; i++) {
      world.unkey(b.keys[i], xyz);
      const [x, y, z] = xyz;
      if (y >= Y0 + 3 || world.get(x, y, z) !== b.mats[i]) continue;
      if (ws.destruction.remove(x, y, z, 'blast')) removed.push([x, y, z]);
    }
    col.seedList(removed);
    // um pouco acima também: a carga corta os pilares
    const cx = ((b.x0 + b.x1 + 1) / 2) * VOXEL,
      cz = ((b.z0 + b.z1 + 1) / 2) * VOXEL;
    for (let k = 0; k < 4; k++) {
      const px = cx + ((k & 1 ? 1 : -1) * (b.x1 - b.x0)) * VOXEL * 0.3,
        pz = cz + ((k & 2 ? 1 : -1) * (b.z1 - b.z0)) * VOXEL * 0.3;
      emit({ t: 'boom', x: px, y: (Y0 + 1) * VOXEL, z: pz, big: true });
    }
    ws.settleNow();
    emit({ t: 'implode', id: b.id });
    void tool;
    return true;
  }

  /** Raio orbital: um feixe do céu até o chão, na coluna (x, z) em metros. */
  function beam(x, z, tool) {
    const top = Math.min(world.sy - 1, info.height) * VOXEL;
    const removed = [];
    for (let y = top; y > (GROUND + 0.6) * VOXEL; y -= tool.radius * 0.8) for (const r of ws.blast(x, y, z, tool.radius, tool.power, { cause: 'beam' })) removed.push(r);
    col.seedList(removed);
    emit({ t: 'beam', x, z, top, n: removed.length });
  }

  /** O prédio dono da coluna (x, z) em voxels (pela caixa). */
  function buildingAt(x, z) {
    for (const b of buildings) if (x >= b.x0 - 1 && x <= b.x1 + 1 && z >= b.z0 - 1 && z <= b.z1 + 1) return b;
    return null;
  }
  site.buildingAt = buildingAt;

  /* ---------------- a conta ---------------- */
  let countT = 0;
  function recount() {
    let all = true;
    for (const b of buildings) {
      if (b.down) continue;
      const left = standing(world, b);
      if (left < b.left) {
        emit({ t: 'chunk', id: b.id, share: (b.left - left) / b.total });
        b.left = left;
      }
      if (b.left <= b.total * HANDS.fallen) crumble(b);
      else all = false;
    }
    if (all && !site.cleared) {
      site.cleared = true;
      emit({ t: 'clear' });
    }
  }
  /** O prédio foi abaixo: o que sobrou dele desmorona em entulho (escorre como areia). */
  function crumble(b) {
    b.down = true;
    const xyz = [0, 0, 0];
    let n = 0,
      sx = 0,
      sy = 0,
      sz = 0;
    for (let i = 0; i < b.keys.length; i++) {
      world.unkey(b.keys[i], xyz);
      const [x, y, z] = xyz;
      if (world.get(x, y, z) !== b.mats[i]) continue;
      world.set(x, y, z, rubbleOf(b.mats[i]));
      col.grains.add(b.keys[i]);
      n++;
      sx += x;
      sy += y;
      sz += z;
    }
    // o resto do prédio (o que não era dele mas estava em cima) também desce com o entulho
    if (b.left > 0) emit({ t: 'chunk', id: b.id, share: b.left / b.total });
    b.left = 0;
    const cx = n ? sx / n : (b.x0 + b.x1) / 2,
      cy = n ? sy / n : Y0,
      cz = n ? sz / n : (b.z0 + b.z1) / 2;
    emit({ t: 'down', id: b.id, kind: b.kind, x: (cx + 0.5) * VOXEL, y: (cy + 0.5) * VOXEL, z: (cz + 0.5) * VOXEL, n });
    if (n) emit({ t: 'crumble', id: b.id, x: (cx + 0.5) * VOXEL, y: (cy + 0.5) * VOXEL, z: (cz + 0.5) * VOXEL, n });
  }

  /* ---------------- o passo ---------------- */
  site.step = dt => {
    site.time += dt;
    ws.step(dt);
    col.step(dt);
    // dinamites
    for (const c of site.charges) {
      c.t -= dt;
      if (c.t <= 0) {
        const tool = toolById('dinamite');
        blastAt([c.x, c.y, c.z], tool.radius, tool.power, 'blast');
        emit({ t: 'boom', x: c.x, y: c.y, z: c.z, id: c.id });
      }
    }
    site.charges = site.charges.filter(c => c.t > 0);
    // bolas
    for (const s of site.swings) {
      s.t -= dt;
      if (s.t <= 0) {
        const tool = toolById('bola');
        const n = blastAt([s.x, s.y, s.z], tool.radius, tool.power, 'hit', [s.dir[0] * 3, 0.5, s.dir[2] * 3, 0, 0, 0]).length;
        emit({ t: 'hit', tool: 'bola', x: s.x, y: s.y, z: s.z, n, big: true });
      }
    }
    site.swings = site.swings.filter(s => s.t > 0);
    countT -= dt;
    if (countT <= 0) {
      countT = 0.25;
      recount();
    }
  };
  /** Quanto do quarteirão já foi (0 a 1, pelos prédios). */
  site.progress = () => {
    let t = 0,
      l = 0;
    for (const b of buildings) {
      t += b.total;
      l += b.down ? 0 : b.left;
    }
    return t ? 1 - l / t : 1;
  };
  site.remaining = () => buildings.filter(b => !b.down).length;
  site.solidAt = (x, y, z) => SOLID[world.get(x, y, z)] === 1 && world.get(x, y, z) !== AIR;
  void V;
  return site;
}
