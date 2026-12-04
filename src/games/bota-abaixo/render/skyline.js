/**
 * A cidade em volta da obra: blocos simples (instanciados) que representam os prédios da etapa que as
 * equipes ainda não derrubaram. Quanto mais a etapa avança, menos blocos ficam de pé — cada um que cai
 * afunda no chão levantando poeira. O estilo segue o tema da etapa (casas, prédios, torres, gelo).
 */
import * as THREE from 'three';
import { makeRng } from '../../../shared/voxel/noise.js';

const STYLE = {
  rua: { h: [4, 7], w: [6, 10], colors: [0xe6c66a, 0x7fa8d4, 0x96c8a2, 0xe2a2a8, 0xeeeae2] },
  bairro: { h: [5, 14], w: [7, 12], colors: [0xe6c66a, 0x7fa8d4, 0xeeeae2, 0xb8b0a4, 0x9d5039] },
  cidade: { h: [10, 32], w: [9, 16], colors: [0xa8a49c, 0x9d5039, 0xb8b0a4, 0xd6d0c4] },
  metropole: { h: [18, 60], w: [10, 18], colors: [0xa8a49c, 0x8a96a2, 0xc4beb2, 0x4a7596] },
  arranhaceu: { h: [40, 120], w: [12, 20], colors: [0x4a7596, 0x5d8aa8, 0x8a96a2, 0x3a5a78] },
  velho: { h: [7, 18], w: [7, 12], colors: [0x8a4a36, 0x9b968b, 0x8c6c4a, 0xd9ccaa] },
  polo: { h: [2, 5], w: [8, 18], colors: [0xe8eef4, 0xd8e4ee] }
};

export function createSkyline(scene, center) {
  const N = 260;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), N);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
  mesh.frustumCulled = false;
  mesh.receiveShadow = false;
  scene.add(mesh);
  // o chão da cidade em volta (um pouco abaixo da obra, que fica por cima dele), com ruas a cada 20 m
  const groundCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const groundTex = groundCanvas ? new THREE.CanvasTexture(groundCanvas) : null;
  if (groundCanvas) {
    groundCanvas.width = groundCanvas.height = 128;
    groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
    groundTex.repeat.set(40, 40);
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshLambertMaterial({ map: groundTex, color: 0xffffff }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(center[0], center[1] - 0.06, center[2]);
  // a grade das ruas casa com a dos prédios: prédios em múltiplos de 20 m, ruas no meio (10 + 20k)
  const frac = v => v - Math.floor(v);
  if (groundTex) groundTex.offset.set(frac(0.5 - (10 - (center[0] - 400)) / 20), frac(0.5 - (center[2] + 400 - 10) / 20));
  scene.add(ground);
  function paintGround(th) {
    if (!groundCanvas) return;
    const ctx = groundCanvas.getContext('2d');
    const polar = th === 'polo';
    ctx.fillStyle = polar ? '#eef2f6' : th === 'velho' ? '#8c7a5a' : th === 'rua' || th === 'bairro' ? '#5b8a3c' : '#8e8a82';
    ctx.fillRect(0, 0, 128, 128);
    if (!polar) {
      // ruas: uma faixa de 6 m a cada 20 m (o quadro todo vale 20 m)
      // a rua (6 m) no meio do quadro, nos dois sentidos, com a calçada em volta
      ctx.fillStyle = '#bdb7ab';
      ctx.fillRect(0, 41, 128, 46);
      ctx.fillRect(41, 0, 46, 128);
      ctx.fillStyle = '#3e3f43';
      ctx.fillRect(0, 45, 128, 38);
      ctx.fillRect(45, 0, 38, 128);
    }
    groundTex.needsUpdate = true;
  }
  const items = [];
  const falling = [];
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    s = new THREE.Vector3(),
    p = new THREE.Vector3(),
    c = new THREE.Color();
  let shown = 0,
    theme = null;
  /** Monta a cidade do tema (todas de pé). */
  function build(th, seed = 1) {
    theme = th;
    paintGround(th);
    const st = STYLE[th] || STYLE.cidade;
    const rng = makeRng(seed * 31 + 7);
    items.length = 0;
    for (let i = 0; i < N; i++) {
      // anel em volta da obra, com ruas (grade) para não parecer espalhado
      let x, z;
      for (let tries = 0; tries < 20; tries++) {
        const a = rng() * Math.PI * 2,
          r = 48 + Math.pow(rng(), 0.7) * 120;
        x = center[0] + Math.cos(a) * r;
        z = center[2] + Math.sin(a) * r;
        if (Math.abs(x - center[0]) > 40 || Math.abs(z - center[2]) > 40) break;
      }
      x = Math.round(x / 20) * 20 + (rng() - 0.5) * 6;
      z = Math.round(z / 20) * 20 + (rng() - 0.5) * 6;
      const w = st.w[0] + rng() * (st.w[1] - st.w[0]),
        d = st.w[0] + rng() * (st.w[1] - st.w[0]);
      const far = Math.hypot(x - center[0], z - center[2]) / 160;
      const h = (st.h[0] + Math.pow(rng(), 1.6) * (st.h[1] - st.h[0])) * (1 + far * 0.4);
      items.push({ x, z, w, d, h, color: st.colors[Math.floor(rng() * st.colors.length)], y: center[1], k: 1, cap: h });
    }
    // ordem de queda: aleatória (a lista já é)
    shown = N;
    falling.length = 0;
    for (let i = 0; i < N; i++) put(i);
    mesh.count = N;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }
  function put(i) {
    const it = items[i];
    p.set(it.x, it.y - 0.3, it.z);
    s.set(it.w, Math.max(0.01, Math.min(it.h, it.cap) * it.k), it.d);
    m4.compose(p, q, s);
    mesh.setMatrixAt(i, m4);
    c.set(it.color).multiplyScalar(0.85 + 0.15 * it.k);
    mesh.setColorAt(i, c);
  }
  /**
   * Quanto da etapa ainda está de pé (0 a 1): os blocos a mais começam a cair. Devolve as posições dos
   * que começaram a cair agora (para a poeira).
   */
  function setRemaining(f) {
    const want = Math.max(0, Math.min(N, Math.round(N * f)));
    const out = [];
    while (shown > want) {
      shown--;
      const it = items[shown];
      falling.push({ i: shown, t: 0 });
      out.push([it.x, it.y, it.z, it.h]);
    }
    if (want > shown) {
      // a etapa voltou (Nova Terra): tudo de pé de novo
      for (let i = shown; i < want; i++) {
        items[i].k = 1;
        put(i);
      }
      shown = want;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
    return out;
  }
  function update(dt) {
    if (!falling.length) return;
    for (const f of falling) {
      f.t += dt;
      const it = items[f.i];
      it.k = Math.max(0, 1 - f.t / 1.6);
      put(f.i);
    }
    for (let i = falling.length - 1; i >= 0; i--) if (falling[i].t > 1.6) falling.splice(i, 1);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }
  /**
   * Os prédios entre a câmera e a obra baixam (até a linha de visão passar por cima deles), para a cidade
   * em volta nunca tampar a obra. Alvos: os cantos, os meios das bordas e o centro do chão da obra.
   */
  const targets = [];
  for (const a of [0, 0.5, 1]) for (const b of [0, 0.5, 1]) targets.push([center[0] * 2 * a, center[2] * 2 * b]);
  function occlude(cam, dt) {
    let changed = false;
    const base = center[1] - 0.3;
    for (let i = 0; i < shown; i++) {
      const it = items[i];
      const x0 = it.x - it.w / 2 - 1.2,
        x1 = it.x + it.w / 2 + 1.2,
        z0 = it.z - it.d / 2 - 1.2,
        z1 = it.z + it.d / 2 + 1.2;
      let cap = it.h;
      for (const [tx, tz] of targets) {
        // o segmento câmera → alvo (no chão) cruza a planta do prédio? Onde sai dela, a que altura está?
        const dx = tx - cam.x,
          dz = tz - cam.z;
        let a = 0,
          b = 1;
        if (Math.abs(dx) < 1e-6) {
          if (cam.x < x0 || cam.x > x1) continue;
        } else {
          let u = (x0 - cam.x) / dx,
            v = (x1 - cam.x) / dx;
          if (u > v) [u, v] = [v, u];
          a = Math.max(a, u);
          b = Math.min(b, v);
        }
        if (Math.abs(dz) < 1e-6) {
          if (cam.z < z0 || cam.z > z1) continue;
        } else {
          let u = (z0 - cam.z) / dz,
            v = (z1 - cam.z) / dz;
          if (u > v) [u, v] = [v, u];
          a = Math.max(a, u);
          b = Math.min(b, v);
        }
        if (a > b) continue;
        const y = cam.y + (center[1] - cam.y) * b - base - 1.5;
        if (y < cap) cap = y;
      }
      // os que ficam colados na câmera (dos lados) também não passam da altura dos olhos
      const ex = Math.max(0, Math.abs(cam.x - it.x) - it.w / 2),
        ez = Math.max(0, Math.abs(cam.z - it.z) - it.d / 2);
      if (Math.hypot(ex, ez) < 30) cap = Math.min(cap, cam.y - base - 8);
      cap = Math.max(0.4, cap);
      if (Math.abs(cap - it.cap) > 0.02) {
        it.cap += (cap - it.cap) * Math.min(1, dt * 5);
        if (Math.abs(cap - it.cap) < 0.05) it.cap = cap;
        put(i);
        changed = true;
      }
    }
    if (changed) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
  function dispose() {
    scene.remove(mesh, ground);
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  return { build, setRemaining, update, occlude, dispose, theme: () => theme, mesh };
}
