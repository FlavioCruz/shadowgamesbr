/**
 * Efeitos visuais: estilhaços de voxel (cubinhos que voam e quicam), partículas (fumaça, brasas, faíscas,
 * respingos, poeira, magia), as chamas dos voxels queimando, as luzes dos incêndios, os pedaços soltos
 * (malha feita dos voxels deles), os projéteis, os raios, as ondas, o meteoro e as espadas espectrais.
 */
import * as THREE from 'three';
import { VOXEL, PALETTE, OPAQUE } from '../materials.js';
import { uniforms } from './materials.js';

const MAX_SHARDS = 1400;
const MAX_PARTS = 5000;
const MAX_FLAMES = 3200;

export function createFx(scene, world, getCamera) {
  const tmpM = new THREE.Matrix4(),
    tmpQ = new THREE.Quaternion(),
    tmpS = new THREE.Vector3(),
    tmpP = new THREE.Vector3(),
    tmpC = new THREE.Color();

  /* ---------------- estilhaços (cubos instanciados) ---------------- */
  const shardMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX_SHARDS);
  shardMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SHARDS * 3), 3);
  shardMesh.count = 0;
  shardMesh.castShadow = true;
  shardMesh.frustumCulled = false;
  scene.add(shardMesh);
  const shards = [];
  function addShard(x, y, z, m, vx, vy, vz, size = 0.22, life = 2.5) {
    if (shards.length >= MAX_SHARDS) shards.shift();
    const r = PALETTE[m * 3] / 255,
      g = PALETTE[m * 3 + 1] / 255,
      b = PALETTE[m * 3 + 2] / 255;
    shards.push({ x, y, z, vx, vy, vz, s: size * (0.6 + Math.random() * 0.8), life, max: life, r, g, b, rx: Math.random() * 6, ry: Math.random() * 6, spin: (Math.random() - 0.5) * 10 });
  }
  /** Um voxel arrancado vira 1 a 3 estilhaços (mais fumaça/poeira). */
  function shard(x, y, z, m, cause) {
    const cx = (x + 0.5) * VOXEL,
      cy = (y + 0.5) * VOXEL,
      cz = (z + 0.5) * VOXEL;
    if (shards.length > MAX_SHARDS * 0.9 && Math.random() < 0.6) return;
    // voxel menor: mais voxels arrancados, cada um com menos chance de virar estilhaço (e menor)
    const k = VOXEL / 0.5;
    const n = cause === 'fire' || Math.random() > k * k * 1.6 ? 0 : cause === 'cut' ? 1 : 1 + (Math.random() < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const sp = cause === 'blast' ? 7 : cause === 'water' ? 3 : 2.5;
      addShard(cx + (Math.random() - 0.5) * 0.3, cy, cz + (Math.random() - 0.5) * 0.3, m, (Math.random() - 0.5) * sp, Math.random() * sp * 0.9 + 1, (Math.random() - 0.5) * sp, 0.22 * (0.4 + 0.6 * k));
    }
    if (cause === 'fire') {
      if (Math.random() < k * k * 1.5) burst('smoke', [cx, cy, cz], 1, 0x333333);
    } else if (Math.random() < 0.3 * k * k) burst('dust', [cx, cy, cz], 1, 0xb0a090);
  }

  /* ---------------- partículas (pontos com tamanho) ---------------- */
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(MAX_PARTS * 3),
    pCol = new Float32Array(MAX_PARTS * 4),
    pSize = new Float32Array(MAX_PARTS);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 4));
  pGeo.setAttribute('size', new THREE.BufferAttribute(pSize, 1));
  const pMat = new THREE.ShaderMaterial({
    uniforms: { scale: { value: 600 } },
    vertexShader: 'attribute float size;attribute vec4 color;varying vec4 vC;uniform float scale;void main(){vC=color;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*scale/max(0.5,-mv.z);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'varying vec4 vC;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);if(d>.5)discard;gl_FragColor=vec4(vC.rgb,vC.a*smoothstep(.5,.15,d));}',
    transparent: true,
    depthWrite: false
  });
  const points = new THREE.Points(pGeo, pMat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  scene.add(points);
  const addMat = pMat.clone();
  addMat.blending = THREE.AdditiveBlending;
  const glowPoints = new THREE.Points(pGeo.clone(), addMat);
  glowPoints.frustumCulled = false;
  glowPoints.renderOrder = 6;
  scene.add(glowPoints);
  const parts = [],
    glows = [];
  const KINDS = {
    smoke: { glow: false, life: [2, 3.5], size: [0.8, 1.8], rise: 1.4, grow: 1.2, alpha: 0.45, spread: 0.6, drag: 0.6 },
    dust: { glow: false, life: [0.8, 1.6], size: [0.6, 1.2], rise: 0.4, grow: 1, alpha: 0.5, spread: 2.5, drag: 2 },
    ember: { glow: true, life: [0.4, 1], size: [0.15, 0.3], rise: 2, grow: -0.2, alpha: 1, spread: 2, drag: 1 },
    fire: { glow: true, life: [0.3, 0.7], size: [0.5, 1], rise: 2.5, grow: -0.5, alpha: 0.9, spread: 0.8, drag: 1 },
    spark: { glow: true, life: [0.2, 0.5], size: [0.08, 0.16], rise: 0, grow: 0, alpha: 1, spread: 8, drag: 0.5, grav: 9 },
    magic: { glow: true, life: [0.4, 0.9], size: [0.15, 0.35], rise: 0.8, grow: -0.2, alpha: 1, spread: 3, drag: 2 },
    heal: { glow: true, life: [0.6, 1], size: [0.15, 0.25], rise: 1.5, grow: -0.1, alpha: 1, spread: 0.8, drag: 1 },
    frost: { glow: true, life: [0.5, 1.2], size: [0.12, 0.3], rise: -0.5, grow: 0, alpha: 1, spread: 4, drag: 2 },
    splash: { glow: false, life: [0.3, 0.7], size: [0.12, 0.25], rise: 0, grow: 0.2, alpha: 0.8, spread: 3, drag: 0.5, grav: 12 },
    blood: { glow: false, life: [0.3, 0.6], size: [0.08, 0.15], rise: 0, grow: 0, alpha: 1, spread: 3, drag: 0.5, grav: 12 },
    trail: { glow: true, life: [0.15, 0.35], size: [0.2, 0.4], rise: 0, grow: -1, alpha: 0.9, spread: 0.2, drag: 3 }
  };
  function burst(kind, p, n = 10, color = 0xffffff, spreadMul = 1) {
    const k = KINDS[kind] || KINDS.magic;
    tmpC.set(color);
    const list = k.glow ? glows : parts;
    for (let i = 0; i < n; i++) {
      if (list.length >= MAX_PARTS / 2) list.shift();
      const life = k.life[0] + Math.random() * (k.life[1] - k.life[0]);
      const sp = k.spread * spreadMul;
      list.push({
        x: p[0] + (Math.random() - 0.5) * 0.2 * spreadMul,
        y: p[1] + (Math.random() - 0.5) * 0.2,
        z: p[2] + (Math.random() - 0.5) * 0.2 * spreadMul,
        vx: (Math.random() - 0.5) * sp,
        vy: (Math.random() - 0.3) * sp * 0.6 + k.rise,
        vz: (Math.random() - 0.5) * sp,
        life,
        max: life,
        size: k.size[0] + Math.random() * (k.size[1] - k.size[0]),
        k,
        r: tmpC.r * (0.85 + Math.random() * 0.3),
        g: tmpC.g * (0.85 + Math.random() * 0.3),
        b: tmpC.b * (0.85 + Math.random() * 0.3)
      });
    }
  }

  /* ---------------- chamas dos voxels queimando ---------------- */
  const flameGeo = new THREE.PlaneGeometry(1, 1.4);
  flameGeo.translate(0, 0.55, 0);
  const flameMat = new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime },
    vertexShader: /* glsl */ `
      attribute float seed; varying vec2 vUv; varying float vSeed; uniform float uTime;
      void main(){
        vUv = uv; vSeed = seed;
        vec4 c = instanceMatrix * vec4(0., 0., 0., 1.);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        float s = length(instanceMatrix[0].xyz);
        vec3 p = c.xyz + right * position.x * s + vec3(0., 1., 0.) * position.y * s * (0.85 + 0.25 * sin(uTime * 9. + seed * 20.));
        p.x += sin(uTime * 5. + seed * 11. + position.y * 3.) * 0.06 * position.y * s;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying float vSeed; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 uv = vUv;
        float t = uTime * 2.6 + vSeed * 9.;
        float shape = 1. - abs(uv.x - .5) * 2.;
        float flick = n(vec2(uv.x * 4. + vSeed * 7., uv.y * 3. - t)) * 0.7 + n(vec2(uv.x * 9., uv.y * 6. - t * 1.6)) * 0.3;
        float f = shape * (1. - uv.y) * 1.6 + flick * 0.6 - uv.y * 0.75;
        if (f < 0.45) discard;
        vec3 col = mix(vec3(.9, .22, .02), vec3(1., .78, .3), smoothstep(.6, 1.1, f));
        gl_FragColor = vec4(col * 0.85, smoothstep(.45, .7, f) * 0.85);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  const flames = new THREE.InstancedMesh(flameGeo, flameMat, MAX_FLAMES);
  const seeds = new Float32Array(MAX_FLAMES);
  for (let i = 0; i < MAX_FLAMES; i++) seeds[i] = Math.random();
  flames.geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 1));
  flames.frustumCulled = false;
  flames.count = 0;
  flames.renderOrder = 7;
  scene.add(flames);

  /* luzes dos incêndios (fixas em número: trocar a quantidade recompila os shaders) */
  const fireLights = [];
  for (let i = 0; i < 4; i++) {
    const l = new THREE.PointLight(0xff7a2a, 0, 20, 2);
    scene.add(l);
    fireLights.push(l);
  }
  const flash = new THREE.PointLight(0xffaa55, 0, 22, 2);
  scene.add(flash);
  let flashT = 0;

  /* ---------------- pedaços soltos ---------------- */
  const bodyMeshes = new Map();
  const bodyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  function bodyGeometry(b) {
    const [dx, dy, dz] = b.dims;
    const pos = [],
      col = [],
      nor = [];
    const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= dx || y >= dy || z >= dz ? 0 : b.grid[x + dx * (z + dz * y)]);
    const F = [
      [1, 0, 0, [1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1]],
      [-1, 0, 0, [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 0, 0]],
      [0, 1, 0, [0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 1, 0]],
      [0, -1, 0, [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1]],
      [0, 0, 1, [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 0, 1]],
      [0, 0, -1, [0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0]]
    ];
    for (let y = 0; y < dy; y++)
      for (let z = 0; z < dz; z++)
        for (let x = 0; x < dx; x++) {
          const m = at(x, y, z);
          if (!m) continue;
          const shade = 0.9 + (((x * 7 + y * 13 + z * 5) % 5) / 5) * 0.2;
          for (const [nx, ny, nz, v] of F) {
            if (OPAQUE[at(x + nx, y + ny, z + nz)]) continue;
            const q = [];
            for (let i = 0; i < 4; i++) q.push([(x + v[i * 3] - b.com[0]) * VOXEL, (y + v[i * 3 + 1] - b.com[1]) * VOXEL, (z + v[i * 3 + 2] - b.com[2]) * VOXEL]);
            for (const i of [0, 1, 2, 0, 2, 3]) {
              pos.push(...q[i]);
              nor.push(nx, ny, nz);
              const k = (ny > 0 ? 1 : ny < 0 ? 0.6 : 0.82) * shade;
              col.push((PALETTE[m * 3] / 255) * k, (PALETTE[m * 3 + 1] / 255) * k, (PALETTE[m * 3 + 2] / 255) * k);
            }
          }
        }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeBoundingSphere();
    return g;
  }
  function bodySpawn(b) {
    const mesh = new THREE.Mesh(bodyGeometry(b), bodyMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    bodyMeshes.set(b.id, mesh);
    syncBody(b);
  }
  function syncBody(b) {
    const mesh = bodyMeshes.get(b.id);
    if (!mesh) return;
    mesh.position.set(b.pos[0], b.pos[1], b.pos[2]);
    mesh.quaternion.set(b.q[0], b.q[1], b.q[2], b.q[3]);
  }
  function bodyRemove(b) {
    const mesh = bodyMeshes.get(b.id);
    if (!mesh) return;
    scene.remove(mesh);
    mesh.geometry.dispose();
    bodyMeshes.delete(b.id);
  }

  /* ---------------- projéteis e efeitos ---------------- */
  const orbGeo = new THREE.SphereGeometry(1, 10, 8);
  const projMeshes = new Map();
  const glowMat = color => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  const bladeGeo = new THREE.PlaneGeometry(1, 1);
  const arrowGeo = new THREE.BoxGeometry(0.04, 0.04, 0.7);
  function projMesh(p) {
    let m = projMeshes.get(p.id);
    if (m) return m;
    if (p.type === 'blade') {
      m = new THREE.Mesh(bladeGeo, new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    } else if (p.type === 'arrow') {
      m = new THREE.Mesh(arrowGeo, new THREE.MeshLambertMaterial({ color: p.bolt ? 0x5a5a60 : 0x8a6a40 }));
    } else if (p.type === 'water' || p.type === 'flame') return null;
    else if (p.type === 'ball') {
      // bala de canhão (Bordada): esfera escura; a incendiária brilha
      m = new THREE.Mesh(orbGeo, p.spell?.fire ? glowMat(0xff7a2a) : new THREE.MeshLambertMaterial({ color: p.color ?? 0x2a2a2a }));
      m.scale.setScalar(p.size ?? 0.16);
    }
    else if (p.type === 'boulder') {
      m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5), new THREE.MeshLambertMaterial({ color: 0x8a8070 }));
      m.castShadow = true;
    }
    else {
      m = new THREE.Mesh(orbGeo, glowMat(p.color));
      const s = p.size ?? (p.spell?.id === 'bola' ? 0.35 : 0.16);
      m.scale.setScalar(s);
    }
    scene.add(m);
    projMeshes.set(p.id, m);
    return m;
  }
  function projectileGone(p) {
    const m = projMeshes.get(p.id);
    if (!m) return;
    scene.remove(m);
    m.material.dispose();
    projMeshes.delete(p.id);
  }

  /* arcos de raio (linhas que somem) */
  const arcs = [];
  function arc(pts, color) {
    const verts = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i],
        b = pts[i + 1];
      const n = 10;
      let prev = a;
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        const j = k === n ? 0 : 0.35;
        const p = [a[0] + (b[0] - a[0]) * t + (Math.random() - 0.5) * j, a[1] + (b[1] - a[1]) * t + (Math.random() - 0.5) * j, a[2] + (b[2] - a[2]) * t + (Math.random() - 0.5) * j];
        verts.push(...prev, ...p);
        prev = p;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    const line = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending }));
    scene.add(line);
    arcs.push({ line, t: 0.18 });
    const end = pts[pts.length - 1];
    burst('spark', end, 14, color);
    lightFlash(end, color, 3);
  }

  /* anéis (área) e cones (empurrão) */
  const rings = [];
  function ring(p, radius, color) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(p[0], p[1] + 0.15, p[2]);
    scene.add(m);
    rings.push({ m, t: 0, life: 0.6, radius });
  }
  function cone(o, d, range, color) {
    for (let i = 0; i < 30; i++) {
      const t = Math.random() * range;
      const s = t * 0.5;
      burst('magic', [o[0] + d[0] * t + (Math.random() - 0.5) * s, o[1] + d[1] * t + (Math.random() - 0.5) * s, o[2] + d[2] * t + (Math.random() - 0.5) * s], 1, color);
    }
  }
  function explode(p, r, color, big = false) {
    burst('fire', p, big ? 80 : 30, 0xff8a30, r * 0.8);
    burst('smoke', p, big ? 40 : 14, 0x444444, r * 0.6);
    burst('ember', p, big ? 60 : 20, 0xffaa40, r);
    ring(p, r * 1.4, color);
    lightFlash(p, 0xffaa55, big ? 10 : 5);
  }
  function lightFlash(p, color, power) {
    flash.position.set(p[0], p[1] + 0.8, p[2]);
    flash.color.set(color);
    flash.intensity = power * 0.3;
    flashT = 0.15;
  }

  /* marca do meteoro no chão */
  const marks = [];
  function mark(p, r, color, life) {
    const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.92, r, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(p[0], p[1] + 0.2, p[2]);
    scene.add(m);
    marks.push({ m, t: life });
  }
  const meteorMeshes = new Map();
  const swordGeo = new THREE.BoxGeometry(0.06, 0.06, 0.9);
  const ringGeo = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2);

  /* ---------------- quadro ---------------- */
  let flameScan = 0;
  function update(dt, sim) {
    // estilhaços
    let n = 0;
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i];
      s.life -= dt;
      if (s.life <= 0) {
        shards.splice(i, 1);
        continue;
      }
      s.vy -= 18 * dt;
      const nx = s.x + s.vx * dt,
        ny = s.y + s.vy * dt,
        nz = s.z + s.vz * dt;
      if (world.solid(Math.floor(nx / VOXEL), Math.floor(ny / VOXEL), Math.floor(nz / VOXEL))) {
        if (world.solid(Math.floor(s.x / VOXEL), Math.floor(ny / VOXEL), Math.floor(s.z / VOXEL))) {
          s.vy = -s.vy * 0.3;
          s.vx *= 0.6;
          s.vz *= 0.6;
          s.spin *= 0.5;
        } else {
          s.vx *= -0.4;
          s.vz *= -0.4;
        }
      } else {
        s.x = nx;
        s.y = ny;
        s.z = nz;
      }
      s.rx += s.spin * dt;
      const k = Math.min(1, s.life / 0.4);
      tmpP.set(s.x, s.y, s.z);
      tmpQ.setFromAxisAngle(tmpS.set(0.6, 0.8, 0).normalize(), s.rx);
      tmpS.setScalar(s.s * k);
      tmpM.compose(tmpP, tmpQ, tmpS);
      shardMesh.setMatrixAt(n, tmpM);
      shardMesh.instanceColor.setXYZ(n, s.r, s.g, s.b);
      n++;
    }
    shardMesh.count = n;
    shardMesh.instanceMatrix.needsUpdate = true;
    shardMesh.instanceColor.needsUpdate = true;
    // partículas
    writeParts(parts, points, dt);
    writeParts(glows, glowPoints, dt);
    const cam = getCamera();
    pMat.uniforms.scale.value = addMat.uniforms.scale.value = innerHeight / (2 * Math.tan((cam.fov * Math.PI) / 360));
    // chamas: refaz a lista de vez em quando (são muitas)
    flameScan -= dt;
    if (flameScan <= 0 && sim) {
      flameScan = 0.1;
      let i = 0;
      const xyz = [0, 0, 0];
      const cx = cam.position.x,
        cz = cam.position.z;
      for (const key of sim.ws.fire.burning.keys()) {
        if (i >= MAX_FLAMES) break;
        world.unkey(key, xyz);
        const x = (xyz[0] + 0.5) * VOXEL,
          y = xyz[1] * VOXEL + VOXEL * 0.6,
          z = (xyz[2] + 0.5) * VOXEL;
        if (Math.abs(x - cx) > 160 || Math.abs(z - cz) > 160) continue;
        // voxel de 0,25 m: chamas menores e menos fumaça por voxel (a mesma por metro quadrado)
        const fk = VOXEL / 0.5;
        tmpM.makeScale(0.95 * (0.35 + 0.65 * fk), 0.95 * (0.5 + 0.5 * fk), 0.95 * (0.35 + 0.65 * fk));
        tmpM.setPosition(x, y, z);
        flames.setMatrixAt(i++, tmpM);
        if (Math.random() < 0.04 * fk * fk) burst('smoke', [x, y + 0.8, z], 1, 0x2a2a2a);
        if (Math.random() < 0.03 * fk) burst('ember', [x, y + 0.5, z], 1, 0xffaa40);
      }
      flames.count = i;
      flames.instanceMatrix.needsUpdate = true;
      // luzes nos maiores focos perto da câmera
      const cl = sim.ws.fire.clusters(16).filter(c => Math.hypot(c.x * VOXEL - cx, c.z * VOXEL - cz) < 90);
      fireLights.forEach((l, k) => {
        const c = cl[k];
        if (!c) {
          l.intensity = 0;
          return;
        }
        l.position.set(c.x * VOXEL, c.y * VOXEL + 1.5, c.z * VOXEL);
        l.intensity = Math.min(1, 0.3 + c.n * 0.008) * (0.85 + Math.random() * 0.3);
        l.distance = 10 + Math.min(18, c.n * 0.15);
      });
    }
    if (flashT > 0) {
      flashT -= dt;
      if (flashT <= 0) flash.intensity = 0;
      else flash.intensity *= 0.85;
    }
    // pedaços soltos
    if (sim) for (const b of sim.ws.debris.bodies) syncBody(b);
    // projéteis
    if (sim)
      for (const p of sim.projectiles) {
        if (p.type === 'water') {
          if (Math.random() < 0.7) burst('splash', p.pos, 1, 0x8ac8ff);
          continue;
        }
        if (p.type === 'flame') {
          burst('fire', p.pos, 1, 0xff7a20, 0.6);
          continue;
        }
        const m = projMesh(p);
        if (!m) continue;
        m.position.set(p.pos[0], p.pos[1], p.pos[2]);
        if (p.type === 'blade') {
          const hl = Math.hypot(...p.half);
          const vx = p.vel[0],
            vy = p.vel[1],
            vz = p.vel[2];
          const vl = Math.hypot(vx, vy, vz) || 1;
          // o plano da lâmina: largura ao longo de `half`, profundidade ao longo da velocidade
          const ax = new THREE.Vector3(p.half[0] / hl, p.half[1] / hl, p.half[2] / hl);
          const az = new THREE.Vector3(vx / vl, vy / vl, vz / vl);
          const ay = new THREE.Vector3().crossVectors(ax, az).normalize();
          tmpM.makeBasis(ax, az, ay);
          m.quaternion.setFromRotationMatrix(tmpM);
          m.scale.set(hl * 2, 0.9, 1);
          if (Math.random() < 0.5) burst('trail', p.pos, 1, p.color);
        } else if (p.type === 'arrow') {
          m.lookAt(p.pos[0] + p.vel[0], p.pos[1] + p.vel[1], p.pos[2] + p.vel[2]);
        } else if (p.type === 'ball') {
          if (p.spell?.fire) burst('ember', p.pos, 1, 0xffaa40);
          else if (Math.random() < 0.25) burst('smoke', p.pos, 1, 0x8a8a8a, 0.2);
        } else if (p.type === 'boulder') {
          m.rotation.x += dt * 4;
          m.rotation.z += dt * 3;
          if (Math.random() < 0.3) burst('dust', p.pos, 1, 0x9a8a70);
        } else {
          burst('trail', p.pos, 1, p.color);
          if (p.spell?.fire) burst('ember', p.pos, 1, 0xffaa40);
        }
      }
    // arcos, anéis, marcas
    for (let i = arcs.length - 1; i >= 0; i--) {
      arcs[i].t -= dt;
      arcs[i].line.material.opacity = arcs[i].t / 0.18;
      if (arcs[i].t <= 0) {
        scene.remove(arcs[i].line);
        arcs[i].line.geometry.dispose();
        arcs[i].line.material.dispose();
        arcs.splice(i, 1);
      }
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.t += dt;
      const k = r.t / r.life;
      r.m.scale.setScalar(0.3 + k * r.radius);
      r.m.material.opacity = 0.8 * (1 - k);
      if (k >= 1) {
        scene.remove(r.m);
        r.m.geometry.dispose();
        r.m.material.dispose();
        rings.splice(i, 1);
      }
    }
    for (let i = marks.length - 1; i >= 0; i--) {
      marks[i].t -= dt;
      marks[i].m.material.opacity = 0.4 + 0.4 * Math.abs(Math.sin(marks[i].t * 10));
      if (marks[i].t <= 0) {
        scene.remove(marks[i].m);
        marks[i].m.geometry.dispose();
        marks[i].m.material.dispose();
        marks.splice(i, 1);
      }
    }
    // meteoros e espadas
    if (sim) {
      const live = new Set();
      for (const e of sim.effects) {
        if (e.type === 'meteor' && e.pos) {
          live.add(e);
          let m = meteorMeshes.get(e);
          if (!m) {
            m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4), new THREE.MeshLambertMaterial({ color: 0x5a3020, emissive: 0xff4a10 }));
            scene.add(m);
            meteorMeshes.set(e, m);
          }
          m.position.set(...e.pos);
          m.scale.setScalar(e.bolt ? 0.01 : (e.scale ?? 1) * (e.spell?.big ?? 1));
          m.rotation.x += dt * 3;
          if (!e.bolt) {
            burst('fire', e.pos, 4 * (e.scale ?? 1), 0xff6a20, 2 * (e.spell?.big ?? 1));
            burst('smoke', e.pos, 2, 0x3a3a3a, 1.5 * (e.spell?.big ?? 1));
          }
        } else if (e.type === 'rune' || e.type === 'zone' || e.type === 'portal') {
          // círculos no chão: runa, santuário e as duas bocas do portal
          live.add(e);
          const spots = e.type === 'portal' ? [e.a, e.b].filter(Boolean) : [e.center];
          const radius = e.type === 'zone' ? e.spell.radius : e.type === 'portal' ? 1.1 : 1.3;
          let ms = meteorMeshes.get(e);
          if (!ms || ms.length !== spots.length) {
            for (const x of ms || []) scene.remove(x);
            ms = spots.map(() => {
              const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: e.spell.color, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
              scene.add(m);
              return m;
            });
            meteorMeshes.set(e, ms);
          }
          spots.forEach((p, i) => {
            const m = ms[i];
            m.position.set(p[0], p[1] + 0.08, p[2]);
            m.scale.setScalar(radius * (1 + Math.sin(performance.now() / 300 + i) * 0.04));
            m.rotation.y += dt * (e.type === 'portal' ? 2.5 : 0.6);
            m.material.opacity = e.type === 'rune' && e.arm > 0 ? 0.3 : 0.75;
          });
        } else if (e.type === 'swords') {
          live.add(e);
          let ms = meteorMeshes.get(e);
          if (!ms) {
            ms = e.blades.map(() => {
              const m = new THREE.Mesh(swordGeo, glowMat(0xc8b0ff));
              scene.add(m);
              return m;
            });
            meteorMeshes.set(e, ms);
          }
          e.blades.forEach((b, i) => {
            ms[i].position.set(b.x, b.y, b.z);
            ms[i].rotation.y += dt * 8;
          });
        }
      }
      for (const [e, m] of meteorMeshes)
        if (!live.has(e)) {
          for (const x of [].concat(m)) {
            scene.remove(x);
            if (x.geometry !== swordGeo && x.geometry !== ringGeo) x.geometry.dispose();
          }
          meteorMeshes.delete(e);
        }
    }
  }
  function writeParts(list, pts, dt) {
    const geo = pts.geometry;
    const P = geo.attributes.position.array,
      C = geo.attributes.color.array,
      S = geo.attributes.size.array;
    let n = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      const k = p.k;
      p.vx *= 1 - k.drag * dt;
      p.vz *= 1 - k.drag * dt;
      p.vy = p.vy * (1 - k.drag * dt) + (k.rise * 0.6 - (k.grav || 0)) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.size = Math.max(0.02, p.size + k.grow * dt);
      const t = p.life / p.max;
      P[n * 3] = p.x;
      P[n * 3 + 1] = p.y;
      P[n * 3 + 2] = p.z;
      C[n * 4] = p.r;
      C[n * 4 + 1] = p.g;
      C[n * 4 + 2] = p.b;
      C[n * 4 + 3] = k.alpha * Math.min(1, t * 2.5);
      S[n] = p.size;
      n++;
    }
    geo.setDrawRange(0, n);
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.attributes.size.needsUpdate = true;
  }
  /* respingos da onda */
  function waveSpray(e, w, h) {
    const side = [-e.dir[2], 0, e.dir[0]];
    for (let i = 0; i < Math.ceil(w * 2); i++) {
      const k = (Math.random() - 0.5) * w;
      const p = [e.pos[0] + side[0] * k + e.dir[0] * 1.2, e.pos[1] + Math.random() * h, e.pos[2] + side[2] * k + e.dir[2] * 1.2];
      burst('splash', p, 1, 0x7ab8e8);
      if (Math.random() < 0.5) burst('smoke', p, 1, 0xd8ecff);
    }
  }
  /** Reconstruir: cada bloco que volta solta um brilho. */
  function rebuild(list, color) {
    for (let i = 0; i < list.length; i += 2) {
      const [x, y, z] = list[i];
      burst('heal', [(x + 0.5) * VOXEL, (y + 0.5) * VOXEL, (z + 0.5) * VOXEL], 1, color);
    }
  }
  function cutSparks(removed, color) {
    for (let i = 0; i < removed.length; i += 3) {
      const [x, y, z] = removed[i];
      burst('magic', [(x + 0.5) * VOXEL, (y + 0.5) * VOXEL, (z + 0.5) * VOXEL], 1, color);
    }
  }

  function clear() {
    shards.length = 0;
    parts.length = 0;
    glows.length = 0;
    for (const [id] of bodyMeshes) bodyRemove({ id });
    for (const [id, m] of projMeshes) {
      scene.remove(m);
      projMeshes.delete(id);
    }
    flames.count = 0;
    for (const l of fireLights) l.intensity = 0;
  }
  function dispose() {
    clear();
    for (const o of [shardMesh, points, glowPoints, flames, flash, ...fireLights]) scene.remove(o);
  }

  return { shard, burst, arc, ring, cone, explode, mark, waveSpray, cutSparks, rebuild, bodySpawn, bodyRemove, projectileGone, update, clear, dispose, lightFlash };
}
