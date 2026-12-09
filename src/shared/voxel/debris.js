/**
 * Pedaços soltos: o que perdeu o apoio (árvore cortada no tronco, o andar de cima de uma casa sem as
 * paredes, a ponta de uma torre) vira um corpo rígido feito dos próprios voxels. Ele cai, tomba pelo
 * centro de massa, quica um pouco, desliza com atrito e, quando para (ou depois de um tempo), volta para
 * a grade do mundo na posição em que ficou — continua destrutível, dá para queimar o tronco caído.
 *
 * Física simples por impulsos: alguns pontos da casca do corpo são testados contra a grade do mundo a
 * cada passo. Corpos não colidem entre si. Unidades: metros (o corpo guarda a grade local em voxels).
 */
import { SOLID, AIR, PLANT, isWater, VOXEL } from './materials.js';
import { DENSITY } from './destruction.js';

const G = 22;
const MAX_POINTS = 220;
const SLEEP_SPEED = 0.8;
const MAX_AGE = 7;

/* quatérnion e vetores como arrays pequenos (sem alocar no passo) */
function qmul(a, b, out) {
  const [ax, ay, az, aw] = a,
    [bx, by, bz, bw] = b;
  out[0] = aw * bx + ax * bw + ay * bz - az * by;
  out[1] = aw * by - ax * bz + ay * bw + az * bx;
  out[2] = aw * bz + ax * by - ay * bx + az * bw;
  out[3] = aw * bw - ax * bx - ay * by - az * bz;
  return out;
}
function rot(q, v, out) {
  // v' = q v q*
  const [x, y, z, w] = q;
  const vx = v[0],
    vy = v[1],
    vz = v[2];
  const tx = 2 * (y * vz - z * vy),
    ty = 2 * (z * vx - x * vz),
    tz = 2 * (x * vy - y * vx);
  out[0] = vx + w * tx + (y * tz - z * ty);
  out[1] = vy + w * ty + (z * tx - x * tz);
  out[2] = vz + w * tz + (x * ty - y * tx);
  return out;
}
function rotInv(q, v, out) {
  return rot([-q[0], -q[1], -q[2], q[3]], v, out);
}

let nextId = 1;

export function createDebris(world, hooks = {}) {
  const bodies = [];

  /** Cria o corpo a partir da lista de voxels soltos ({ voxels: [x,y,z,m,…], min, max }). */
  function spawn(loose, kick = null) {
    const { voxels, min, max } = loose;
    const dx = max[0] - min[0] + 1,
      dy = max[1] - min[1] + 1,
      dz = max[2] - min[2] + 1;
    const grid = new Uint8Array(dx * dy * dz);
    let mass = 0,
      cx = 0,
      cy = 0,
      cz = 0;
    for (let i = 0; i < voxels.length; i += 4) {
      const x = voxels[i] - min[0],
        y = voxels[i + 1] - min[1],
        z = voxels[i + 2] - min[2],
        m = voxels[i + 3];
      grid[x + dx * (z + dz * y)] = m;
      const w = DENSITY[m];
      mass += w;
      cx += (x + 0.5) * w;
      cy += (y + 0.5) * w;
      cz += (z + 0.5) * w;
    }
    cx /= mass;
    cy /= mass;
    cz /= mass;
    // inércia aproximada (caixa do tamanho do corpo), em metros
    let ixx = 0,
      iyy = 0,
      izz = 0;
    for (let i = 0; i < voxels.length; i += 4) {
      const w = DENSITY[voxels[i + 3]];
      const rx = (voxels[i] - min[0] + 0.5 - cx) * VOXEL,
        ry = (voxels[i + 1] - min[1] + 0.5 - cy) * VOXEL,
        rz = (voxels[i + 2] - min[2] + 0.5 - cz) * VOXEL;
      ixx += w * (ry * ry + rz * rz + 0.04);
      iyy += w * (rx * rx + rz * rz + 0.04);
      izz += w * (rx * rx + ry * ry + 0.04);
    }
    // pontos de contato: cantos dos voxels da casca (no máximo MAX_POINTS, sempre os extremos)
    const shell = [];
    const solidAt = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < dx && y < dy && z < dz && grid[x + dx * (z + dz * y)] !== 0;
    for (let y = 0; y < dy; y++)
      for (let z = 0; z < dz; z++)
        for (let x = 0; x < dx; x++) {
          if (!solidAt(x, y, z)) continue;
          if (solidAt(x + 1, y, z) && solidAt(x - 1, y, z) && solidAt(x, y + 1, z) && solidAt(x, y - 1, z) && solidAt(x, y, z + 1) && solidAt(x, y, z - 1)) continue;
          shell.push([x, y, z]);
        }
    const pts = [];
    const pick = shell.length > MAX_POINTS / 2 ? MAX_POINTS / 2 / shell.length : 1;
    let seed = (voxels.length * 2654435761) >>> 0;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const ext = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
    for (const [x, y, z] of shell) {
      ext[0] = Math.min(ext[0], x);
      ext[1] = Math.max(ext[1], x + 1);
      ext[2] = Math.min(ext[2], y);
      ext[3] = Math.max(ext[3], y + 1);
      ext[4] = Math.min(ext[4], z);
      ext[5] = Math.max(ext[5], z + 1);
      if (rnd() > pick) continue;
      for (const [ox, oy, oz] of [
        [0.1, 0.05, 0.1],
        [0.9, 0.95, 0.9]
      ])
        pts.push([(x + ox - cx) * VOXEL, (y + oy - cy) * VOXEL, (z + oz - cz) * VOXEL]);
    }
    // os 8 cantos da caixa do corpo (se forem sólidos ali perto)
    for (const [x, y, z] of shell)
      if ((x === ext[0] || x + 1 === ext[1]) && (y === ext[2] || y + 1 === ext[3]) && (z === ext[4] || z + 1 === ext[5])) pts.push([(x + 0.5 - cx) * VOXEL, (y + 0.05 - cy) * VOXEL, (z + 0.5 - cz) * VOXEL]);
    const body = {
      id: nextId++,
      grid,
      dims: [dx, dy, dz],
      origin: [...min],
      com: [cx, cy, cz],
      count: voxels.length / 4,
      mass,
      invMass: 1 / mass,
      invI: [1 / ixx, 1 / iyy, 1 / izz],
      pts,
      pos: [(min[0] + cx) * VOXEL, (min[1] + cy) * VOXEL, (min[2] + cz) * VOXEL],
      q: [0, 0, 0, 1],
      vel: [0, 0, 0],
      ang: [0, 0, 0],
      age: 0,
      still: 0,
      done: false
    };
    if (kick) {
      body.vel = [kick[0], kick[1], kick[2]];
      if (kick[3] || kick[4] || kick[5]) body.ang = [kick[3] || 0, kick[4] || 0, kick[5] || 0];
    } else {
      // um empurrãozinho para tombar (troncos altos e finos caem para o lado)
      const tall = dy > Math.max(dx, dz) * 2;
      if (tall) body.ang = [(rnd() - 0.5) * 0.6, 0, (rnd() - 0.5) * 0.6];
    }
    bodies.push(body);
    api.spawned++;
    hooks.onSpawn?.(body);
    return body;
  }

  const wp = [0, 0, 0],
    r = [0, 0, 0],
    tmp = [0, 0, 0],
    dq = [0, 0, 0, 0];

  /** Aplica um impulso j (vetor) no ponto relativo rr (mundo). */
  function impulse(b, rr, jx, jy, jz) {
    b.vel[0] += jx * b.invMass;
    b.vel[1] += jy * b.invMass;
    b.vel[2] += jz * b.invMass;
    // dω = I⁻¹ (r × j), com I no referencial do corpo
    const tx = rr[1] * jz - rr[2] * jy,
      ty = rr[2] * jx - rr[0] * jz,
      tz = rr[0] * jy - rr[1] * jx;
    rotInv(b.q, [tx, ty, tz], tmp);
    tmp[0] *= b.invI[0];
    tmp[1] *= b.invI[1];
    tmp[2] *= b.invI[2];
    rot(b.q, tmp, tmp);
    b.ang[0] += tmp[0];
    b.ang[1] += tmp[1];
    b.ang[2] += tmp[2];
  }
  /** Massa efetiva no ponto rr na direção n (para o impulso de contato). */
  function effMass(b, rr, n) {
    const cx = rr[1] * n[2] - rr[2] * n[1],
      cy = rr[2] * n[0] - rr[0] * n[2],
      cz = rr[0] * n[1] - rr[1] * n[0];
    rotInv(b.q, [cx, cy, cz], tmp);
    tmp[0] *= b.invI[0];
    tmp[1] *= b.invI[1];
    tmp[2] *= b.invI[2];
    rot(b.q, tmp, tmp);
    const kx = tmp[1] * rr[2] - tmp[2] * rr[1],
      ky = tmp[2] * rr[0] - tmp[0] * rr[2],
      kz = tmp[0] * rr[1] - tmp[1] * rr[0];
    return b.invMass + kx * n[0] + ky * n[1] + kz * n[2];
  }
  /** Direção para sair do voxel sólido em que o ponto entrou (a face livre mais próxima). */
  function exitNormal(px, py, pz) {
    const vx = Math.floor(px / VOXEL),
      vy = Math.floor(py / VOXEL),
      vz = Math.floor(pz / VOXEL);
    const fx = px / VOXEL - vx,
      fy = py / VOXEL - vy,
      fz = pz / VOXEL - vz;
    let best = null,
      bd = Infinity;
    const cand = [
      [0, 1, 0, 1 - fy],
      [1, 0, 0, 1 - fx],
      [-1, 0, 0, fx],
      [0, 0, 1, 1 - fz],
      [0, 0, -1, fz],
      [0, -1, 0, fy]
    ];
    for (const [nx, ny, nz, d] of cand) {
      if (SOLID[world.get(vx + nx, vy + ny, vz + nz)]) continue;
      const dd = d + (ny > 0 ? -0.15 : 0); // prefere empurrar para cima
      if (dd < bd) {
        bd = dd;
        best = [nx, ny, nz, d * VOXEL];
      }
    }
    return best || [0, 1, 0, (1 - fy) * VOXEL];
  }

  function stepBody(b, dt) {
    b.age += dt;
    b.vel[1] -= G * dt;
    // água freia
    if (isWater(world.get(Math.floor(b.pos[0] / VOXEL), Math.floor(b.pos[1] / VOXEL), Math.floor(b.pos[2] / VOXEL)))) {
      b.vel[0] *= 1 - 2.5 * dt;
      b.vel[1] *= 1 - 3 * dt;
      b.vel[2] *= 1 - 2.5 * dt;
      b.ang[0] *= 1 - 2 * dt;
      b.ang[2] *= 1 - 2 * dt;
    }
    b.pos[0] += b.vel[0] * dt;
    b.pos[1] += b.vel[1] * dt;
    b.pos[2] += b.vel[2] * dt;
    // integra a rotação
    const [wx, wy, wz] = b.ang;
    qmul([wx * dt * 0.5, wy * dt * 0.5, wz * dt * 0.5, 0], b.q, dq);
    b.q[0] += dq[0];
    b.q[1] += dq[1];
    b.q[2] += dq[2];
    b.q[3] += dq[3];
    const ql = Math.hypot(...b.q);
    for (let i = 0; i < 4; i++) b.q[i] /= ql;
    // contatos
    let push = [0, 0, 0],
      contacts = 0,
      impact = 0,
      ix = 0,
      iy = 0,
      iz = 0;
    for (const p of b.pts) {
      rot(b.q, p, r);
      wp[0] = b.pos[0] + r[0];
      wp[1] = b.pos[1] + r[1];
      wp[2] = b.pos[2] + r[2];
      const m = world.get(Math.floor(wp[0] / VOXEL), Math.floor(wp[1] / VOXEL), Math.floor(wp[2] / VOXEL));
      if (!SOLID[m]) continue;
      const [nx, ny, nz, depth] = exitNormal(wp[0], wp[1], wp[2]);
      contacts++;
      // velocidade do ponto
      const vx = b.vel[0] + (b.ang[1] * r[2] - b.ang[2] * r[1]),
        vy = b.vel[1] + (b.ang[2] * r[0] - b.ang[0] * r[2]),
        vz = b.vel[2] + (b.ang[0] * r[1] - b.ang[1] * r[0]);
      const vn = vx * nx + vy * ny + vz * nz;
      if (vn < 0) {
        if (-vn > impact) {
          // onde bateu mais forte (o ponto vai junto no aviso de impacto)
          impact = -vn;
          ix = wp[0];
          iy = wp[1];
          iz = wp[2];
        }
        const n = [nx, ny, nz];
        const j = (-(1 + 0.15) * vn) / effMass(b, r, n);
        impulse(b, r, nx * j, ny * j, nz * j);
        // atrito
        const tx = vx - vn * nx,
          ty = vy - vn * ny,
          tz = vz - vn * nz;
        const tl = Math.hypot(tx, ty, tz);
        if (tl > 1e-4) {
          const t = [tx / tl, ty / tl, tz / tl];
          const jt = Math.min(tl / effMass(b, r, t), j * 0.7);
          impulse(b, r, -t[0] * jt, -t[1] * jt, -t[2] * jt);
        }
      }
      push[0] += nx * depth;
      push[1] += ny * depth;
      push[2] += nz * depth;
    }
    if (contacts) {
      const k = 0.45 / contacts;
      b.pos[0] += push[0] * k;
      b.pos[1] += push[1] * k;
      b.pos[2] += push[2] * k;
      // amortece no chão (para assentar)
      b.ang[0] *= 1 - 1.5 * dt;
      b.ang[1] *= 1 - 3 * dt;
      b.ang[2] *= 1 - 1.5 * dt;
      if (impact > 4) hooks.onImpact?.(b, impact, [ix, iy, iz]);
    }
    const speed = Math.hypot(...b.vel) + Math.hypot(...b.ang) * 1.5;
    b.still = contacts && speed < SLEEP_SPEED ? b.still + dt : 0;
    if (b.still > 0.4 || b.age > MAX_AGE || b.pos[1] < -20) settle(b);
  }

  /** Devolve o corpo para a grade do mundo onde ele parou. */
  function settle(b) {
    b.done = true;
    if (b.pos[1] < -10) return;
    const [dx, dy, dz] = b.dims;
    const R = Math.hypot(dx, dy, dz) * 0.5 * VOXEL + VOXEL;
    const x0 = Math.floor((b.pos[0] - R) / VOXEL),
      x1 = Math.ceil((b.pos[0] + R) / VOXEL),
      y0 = Math.floor((b.pos[1] - R) / VOXEL),
      y1 = Math.ceil((b.pos[1] + R) / VOXEL),
      z0 = Math.floor((b.pos[2] - R) / VOXEL),
      z1 = Math.ceil((b.pos[2] + R) / VOXEL);
    const placed = [];
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          tmp[0] = (x + 0.5) * VOXEL - b.pos[0];
          tmp[1] = (y + 0.5) * VOXEL - b.pos[1];
          tmp[2] = (z + 0.5) * VOXEL - b.pos[2];
          rotInv(b.q, tmp, r);
          const lx = Math.floor(r[0] / VOXEL + b.com[0]),
            ly = Math.floor(r[1] / VOXEL + b.com[1]),
            lz = Math.floor(r[2] / VOXEL + b.com[2]);
          if (lx < 0 || ly < 0 || lz < 0 || lx >= dx || ly >= dy || lz >= dz) continue;
          const m = b.grid[lx + dx * (lz + dz * ly)];
          if (!m) continue;
          const cur = world.get(x, y, z);
          if (cur !== AIR && !PLANT[cur] && !isWater(cur)) continue;
          if (world.set(x, y, z, m) >= 0) placed.push(x, y, z);
        }
    hooks.onSettle?.(b, placed);
  }

  function step(dt) {
    for (const b of bodies) {
      if (b.done) continue;
      // dois subpassos: menos atravessa o chão
      stepBody(b, dt / 2);
      if (!b.done) stepBody(b, dt / 2);
    }
    for (let i = bodies.length - 1; i >= 0; i--)
      if (bodies[i].done) {
        hooks.onRemove?.(bodies[i]);
        bodies.splice(i, 1);
      }
  }

  /** Ponto do mundo (m) para o voxel do corpo: o corpo tem algo ali? (para acertar com magia) */
  function hitBody(px, py, pz) {
    for (const b of bodies) {
      tmp[0] = px - b.pos[0];
      tmp[1] = py - b.pos[1];
      tmp[2] = pz - b.pos[2];
      rotInv(b.q, tmp, r);
      const lx = Math.floor(r[0] / VOXEL + b.com[0]),
        ly = Math.floor(r[1] / VOXEL + b.com[1]),
        lz = Math.floor(r[2] / VOXEL + b.com[2]);
      const [dx, dy, dz] = b.dims;
      if (lx < 0 || ly < 0 || lz < 0 || lx >= dx || ly >= dy || lz >= dz) continue;
      if (b.grid[lx + dx * (lz + dz * ly)]) return b;
    }
    return null;
  }

  /**
   * Os voxels do corpo na grade do mundo, na posição e no giro em que ele está agora (para partir um
   * pedaço que bateu forte: desmoronar). Não mexe no corpo nem no mundo.
   */
  function toLoose(b) {
    const [dx, dy, dz] = b.dims;
    const voxels = [],
      min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity];
    const seen = new Set();
    for (let ly = 0; ly < dy; ly++)
      for (let lz = 0; lz < dz; lz++)
        for (let lx = 0; lx < dx; lx++) {
          const m = b.grid[lx + dx * (lz + dz * ly)];
          if (!m) continue;
          tmp[0] = (lx + 0.5 - b.com[0]) * VOXEL;
          tmp[1] = (ly + 0.5 - b.com[1]) * VOXEL;
          tmp[2] = (lz + 0.5 - b.com[2]) * VOXEL;
          rot(b.q, tmp, r);
          const x = Math.floor((b.pos[0] + r[0]) / VOXEL),
            y = Math.floor((b.pos[1] + r[1]) / VOXEL),
            z = Math.floor((b.pos[2] + r[2]) / VOXEL);
          const k = world.key(x, y, z);
          if (seen.has(k)) continue;
          seen.add(k);
          voxels.push(x, y, z, m);
          if (x < min[0]) min[0] = x;
          if (y < min[1]) min[1] = y;
          if (z < min[2]) min[2] = z;
          if (x > max[0]) max[0] = x;
          if (y > max[1]) max[1] = y;
          if (z > max[2]) max[2] = z;
        }
    return { voxels, min, max };
  }

  const api = { bodies, spawn, step, settle, impulse, hitBody, toLoose, spawned: 0 };
  return api;
}
