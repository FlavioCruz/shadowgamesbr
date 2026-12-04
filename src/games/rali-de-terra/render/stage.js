/**
 * O desenho da etapa: o terreno (uma malha de 3 m com as cores do chão: grama, terra da estrada com as
 * marcas de pneu, lama escura, cascalho, a margem do riacho), a água dos riachos, as árvores e pedras
 * (instanciadas), os portões de controle (bandeiras dos dois lados), a largada (arco e faixa) e as
 * placas de curva e os pneus empilhados nas curvas fechadas.
 */
import * as THREE from 'three';
import { SURF } from '../world/track.js';

const COLORS = {
  grama: new THREE.Color(0x5c8a3c),
  grama2: new THREE.Color(0x48742e),
  terra: new THREE.Color(0xa07a4e),
  marca: new THREE.Color(0x7a5a38),
  lama: new THREE.Color(0x4e3a26),
  cascalho: new THREE.Color(0x9a948a),
  areia: new THREE.Color(0xb8a27a),
  pedra: new THREE.Color(0x7a7670)
};

export function buildStage(scene, track) {
  const group = new THREE.Group();
  scene.add(group);
  const S = track.size,
    STEP = 3;
  const n = Math.round(S / STEP);
  const geo = new THREE.PlaneGeometry(S, S, n, n);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const W = track.width;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    const near = track.nearest(x, z);
    const h = track.height(x, z);
    pos.setY(i, h);
    const off = Math.abs(near.d);
    const k = track.kind[near.i];
    // grama com manchas
    const g = (Math.sin(x * 0.07) + Math.cos(z * 0.05) + Math.sin((x + z) * 0.11)) * 0.17 + 0.5;
    c.copy(COLORS.grama).lerp(COLORS.grama2, g);
    if (off < W * 0.5 + 1.8) {
      // estrada: terra, com as duas marcas de pneu
      let road = k === SURF.lama ? COLORS.lama : k === SURF.cascalho ? COLORS.cascalho : k === SURF.agua ? COLORS.areia : COLORS.terra;
      const rut = Math.abs(Math.abs(near.d) - 1.4) < 0.5 ? 0.45 : 0;
      const tmp = road.clone().lerp(COLORS.marca, k === SURF.terra ? rut : rut * 0.3);
      const edge = Math.min(1, Math.max(0, (off - W * 0.5) / 1.8));
      c.copy(tmp).lerp(c, edge);
    } else if (h > track.natural(x, z) + 2.5) c.lerp(COLORS.pedra, 0.25);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  ground.receiveShadow = true;
  group.add(ground);
  // o horizonte: um chão grande e liso por fora do mapa
  const far = new THREE.Mesh(new THREE.PlaneGeometry(S * 6, S * 6).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x4e7a34 }));
  far.position.y = Math.min(...track.roadH) - 12;
  group.add(far);
  // riachos: água rasa e transparente
  for (const f of track.fords) {
    const i = (f.i + Math.floor(f.len / 2)) % track.N;
    const [x, z] = track.path[i];
    const [dx, dz] = track.dir[i];
    const water = new THREE.Mesh(new THREE.PlaneGeometry(10, W + 30).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: 0x3a7aa8, transparent: true, opacity: 0.7, shininess: 90, specular: 0xffffff }));
    water.position.set(x, track.roadH[i] + 0.35, z);
    water.rotation.y = Math.atan2(dx, dz);
    group.add(water);
  }
  // árvores e pedras
  const trunk = new THREE.CylinderGeometry(0.18, 0.28, 2.4, 6).translate(0, 1.2, 0);
  const pineTop = new THREE.ConeGeometry(1.6, 4.6, 7).translate(0, 4.4, 0);
  const oakTop = new THREE.IcosahedronGeometry(1.9, 0).translate(0, 3.6, 0);
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const kinds = { pinheiro: [], arvore: [], pedra: [] };
  for (const p of track.props) kinds[p.kind].push(p);
  const m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    sc = new THREE.Vector3(),
    v = new THREE.Vector3();
  const inst = (geo2, mat, list, scale) => {
    const mesh = new THREE.InstancedMesh(geo2, mat, Math.max(1, list.length));
    list.forEach((p, i) => {
      q.setFromAxisAngle(v.set(0, 1, 0), (p.x * 13.1 + p.z * 7.3) % 6.28);
      sc.setScalar(scale(p));
      m4.compose(v.set(p.x, p.y - 0.1, p.z), q, sc);
      mesh.setMatrixAt(i, m4);
    });
    mesh.count = list.length;
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  const wood = new THREE.MeshLambertMaterial({ color: 0x5a3e26 });
  const trees = [...kinds.pinheiro, ...kinds.arvore];
  inst(trunk, wood, trees, p => p.s);
  inst(pineTop, new THREE.MeshLambertMaterial({ color: 0x2f5a30, flatShading: true }), kinds.pinheiro, p => p.s);
  inst(oakTop, new THREE.MeshLambertMaterial({ color: 0x4a7a30, flatShading: true }), kinds.arvore, p => p.s);
  inst(rockGeo, new THREE.MeshLambertMaterial({ color: 0x8a8680, flatShading: true }), kinds.pedra, p => p.r);
  // portões: duas bandeiras (laranja) dos lados da estrada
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
  const startI = track.loop ? 0 : 4,
    endI = track.loop ? 0 : track.gates[track.gates.length - 1];
  for (const i of track.loop ? [startI] : [startI, endI]) {
    const [x, z] = track.path[i];
    const [sx, sz] = track.side[i];
    const yaw = Math.atan2(track.dir[i][0], track.dir[i][1]);
    const h = track.roadH[i];
    const arch = new THREE.Group();
    const postGeo = new THREE.BoxGeometry(0.5, 6, 0.5);
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(postGeo, new THREE.MeshLambertMaterial({ color: 0x2a2a2e }));
      p.position.set(sx * s * (W * 0.5 + 1), 3, sz * s * (W * 0.5 + 1));
      arch.add(p);
    }
    const banner = new THREE.Mesh(new THREE.BoxGeometry(W + 2.5, 1.2, 0.3), new THREE.MeshLambertMaterial({ color: i === startI ? 0x2f62c8 : 0xd8382a }));
    banner.position.set(0, 5.6, 0);
    banner.rotation.y = yaw + Math.PI / 2;
    arch.add(banner);
    // faixa quadriculada no chão
    const cv = document.createElement('canvas');
    cv.width = 64;
    cv.height = 16;
    const cx = cv.getContext('2d');
    for (let a = 0; a < 16; a++) for (let b = 0; b < 4; b++) ((cx.fillStyle = (a + b) % 2 ? '#111' : '#eee'), cx.fillRect(a * 4, b * 4, 4, 4));
    const tex = new THREE.CanvasTexture(cv);
    tex.magFilter = THREE.NearestFilter;
    const line = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.6).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex }));
    line.rotation.y = yaw + Math.PI / 2;
    line.position.y = 0.06;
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
  group.add(tires);
  return {
    group,
    gateMeshes,
    /** Destaca o próximo portão do jogador. */
    highlight(next) {
      gateMeshes.forEach((g, i) => g.children.forEach(o => o.material.emissive && o.geometry === flagGeo && o.material.emissive.setHex(i === next ? 0x803000 : 0x000000)));
    },
    dispose() {
      scene.remove(group);
      group.traverse(o => o.geometry?.dispose?.());
    }
  };
}
