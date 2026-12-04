/**
 * O desenho da etapa: o chão (render/ground.js: terreno, estrada e lama que deforma), a água dos riachos,
 * as serras no horizonte, as árvores (pinheiros e copas em camadas, cada uma com o seu tom), pedras,
 * moitas e tufos de capim na beira, os marcos de beira de estrada, o público atrás da fita nos saltos e na
 * largada, os portões de controle, o arco de largada/chegada e os pneus empilhados nas curvas fechadas.
 */
import * as THREE from 'three';
import { buildGround } from './ground.js';

/** Junta geometrias (cada uma com a sua cor por vértice) numa só. */
function merge(parts) {
  const geos = parts.map(([g, color]) => {
    const ng = g.index ? g.toNonIndexed() : g;
    const c = new THREE.Color(color);
    const n = ng.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    ng.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return ng;
  });
  const total = geos.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3),
    nor = new Float32Array(total * 3),
    col = new Float32Array(total * 3);
  let o = 0;
  for (const g of geos) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}
/** Bagunça os vértices de uma geometria (copas e pedras menos certinhas). */
function jitter(g, amt, seed) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const k = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed) * 43758.5453;
    const r = (k - Math.floor(k) - 0.5) * amt;
    p.setXYZ(i, x * (1 + r), y * (1 + r * 0.6), z * (1 + r));
  }
  g.computeVertexNormals();
  return g;
}

function treeGeos() {
  const trunk = 0x5a3e28;
  const pine = merge([
    [new THREE.CylinderGeometry(0.14, 0.26, 3, 6).translate(0, 1.5, 0), trunk],
    [jitter(new THREE.ConeGeometry(2.0, 3.2, 8, 1).translate(0, 3.0, 0), 0.12, 1), 0x2a5230],
    [jitter(new THREE.ConeGeometry(1.6, 2.8, 8, 1).translate(0, 4.6, 0), 0.12, 2), 0x2f5a34],
    [jitter(new THREE.ConeGeometry(1.1, 2.4, 7, 1).translate(0, 6.0, 0), 0.1, 3), 0x376a3a],
    [new THREE.ConeGeometry(0.55, 1.5, 6, 1).translate(0, 7.3, 0), 0x3d7440]
  ]);
  const oak = merge([
    [new THREE.CylinderGeometry(0.16, 0.3, 2.6, 6).translate(0, 1.3, 0), trunk],
    [new THREE.CylinderGeometry(0.06, 0.1, 1.4, 5).rotateZ(0.7).translate(0.5, 2.6, 0), trunk],
    [jitter(new THREE.IcosahedronGeometry(1.7, 1).translate(0, 3.7, 0), 0.22, 4), 0x4a7a30],
    [jitter(new THREE.IcosahedronGeometry(1.3, 1).translate(1.1, 3.2, 0.4), 0.22, 5), 0x56883a],
    [jitter(new THREE.IcosahedronGeometry(1.2, 1).translate(-0.9, 3.4, -0.5), 0.22, 6), 0x42702c],
    [jitter(new THREE.IcosahedronGeometry(1.0, 1).translate(0.2, 4.7, 0.2), 0.2, 7), 0x5c9040]
  ]);
  const rock = merge([[jitter(new THREE.DodecahedronGeometry(1, 1), 0.35, 8), 0x8c877e]]);
  const bush = merge([
    [jitter(new THREE.IcosahedronGeometry(0.8, 1).translate(0, 0.45, 0), 0.3, 9), 0x3e6a2a],
    [jitter(new THREE.IcosahedronGeometry(0.6, 1).translate(0.6, 0.35, 0.2), 0.3, 10), 0x4a7632]
  ]);
  return { pine, oak, rock, bush };
}

/** Um tufo de capim: três planos cruzados com folhas desenhadas (recorte por alfa). */
function grassTuft() {
  // desenha as folhas (máscara) e monta a textura com a cor em todo pixel (sem borda escura no recorte)
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const c = cv.getContext('2d');
  c.fillStyle = '#000';
  c.fillRect(0, 0, 128, 128);
  const shade = [];
  for (let i = 0; i < 40; i++) {
    const x = 10 + Math.random() * 108,
      h = 40 + Math.random() * 84,
      bend = (Math.random() - 0.5) * 34;
    const v = 120 + Math.floor(Math.random() * 135);
    shade.push(v);
    c.strokeStyle = `rgb(${v},${v},${v})`;
    c.lineWidth = 2 + Math.random() * 2.5;
    c.beginPath();
    c.moveTo(x, 128);
    c.quadraticCurveTo(x + bend * 0.3, 128 - h * 0.6, x + bend, 128 - h);
    c.stroke();
  }
  const src = c.getImageData(0, 0, 128, 128).data;
  const data = new Uint8Array(128 * 128 * 4);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      // a imagem do canvas vem de cima para baixo; a textura, de baixo para cima
      const i = ((127 - y) * 128 + x) * 4,
        j = (y * 128 + x) * 4;
      const m = src[j];
      const k = m ? m / 255 : 0.7;
      const top = 1 - y / 128;
      data[i] = Math.round((70 + 50 * top) * k);
      data[i + 1] = Math.round((112 + 40 * top) * k);
      data[i + 2] = Math.round((40 + 10 * top) * k);
      data[i + 3] = m > 40 ? 255 : 0;
    }
  const tex = new THREE.DataTexture(data, 128, 128, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  const parts = [];
  for (let k = 0; k < 3; k++) parts.push(new THREE.PlaneGeometry(1.3, 0.9).translate(0, 0.42, 0).rotateY((k * Math.PI) / 3));
  const pos = [],
    uv = [],
    nor = [];
  // as duas faces de cada plano, com a normal para cima (iluminado como o chão, dos dois lados)
  for (const p of parts) {
    const ng = p.toNonIndexed();
    const P = ng.attributes.position.array,
      U = ng.attributes.uv.array;
    for (const flip of [false, true])
      for (let t = 0; t < P.length / 9; t++)
        for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
          const v = t * 3 + k;
          pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
          uv.push(U[v * 2], U[v * 2 + 1]);
          nor.push(0, 1, 0);
        }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return { geo, mat: new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.45 }) };
}

/** As serras em volta (sem neblina, no tom do horizonte). */
function mountains(fogColor) {
  const cv = document.createElement('canvas');
  cv.width = 2048;
  cv.height = 256;
  const c = cv.getContext('2d');
  const fog = new THREE.Color(fogColor);
  const layer = (k, amp, base, seed) => {
    const col = fog.clone().lerp(new THREE.Color(0x3a4a5a), k);
    c.fillStyle = '#' + col.getHexString();
    c.beginPath();
    c.moveTo(0, 256);
    for (let x = 0; x <= 2048; x += 8) {
      const u = (x / 2048) * Math.PI * 2;
      const y = base - amp * (0.55 * Math.sin(u * 3 + seed) + 0.3 * Math.sin(u * 7 + seed * 2.1) + 0.15 * Math.sin(u * 17 + seed * 3.3) + 0.08 * Math.sin(u * 41 + seed));
      c.lineTo(x, y);
    }
    c.lineTo(2048, 256);
    c.fill();
  };
  layer(0.25, 95, 120, 1.3);
  layer(0.42, 70, 165, 4.1);
  layer(0.58, 40, 200, 2.2);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1000, 1000, 260, 64, 1, true), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  mesh.renderOrder = -4;
  mesh.frustumCulled = false;
  return mesh;
}

/** Faixa de fita zebrada (vermelha e branca). */
function tapeTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 8;
  const c = cv.getContext('2d');
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i % 2 ? '#f4f4f4' : '#d8282a';
    c.beginPath();
    c.moveTo(i * 8, 0);
    c.lineTo(i * 8 + 8, 0);
    c.lineTo(i * 8 + 4, 8);
    c.lineTo(i * 8 - 4, 8);
    c.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function buildStage(scene, track, opts = {}) {
  const group = new THREE.Group();
  scene.add(group);
  const W = track.width;
  const lite = opts.quality === 'leve';
  const ground = buildGround(track, opts.renderer);
  group.add(ground.group);
  // o horizonte: um chão grande e liso por fora do mapa
  const far = new THREE.Mesh(new THREE.PlaneGeometry(track.size * 6, track.size * 6).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x4e7434 }));
  far.position.y = Math.min(...track.roadH) - 12;
  group.add(far);
  const hills = mountains(scene.fog?.color ?? 0xb9d0e2);
  scene.add(hills);
  // riachos: água rasa, meio barrenta, com ondinhas que correm (a margem é onde o chão sobe acima dela)
  const ripple = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c = cv.getContext('2d');
    c.fillStyle = '#7f9a94';
    c.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 160; k++) {
      const x = Math.random() * 128,
        y = Math.random() * 128,
        w = 6 + Math.random() * 18;
      c.strokeStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '40,60,60'},${0.15 + Math.random() * 0.25})`;
      c.lineWidth = 1 + Math.random();
      for (const ox of [-128, 0, 128])
        for (const oy of [-128, 0, 128]) {
          c.beginPath();
          c.moveTo(x + ox, y + oy);
          c.quadraticCurveTo(x + ox + w / 2, y + oy - 2, x + ox + w, y + oy);
          c.stroke();
        }
    }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(10, 6);
    return t;
  })();
  // as pontas da água somem aos poucos (sem borda reta onde o chão não a esconde)
  const waterMat = new THREE.MeshPhongMaterial({ color: 0x6f949a, map: ripple, transparent: true, opacity: 0.85, shininess: 110, specular: 0xdfefff, depthWrite: false });
  waterMat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFade;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvFade = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFade;')
      .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\ndiffuseColor.a *= smoothstep(1.0, 0.55, length(vFade * 2.0 - 1.0));');
  };
  const waters = [];
  for (const f of track.fords) {
    const i = (f.i + Math.floor(f.len / 2)) % track.N;
    const [x, z] = track.path[i];
    const [dx, dz] = track.dir[i];
    const water = new THREE.Mesh(new THREE.PlaneGeometry(70, 40, 1, 1).rotateX(-Math.PI / 2), waterMat);
    water.position.set(x, track.roadH[i] + 0.32, z);
    water.rotation.y = Math.atan2(dx, dz);
    group.add(water);
    waters.push(water);
  }
  // árvores, pedras e moitas (instanciadas, cada uma num tom)
  const geos = treeGeos();
  const kinds = { pinheiro: [], arvore: [], pedra: [] };
  for (const p of track.props) kinds[p.kind].push(p);
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    sc = new THREE.Vector3(),
    v = new THREE.Vector3(),
    col = new THREE.Color();
  const hash = (x, z, k = 0) => {
    const s = Math.sin(x * 12.9898 + z * 78.233 + k * 4.1) * 43758.5453;
    return s - Math.floor(s);
  };
  const inst = (geo, list, place, shadow = true) => {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, list.length));
    list.forEach((p, i) => {
      place(p, i);
      mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i, col);
    });
    mesh.count = list.length;
    mesh.castShadow = shadow;
    mesh.receiveShadow = false;
    group.add(mesh);
    return mesh;
  };
  const treeTone = p => col.setHSL(0, 0, 1).multiplyScalar(0.82 + hash(p.x, p.z, 2) * 0.36).lerp(new THREE.Color(1.1, 1.0, 0.7), hash(p.x, p.z, 3) < 0.15 ? 0.35 : 0);
  inst(geos.pine, kinds.pinheiro, p => {
    q.setFromAxisAngle(v.set(0, 1, 0), hash(p.x, p.z) * 6.28);
    sc.set(p.s, p.s * (0.85 + hash(p.x, p.z, 1) * 0.4), p.s);
    m4.compose(v.set(p.x, p.y - 0.15, p.z), q, sc);
    treeTone(p);
  });
  inst(geos.oak, kinds.arvore, p => {
    q.setFromAxisAngle(v.set(0, 1, 0), hash(p.x, p.z) * 6.28);
    sc.setScalar(p.s);
    m4.compose(v.set(p.x, p.y - 0.15, p.z), q, sc);
    treeTone(p);
  });
  inst(geos.rock, kinds.pedra, p => {
    q.setFromEuler(new THREE.Euler(hash(p.x, p.z, 4) * 0.6, hash(p.x, p.z) * 6.28, hash(p.x, p.z, 5) * 0.4));
    sc.set(p.r * (1 + hash(p.x, p.z, 6) * 0.4), p.r * (0.55 + hash(p.x, p.z, 7) * 0.35), p.r * (0.9 + hash(p.x, p.z, 8) * 0.3));
    m4.compose(v.set(p.x, p.y - p.r * 0.2, p.z), q, sc);
    col.setScalar(0.8 + hash(p.x, p.z, 9) * 0.35);
  });
  // moitas e tufos de capim: perto da estrada (onde a câmera vê de perto)
  const bushes = [],
    tufts = [],
    pebbles = [];
  const nB = lite ? 500 : 1400,
    nT = lite ? 2500 : 7000;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const roadSpot = (minOff, maxOff) => {
    const i = Math.floor(rnd() * track.N);
    const s = rnd() < 0.5 ? -1 : 1;
    const off = minOff + Math.pow(rnd(), 1.6) * (maxOff - minOff);
    const along = (rnd() - 0.5) * 2;
    const [px, pz] = track.path[i],
      [sx, sz] = track.side[i],
      [dx, dz] = track.dir[i];
    const x = px + sx * s * off + dx * along,
      z = pz + sz * s * off + dz * along;
    const near = track.nearest(x, z, i);
    if (Math.abs(near.d) < minOff - 0.5 || track.kind[near.i] === 4) return null;
    return { x, z, y: track.height(x, z, i), r: 0 };
  };
  for (let k = 0; k < nB; k++) {
    const p = roadSpot(W / 2 + 4, W / 2 + 40);
    if (p) bushes.push(p);
  }
  for (let k = 0; k < nT; k++) {
    const p = roadSpot(W / 2 + 1.6, W / 2 + 22);
    if (p) tufts.push(p);
  }
  for (let k = 0; k < (lite ? 300 : 900); k++) {
    const p = roadSpot(W / 2 + 0.8, W / 2 + 3.5);
    if (p) pebbles.push(p);
  }
  inst(
    geos.bush,
    bushes,
    p => {
      q.setFromAxisAngle(v.set(0, 1, 0), hash(p.x, p.z) * 6.28);
      const s = 0.7 + hash(p.x, p.z, 1) * 0.9;
      sc.set(s, s * (0.7 + hash(p.x, p.z, 2) * 0.5), s);
      m4.compose(v.set(p.x, p.y - 0.1, p.z), q, sc);
      col.setScalar(0.8 + hash(p.x, p.z, 3) * 0.4);
    },
    !lite
  );
  inst(
    geos.rock,
    pebbles,
    p => {
      q.setFromAxisAngle(v.set(0, 1, 0), hash(p.x, p.z) * 6.28);
      const s = 0.12 + hash(p.x, p.z, 1) * 0.25;
      sc.set(s * 1.2, s * 0.6, s);
      m4.compose(v.set(p.x, p.y - s * 0.15, p.z), q, sc);
      col.setScalar(0.85 + hash(p.x, p.z, 3) * 0.3);
    },
    false
  );
  const tuft = grassTuft();
  const tuftMesh = new THREE.InstancedMesh(tuft.geo, tuft.mat, Math.max(1, tufts.length));
  tufts.forEach((p, i) => {
    q.setFromAxisAngle(v.set(0, 1, 0), hash(p.x, p.z) * 6.28);
    const s = 0.45 + hash(p.x, p.z, 1) * 0.7;
    sc.set(s, s * (0.6 + hash(p.x, p.z, 2) * 0.6), s);
    m4.compose(v.set(p.x, p.y - 0.08, p.z), q, sc);
    tuftMesh.setMatrixAt(i, m4);
    tuftMesh.setColorAt(i, col.setRGB(0.8 + hash(p.x, p.z, 4) * 0.4, 0.85 + hash(p.x, p.z, 5) * 0.3, 0.7 + hash(p.x, p.z, 6) * 0.3));
  });
  tuftMesh.count = tufts.length;
  group.add(tuftMesh);
  // marcos brancos de beira de estrada (com o refletor vermelho), a cada ~24 m dos dois lados
  const postGeo = merge([
    [new THREE.BoxGeometry(0.14, 1.0, 0.14).translate(0, 0.5, 0), 0xf2f2ee],
    [new THREE.BoxGeometry(0.15, 0.16, 0.15).translate(0, 0.86, 0), 0x1a1a1a],
    [new THREE.BoxGeometry(0.155, 0.08, 0.06).translate(0, 0.7, 0.05), 0xd02020]
  ]);
  const posts = [];
  for (let i = 0; i < track.N; i += 12) {
    if (track.kind[i] === 4) continue;
    for (const s of [-1, 1]) {
      const [px, pz] = track.path[i],
        [sx, sz] = track.side[i];
      const x = px + sx * s * (W / 2 + 2.6),
        z = pz + sz * s * (W / 2 + 2.6);
      posts.push({ x, z, y: track.height(x, z, i), yaw: Math.atan2(track.dir[i][0], track.dir[i][1]) });
    }
  }
  inst(
    postGeo,
    posts,
    p => {
      q.setFromAxisAngle(v.set(0, 1, 0), p.yaw);
      m4.compose(v.set(p.x, p.y - 0.05, p.z), q, sc.setScalar(1));
      col.setScalar(1);
    },
    !lite
  );
  // público: nos saltos e na largada, atrás de uma fita
  const people = [];
  const tapeMat = new THREE.MeshLambertMaterial({ map: tapeTexture(), side: THREE.DoubleSide });
  const crowdAt = (i, s, count) => {
    const [px, pz] = track.path[i],
      [sx, sz] = track.side[i],
      [dx, dz] = track.dir[i];
    const back = W / 2 + 6;
    // fita: postes a cada 3 m
    const tapeLen = count * 0.9 + 4;
    const pts = [];
    for (let a = -tapeLen / 2; a <= tapeLen / 2 + 0.01; a += 3) {
      const x = px + sx * s * (back - 1.2) + dx * a,
        z = pz + sz * s * (back - 1.2) + dz * a;
      pts.push([x, track.height(x, z, i), z]);
    }
    for (let k = 0; k < pts.length - 1; k++) {
      const [x1, y1, z1] = pts[k],
        [x2, y2, z2] = pts[k + 1];
      const l = Math.hypot(x2 - x1, z2 - z1);
      const tape = new THREE.Mesh(new THREE.PlaneGeometry(l, 0.09), tapeMat);
      tape.material.map.repeat.set(l, 1);
      tape.position.set((x1 + x2) / 2, (y1 + y2) / 2 + 0.95, (z1 + z2) / 2);
      tape.rotation.y = Math.atan2(-(z2 - z1), x2 - x1);
      group.add(tape);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.05, 5), new THREE.MeshLambertMaterial({ color: 0xdddddd }));
      post.position.set(x1, y1 + 0.52, z1);
      group.add(post);
    }
    for (let k = 0; k < count; k++) {
      const a = (rnd() - 0.5) * tapeLen * 0.9,
        b = back + rnd() * 3.5;
      const x = px + sx * s * b + dx * a,
        z = pz + sz * s * b + dz * a;
      people.push({ x, z, y: track.height(x, z, i), yaw: Math.atan2(-sx * s, -sz * s) + (rnd() - 0.5) * 0.8, ph: rnd() * 6.28, cheer: rnd() < 0.5, h: 0.9 + rnd() * 0.2 });
    }
  };
  for (const j of track.jumps) for (const s of [-1, 1]) crowdAt((j.i + 5) % track.N, s, lite ? 6 : 12);
  crowdAt(track.loop ? 6 : 10, 1, lite ? 8 : 16);
  crowdAt(track.loop ? 6 : 10, -1, lite ? 6 : 12);
  const SHIRTS = [0xd8382a, 0x2f62c8, 0xf0b030, 0x3a8a4a, 0xe8e8e8, 0x222222, 0xe86a2a, 0x8a3ac8, 0x2ac8c8];
  const SKIN = [0xf0c8a0, 0xd8a078, 0xa87850, 0x7a5032, 0xe8b890];
  const legsG = new THREE.BoxGeometry(0.34, 0.8, 0.2).translate(0, 0.4, 0);
  const torsoG = new THREE.BoxGeometry(0.46, 0.62, 0.26).translate(0, 1.11, 0);
  const headG = new THREE.SphereGeometry(0.15, 8, 6).translate(0, 1.6, 0);
  const armsG = new THREE.BoxGeometry(0.62, 0.12, 0.12).translate(0, 0, 0);
  const crowd = {
    legs: new THREE.InstancedMesh(legsG, new THREE.MeshLambertMaterial({ color: 0x2a3448 }), Math.max(1, people.length)),
    torso: new THREE.InstancedMesh(torsoG, new THREE.MeshLambertMaterial({ color: 0xffffff }), Math.max(1, people.length)),
    head: new THREE.InstancedMesh(headG, new THREE.MeshLambertMaterial({ color: 0xffffff }), Math.max(1, people.length)),
    arms: new THREE.InstancedMesh(armsG, new THREE.MeshLambertMaterial({ color: 0xffffff }), Math.max(1, people.length))
  };
  people.forEach((p, i) => {
    p.shirt = SHIRTS[Math.floor(hash(p.x, p.z, 1) * SHIRTS.length)];
    crowd.torso.setColorAt(i, col.set(p.shirt));
    crowd.arms.setColorAt(i, col.set(p.shirt));
    crowd.head.setColorAt(i, col.set(SKIN[Math.floor(hash(p.x, p.z, 2) * SKIN.length)]));
  });
  for (const m of Object.values(crowd)) {
    m.count = people.length;
    m.castShadow = !lite;
    group.add(m);
  }
  const eul = new THREE.Euler();
  const poseCrowd = (time, cars) => {
    people.forEach((p, i) => {
      // anima quando um carro passa perto
      let excite = 0.15;
      for (const c of cars) excite = Math.max(excite, 1 - Math.hypot(c.pos[0] - p.x, c.pos[2] - p.z) / 70);
      const hop = p.cheer ? Math.max(0, Math.sin(time * 9 + p.ph)) * 0.12 * excite : 0;
      q.setFromAxisAngle(v.set(0, 1, 0), p.yaw);
      sc.set(1, p.h, 1);
      m4.compose(v.set(p.x, p.y + hop, p.z), q, sc);
      crowd.legs.setMatrixAt(i, m4);
      crowd.torso.setMatrixAt(i, m4);
      crowd.head.setMatrixAt(i, m4);
      // braços: para cima (torcendo) ou do lado do corpo
      const up = p.cheer && excite > 0.3;
      eul.set(0, p.yaw, up ? 0 : 0);
      q.setFromEuler(eul);
      m4.compose(v.set(p.x, p.y + hop + (up ? 1.5 + Math.sin(time * 9 + p.ph) * 0.05 : 1.3) * p.h, p.z), q, sc.set(up ? 1.1 : 0.8, 1, 1));
      crowd.arms.setMatrixAt(i, m4);
    });
    for (const m of Object.values(crowd)) m.instanceMatrix.needsUpdate = true;
  };
  poseCrowd(0, []);
  // portões: dois postes com bandeira dos lados da estrada
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 3.2, 5).translate(0, 1.6, 0);
  const flagGeo = new THREE.PlaneGeometry(1.1, 0.7).translate(0.55, 2.75, 0);
  const poleMat = new THREE.MeshLambertMaterial({ color: 0xdddddd });
  const flagMat = new THREE.MeshLambertMaterial({ color: 0xff7a1a, side: THREE.DoubleSide });
  const gateMeshes = [];
  for (const gi of track.gates) {
    const g = new THREE.Group();
    const [x, z] = track.path[gi];
    const [sx, sz] = track.side[gi];
    for (const s of [-1, 1]) {
      const px = x + sx * s * (W * 0.5 + 1.2),
        pz = z + sz * s * (W * 0.5 + 1.2);
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(px, track.height(px, pz), pz);
      const flag = new THREE.Mesh(flagGeo, flagMat.clone());
      flag.position.copy(pole.position);
      flag.rotation.y = Math.atan2(track.dir[gi][0], track.dir[gi][1]) + Math.PI / 2;
      g.add(pole, flag);
    }
    group.add(g);
    gateMeshes.push(g);
  }
  // largada / chegada: arco e faixa quadriculada
  const checker = (w, h, cell) => {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const cx = cv.getContext('2d');
    for (let a = 0; a < w / cell; a++) for (let b = 0; b < h / cell; b++) ((cx.fillStyle = (a + b) % 2 ? '#111' : '#eee'), cx.fillRect(a * cell, b * cell, cell, cell));
    const tex = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter;
    return tex;
  };
  const startI = track.loop ? 0 : 4,
    endI = track.loop ? 0 : track.gates[track.gates.length - 1];
  for (const i of track.loop ? [startI] : [startI, endI]) {
    const [x, z] = track.path[i];
    const [sx, sz] = track.side[i];
    const yaw = Math.atan2(track.dir[i][0], track.dir[i][1]);
    const h = track.roadH[i];
    const arch = new THREE.Group();
    const postGeo2 = new THREE.BoxGeometry(0.5, 6, 0.5);
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(postGeo2, new THREE.MeshLambertMaterial({ color: 0x2a2a2e }));
      p.position.set(sx * s * (W * 0.5 + 1), 3, sz * s * (W * 0.5 + 1));
      p.castShadow = true;
      arch.add(p);
    }
    const bannerColor = i === startI ? 0x2f62c8 : 0xd8382a;
    const banner = new THREE.Mesh(new THREE.BoxGeometry(W + 2.5, 1.2, 0.3), [
      new THREE.MeshLambertMaterial({ color: bannerColor }),
      new THREE.MeshLambertMaterial({ color: bannerColor }),
      new THREE.MeshLambertMaterial({ color: bannerColor }),
      new THREE.MeshLambertMaterial({ color: bannerColor }),
      new THREE.MeshLambertMaterial({ map: checker(128, 16, 8) }),
      new THREE.MeshLambertMaterial({ map: checker(128, 16, 8) })
    ]);
    banner.position.set(0, 5.6, 0);
    banner.rotation.y = yaw + Math.PI / 2;
    banner.castShadow = true;
    arch.add(banner);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.6).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: checker(64, 16, 4) }));
    line.rotation.y = yaw + Math.PI / 2;
    line.position.y = 0.07;
    arch.add(line);
    arch.position.set(x, h, z);
    group.add(arch);
  }
  // pneus empilhados por fora das curvas fechadas
  const tireGeo = new THREE.TorusGeometry(0.34, 0.16, 6, 12).rotateX(Math.PI / 2);
  const tireSpots = [];
  for (let i = 0; i < track.N; i += 6) {
    const k = track.curv[i];
    if (Math.abs(k) < 0.018) continue;
    const s = k > 0 ? -1 : 1; // o lado de fora da curva
    const [x, z] = track.path[i];
    const [sx, sz] = track.side[i];
    const px = x + sx * s * (W * 0.5 + 2.6),
      pz = z + sz * s * (W * 0.5 + 2.6);
    for (let h = 0; h < 3; h++) tireSpots.push([px, track.height(px, pz) + 0.16 + h * 0.3, pz]);
  }
  const tires = new THREE.InstancedMesh(tireGeo, new THREE.MeshLambertMaterial({ color: 0x1a1a1c }), Math.max(1, tireSpots.length));
  tireSpots.forEach(([x, y, z], i) => tires.setMatrixAt(i, m4.makeTranslation(x, y, z)));
  tires.count = tireSpots.length;
  tires.castShadow = true;
  group.add(tires);
  let crowdT = 0;
  return {
    group,
    gateMeshes,
    /** Destaca o próximo portão do jogador. */
    highlight(next) {
      gateMeshes.forEach((g, i) => g.children.forEach(o => o.material.emissive && o.geometry === flagGeo && o.material.emissive.setHex(i === next ? 0x803000 : 0x000000)));
    },
    /** A cada quadro: lama mexida, serras atrás da câmera, a água e o público (pula quando um carro passa). */
    update(cam, dt, time, cars) {
      ground.update(cam.position, dt);
      hills.position.set(cam.position.x, cam.position.y - 10, cam.position.z);
      ripple.offset.set(time * 0.12, Math.sin(time * 0.4) * 0.02);
      crowdT -= dt;
      if (crowdT <= 0 && people.length) {
        crowdT = 1 / 30;
        poseCrowd(time, cars);
      }
    },
    dispose() {
      scene.remove(group, hills);
      group.traverse(o => o.geometry?.dispose?.());
      hills.geometry.dispose();
      ground.dispose();
    }
  };
}
