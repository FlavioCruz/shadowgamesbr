/**
 * O jogo de uma cidade (o motor é o mesmo para todas; o City diz qual): monta o renderizador, o mundo que se carrega aos bocados, o jogador (a pé ou de carro), a
 * câmara, o som, o minimapa e os menus, e corre o ciclo do jogo.
 */
import * as THREE from 'three';
import { t } from './i18n.ts';
import type { City } from './city.ts';
import { decodeOverview, DETAIL, type Manifest } from './data/format.ts';
import { CHUNK, project, setOrigin, unproject } from './data/geo.ts';
import { shared, buildingMaterial, terrainMaterial, roadMaterial, propMaterial, waterMaterial } from './render/shaders.ts';
import { createAtlas } from './render/atlas.ts';
import { loadPhotoTextures } from './render/textures.ts';
import { leafTexture, leafUniform, SPECIES, treeMaterial, treeDepthMaterial } from './render/trees.ts';
import { Sky, setSunPlace } from './render/sky.ts';
import { Rain } from './render/rain.ts';
import { buildShallow } from './render/shallow.ts';
import { Weather, WEATHER_NAMES, type Sky3 } from './play/weather.ts';
import { Shadows, CAST } from './render/shadows.ts';
import { Post, QUALITIES, prepassMaterial } from './render/post.ts';
import { GpuProfiler } from './render/gpuprof.ts';
import { streetLamp, wallLantern, bollard, litterBin, bench, trafficLight, busShelter, stopSign, yieldSign, guideGreen, guideBlue, vendorStall, modernLamp, person } from './render/props.ts';
import { balcony, chimney, aircon, antenna, tank, awning, signBoard, billboard, rebar, dormer, solar, pool, pylon, pole, crane, ship, transformer, graffitiQuad, graffitiAtlas, chainFence, chainMesh, railingFence, guardRail, hedge, fenceMeshMaterial, pitchQuad, pitchMaterial, grassPatch, motorBoat, sailBoat, beachUmbrella, mupi, adMaterial, adShared, signAtlas, adAtlas } from './render/details.ts';
import { carBodyGeometry, carWheelGeometry, carWholeGeometry, carMaterial, carShared, plateTexture, WHEEL_SPOTS, WHEEL_Y } from './render/car.ts';
import { Ground } from './world/ground.ts';
import { buildLuiz } from './world/luiz.ts';
import { Mall, attachMall } from './world/mall.ts';
import { mallLamps, mallPlants, parkedCars } from './render/mall.ts';
import { MallPeople } from './world/mallpeople.ts';
import { Traffic } from './world/traffic.ts';
import { Instances, type Source } from './world/instances.ts';
import { FacadeLayer } from './world/facade.ts';
import { People } from './world/people.ts';
import { personGeometry, peopleMaterial, peopleDepthMaterial } from './render/people.ts';
import { Crowd } from './render/crowd.ts';
import { busGeometry as busModel, busMaterial } from './render/bus.ts';
import { facadeKits, facadeMaterial, facadeDepthMaterial } from './render/facade.ts';
import { Interiors } from './world/interiors.ts';
import { panelMaterial } from './render/interiors.ts';
import { RAIL, railGeometry, railMaterial } from './render/rail.ts';
import { Streamer, fetchBinary } from './world/stream.ts';
import { FarLayer } from './render/far.ts';
import { monumentGeometry, CableCar } from './render/monuments.ts';
import { decodeFar } from './data/far.ts';
import { takeParked, type Kit, type Parked, type ChunkView } from './world/chunkview.ts';
import { Input, KEY } from './play/input.ts';
import { Walker } from './play/walker.ts';
import { Car } from './play/car.ts';
import { LampMap } from './render/lampmap.ts';
import { ChaseCamera } from './play/camera.ts';
import { Sound } from './audio.ts';
import { Minimap, BigMap, paintOverview } from './ui/map.ts';
import { loadSettings, saveSettings, settingsFor } from './settings.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

type Mode = 'menu' | 'travel' | 'play' | 'map';


function toast(text: string): void {
  const box = $('toasts');
  const el = document.createElement('div');
  el.className = 'toast info';
  el.textContent = text;
  box.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3200);
  setTimeout(() => el.remove(), 3800);
}

export async function boot(city: City): Promise<void> {
  settingsFor(city.settingsKey, city.start.id);
  setSunPlace(city.sun.lat, city.sun.lon, city.sun.utc, city.sun.day);
  if (city.grassTint) shared.grassTint.value.set(...city.grassTint);
  if (city.waterTint) shared.waterTint.value.set(...city.waterTint);
  if (city.shallowTint) shared.shallowTint.value.set(...city.shallowTint);
  if (city.seaBeaches === true) shared.seaBeaches.value = 1;
  const settings = loadSettings();
  const canvas = $<HTMLCanvasElement>('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2) throw new Error('WebGL 2 indisponível');
  renderer.autoClear = false;
  const post = new Post(renderer, QUALITIES[settings.quality]);
  const shadows = new Shadows();
  const prof = new GpuProfiler(renderer);
  post.prof = prof;
  // (as camadas que a qualidade ajusta; existem mais abaixo)
  let instancesRef: Instances | null = null;
  const applyQuality = () => {
    const q = QUALITIES[settings.quality];
    post.quality = q;
    shadows.configure(q.shadows, q.shadowSize, q.shadowFar);
    // nas qualidades mais leves, as fachadas em relevo só bem perto e menos peões
    const light = q.id === 'baixo' ? 0 : q.id === 'medio' ? 1 : 2;
    if (facadesRef) facadesRef.reach = [100, 170, 240][light];
    // (menos que antes: o dono achou gente a mais nas ruas)
    if (peopleRef) peopleRef.maxBase = [40, 80, 115][light];
    // as árvores com folhas de perto até 60 / 120 / 170 m, as simples até 300 / 380 / 420 m
    const nearT = [60, 120, 170][light],
      midT = [300, 380, 420][light];
    for (let k = 0; k < 3; k++) {
      const ls = instancesRef?.layers.get(`tree${k}`);
      if (!ls) continue;
      ls[0].setRange(0, nearT);
      ls[1].setRange(nearT, midT);
      ls[2].setRange(midT, (settings.range + 0.5) * CHUNK);
    }
    // carros estacionados e varandas (os mais pesados em instâncias)
    // o modelo inteiro (e a sombra) só perto; a versão leve, sem sombra, até ao fim (eram 4,7 ms de GPU em 1080p)
    const nearP = [50, 70, 90][light];
    instancesRef?.layers.get('grass')?.[0]?.setRange(0, [0, 30, 45][light]);
    instancesRef?.layers.get('parked')?.[0]?.setRange(0, nearP);
    instancesRef?.layers.get('parked')?.[1]?.setRange(nearP, [110, 250, 350][light]);
    instancesRef?.layers.get('detail0')?.[0]?.setRange(0, [90, 160, 220][light]);
    instancesRef?.touch();
    // o horizonte: os prédios ao longe até 3,5 / 6 / 9 km
    if (farRef) farRef.boxReach = [3500, 6000, 9000][light];
  };
  let farRef: FarLayer | null = null;
  let facadesRef: FacadeLayer | null = null;
  let peopleRef: People | null = null;
  let crowdOff: Crowd | null = null;
  /** O tempo do clipe do jogador (s), acumulado ao ritmo dele. */
  let playerAnim = 0;
  applyQuality();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 5000);
  const resize = () => {
    const w = innerWidth,
      h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5) * settings.scale);
    renderer.setSize(w, h, false);
    const db = renderer.getDrawingBufferSize(new THREE.Vector2());
    post.setSize(db.x, db.y);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener('resize', () => {
    resize();
    if (mode === 'map') bigMap.resize();
  });

  // materiais e peças partilhadas
  shared.atlas.value = createAtlas(renderer);
  leafUniform.value = leafTexture(renderer);
  carShared.plates.value = plateTexture(city.plates);
  adShared.signs.value = signAtlas(city.shops);
  adShared.graffiti.value = graffitiAtlas();
  adShared.ads.value = adAtlas(city.ads);
  // as texturas fotográficas (Poly Haven, CC0): 1024 px no alto e no ultra, 512 nos outros
  {
    const big = settings.quality === 'alto' || settings.quality === 'ultra';
    const photos = await loadPhotoTextures(`${import.meta.env.BASE_URL}cidade/tex/`, big ? 1024 : 512, Math.min(big ? 16 : 4, renderer.capabilities.getMaxAnisotropy()));
    shared.texC.value = photos.color;
    shared.texN.value = photos.data;
  }
  const prop = propMaterial();
  prop.name = 'prop';
  const dynamicProp = propMaterial({ dynamic: true });
  const kit: Kit = {
    building: buildingMaterial(),
    terrain: terrainMaterial(),
    water: waterMaterial({ wet: true }),
    stream: waterMaterial({ stream: true }),
    road: roadMaterial(),
    prop,
    sway: propMaterial({ sway: true }),
    tree: treeMaterial(),
    treeDepth: treeDepthMaterial(),
    trees: SPECIES.map(f => [f('near'), f('far')] as [THREE.BufferGeometry, THREE.BufferGeometry]),
    treeSpecies: [city.trees?.broad ?? [0], city.trees?.conifer ?? [1], city.trees?.palm ?? [2], city.trees?.shrub ?? [13]],
    grass: grassPatch(),
    lamp: streetLamp(),
    wallLamp: wallLantern(),
    street: [bollard(), litterBin(), bench(), trafficLight(), busShelter(), mupi(), stopSign(), yieldSign(), guideGreen(), guideBlue(), vendorStall(), modernLamp()],
    details: [balcony(), chimney(), aircon(), antenna(), tank(), awning(), signBoard(), billboard(), rebar(), dormer(), solar(), pool(), pylon(), pole(), crane(), ship(), transformer(), graffitiQuad(), chainFence(), railingFence(), guardRail(), hedge(), pitchQuad(), motorBoat(), sailBoat(), beachUmbrella()],
    propTinted: Object.assign(propMaterial(), { name: 'prop-cor' }),
    signMat: Object.assign(adMaterial(0), { name: 'sign' }),
    graffitiMat: Object.assign(adMaterial(2), { name: 'graffiti', side: THREE.FrontSide }),
    adMat: Object.assign(adMaterial(1), { name: 'ad' }),
    car: carWholeGeometry(),
    carMat: carMaterial({ instanced: true })
  };
  kit.building.name = 'building';
  // a pré-passagem já escreveu a profundidade destes: sem escrever de novo, a placa pode testar a profundidade
  // antes do shader (mesmo com discard) e o que está tapado não é sombreado
  kit.building.depthWrite = false;
  kit.terrain.depthWrite = false;
  kit.terrain.name = 'terrain';
  kit.road.name = 'road';
  const sky = new Sky(scene);
  // o tempo (sol, nublado, chuva) e a chuva a cair
  const weather = new Weather(city.weather?.rain ?? 0.25);
  const rainFx = new Rain(scene);

  // os dados da escala
  const base = `${import.meta.env.BASE_URL}${city.data}/`;
  const manifest = (await (await fetch(`${base}manifest.json`)).json()) as Manifest;
  setOrigin(manifest.origin.lon, manifest.origin.lat);
  // os passeios da cidade (o desenho de cada lugar)
  shared.walkStyle.value = city.walk?.style === 'granito' ? 1 : 0;
  shared.cycleYellow.value = city.walk?.cycleYellow ? 1 : 0;
  if (typeof city.seaBeaches === 'object') shared.seaBeachX.value = project(city.seaBeaches.westOf, manifest.origin.lat)[0];
  (city.walk?.waves ?? []).slice(0, 4).forEach(([lon, lat, r], i) => {
    const [x, z] = project(lon, lat);
    shared.waveZones.value[i].set(x, z, r);
  });
  const overview = decodeOverview(await fetchBinary(`${base}map.bin`));
  // a água rasa junto às praias (o turquesa sobre a areia)
  buildShallow(overview);
  const mapImg = paintOverview(overview);
  const ground = new Ground();
  // o horizonte (o mapa inteiro em pouca resolução, para lá dos blocos carregados)
  const far = manifest.far ? new FarLayer(decodeFar(await fetchBinary(`${base}far.bin`)), manifest.range) : null;
  if (far) {
    scene.add(far.group);
    farRef = far;
    applyQuality();
  }
  const streamer = new Streamer(base, manifest, scene, kit, ground);
  streamer.radius = settings.range;
  const applyRange = () => {
    streamer.radius = settings.range;
    // o mundo carregado acaba a (raio + ½) blocos: sem o horizonte, o ar fecha antes disso; com ele, vê-se
    // até à borda do mapa (com a neblina da distância, que rareia com a altura: os morros recortam-se no céu)
    const edge = (settings.range + 0.5) * CHUNK;
    if (far) {
      shared.worldFade.value.set(1e7, 2e7);
      shared.fogDensity.value = 0.00016;
      camera.far = 26000;
      // o plano de água até ao horizonte (o mar e a baía para lá dos blocos)
      sky.water.scale.set(52000 / 9000, 1, 52000 / 9000);
    } else {
      shared.worldFade.value.set(edge * 0.62, edge * 0.97);
      shared.fogDensity.value = 0.00045;
      camera.far = edge + 200;
    }
    camera.updateProjectionMatrix();
    // as árvores de longe só até onde o ar fecha o mundo (para lá disso não se veem)
    for (let k = 0; k < 3; k++) instancesRef?.layers.get(`tree${k}`)?.[2]?.setFar(edge);
    instancesRef?.touch();
  };
  applyRange();

  // o jogador
  const model = person(dynamicProp, [0.16, 0.3, 0.55], [0.18, 0.18, 0.22]);
  model.root.traverse(o => o.layers.enable(CAST));
  scene.add(model.root);
  const walker = new Walker(model);
  let car: Car | null = null;
  let driving = false;
  let waterTime = 0;
  const input = new Input(canvas);
  const chase = new ChaseCamera(camera);
  chase.sensitivity = settings.sens;
  const sound = new Sound();
  sound.volume = settings.volume;
  const minimap = new Minimap($<HTMLCanvasElement>('minimap'), mapImg, overview);
  const bigMap = new BigMap($<HTMLCanvasElement>('bigmap'), mapImg, overview, manifest);

  let mode: Mode = 'menu';
  const warmShaders = async (): Promise<void> => {
    const check = new URLSearchParams(location.search).has('shaders');
    const gl = renderer.getContext();
    const ext = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
    if (check || !ext) return;
    renderer.debug.checkShaderErrors = false;
    // uma cópia mínima de cada objeto da cena (o mesmo tipo: instâncias, cor por instância) e os materiais dos blocos
    // (os prédios, o chão, as ruas, a água: malhas simples que só chegam com os blocos)
    const warm = new THREE.Scene();
    warm.fog = scene.fog;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
    const seen = new Set<string>();
    const add = (mat: THREE.Material, inst: boolean, color: boolean) => {
      const key = `${mat.uuid}:${inst}:${color}`;
      if (seen.has(key)) return;
      seen.add(key);
      if (inst) {
        const im = new THREE.InstancedMesh(geo, mat, 1);
        if (color) im.setColorAt(0, new THREE.Color(1, 1, 1));
        warm.add(im);
      } else warm.add(new THREE.Mesh(geo, mat));
    };
    scene.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.material) return;
      const inst = (o as THREE.InstancedMesh).isInstancedMesh === true;
      const color = inst && !!(o as THREE.InstancedMesh).instanceColor;
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) add(mat, inst, color);
      const dm = o.userData.depthMat as THREE.Material | undefined;
      if (dm) add(dm, inst, false);
    });
    for (const v of Object.values(kit)) if (v instanceof THREE.Material) add(v, false, false);
    for (const v of [mallMaterial, mallIndoor]) add(v, false, false);
    // (as passagens de profundidade: a sombra comum e a pré-passagem, com e sem instâncias)
    for (const v of [shadows.depthMaterial, prepassMaterial]) (add(v, false, false), add(v, true, false));
    // o three lê os uniformes de cada programa logo a seguir a ligá-lo, e isso espera pela compilação: durante o
    // aquecimento a contagem dos uniformes dá 0 (não espera); estes programas ficam sem uniformes e deitam-se fora no
    // fim, mas a compilação deles fica na cache do navegador e os de verdade, com a mesma fonte, saem logo
    const P = gl as WebGL2RenderingContext;
    const realGet = P.getProgramParameter.bind(P);
    P.getProgramParameter = ((p: WebGLProgram, pname: number) => (pname === P.ACTIVE_UNIFORMS || pname === P.ACTIVE_ATTRIBUTES ? 0 : realGet(p, pname))) as typeof P.getProgramParameter;
    try {
      renderer.compile(warm, camera);
    } finally {
      P.getProgramParameter = realGet as typeof P.getProgramParameter;
    }
    const label = $('goPlay').querySelector('small');
    const old = label?.textContent ?? '';
    const btn = $<HTMLButtonElement>('goPlay');
    btn.disabled = true;
    const progs = (renderer.info as unknown as { programs: { program: WebGLProgram }[] }).programs ?? [];
    const t0 = performance.now();
    for (;;) {
      const done = progs.filter(p => gl.getProgramParameter(p.program, ext.COMPLETION_STATUS_KHR)).length;
      if (label) label.textContent = t('A preparar os gráficos… {n} de {total}', { n: done, total: progs.length });
      if (done >= progs.length || performance.now() - t0 > 60000) break;
      await new Promise(r => setTimeout(r, 50));
    }
    if (label) label.textContent = old;
    btn.disabled = false;
    // (os programas do aquecimento sem uniformes: fora; os materiais voltam a compilar-se no primeiro uso, da cache)
    const mats = new Set<THREE.Material>();
    warm.traverse(o => {
      const m = o as THREE.Mesh;
      if (m.isMesh) mats.add(m.material as THREE.Material);
    });
    for (const m of mats) m.dispose();
  };
  let travelTarget: { x: number; z: number; feet: number; yaw: number; name: string; withCar?: boolean } | null = null;
  let clock = 0;
  sky.hour = city.hour ?? 10.5;

  /* ---------------------------------------------------------------- carros */

  const playerCarMat = carMaterial({ dynamic: true });
  const playerBody = carBodyGeometry(),
    playerWheel = carWheelGeometry();
  const newCar = (color: THREE.Color): Car => {
    playerCarMat.uniforms.paint.value.copy(color);
    const body = new THREE.Mesh(playerBody, playerCarMat);
    const wheels: THREE.Object3D[] = [];
    for (const [x, z] of WHEEL_SPOTS) {
      const pivot = new THREE.Object3D();
      pivot.position.set(x, WHEEL_Y, z);
      const w = new THREE.Mesh(playerWheel, playerCarMat);
      // as rodas da esquerda ficam espelhadas (a jante para fora)
      if (x < 0) w.scale.x = -1;
      pivot.add(w);
      wheels.push(pivot);
    }
    const c = new Car(body, wheels, color);
    c.group.traverse(o => o.layers.enable(CAST));
    scene.add(c.group);
    return c;
  };
  const dropCar = (c: Car) => {
    // a geometria do carro do jogador é partilhada: não se apaga
    scene.remove(c.group);
  };
  /** O carro mais perto do jogador (estacionado ou o último que conduziu), até 3,5 m. */
  const nearestCar = (): { parked?: Parked; view?: ChunkView; own?: Car } | null => {
    const p = walker.pos;
    let best: { parked?: Parked; view?: ChunkView; own?: Car } | null = null,
      bestD = 3.5;
    if (car && !car.inWater) {
      const d = Math.hypot(car.pos.x - p.x, car.pos.z - p.z);
      if (d < bestD && Math.abs(car.pos.y - p.y) < 2) (best = { own: car }), (bestD = d);
    }
    for (const [dx, dz] of [
      [0, 0],
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1]
    ]) {
      const view = streamer.viewAt(p.x + dx * 6, p.z + dz * 6);
      if (!view) continue;
      for (const pk of view.parked) {
        if (pk.taken) continue;
        const d = Math.hypot(pk.x - p.x, pk.z - p.z);
        if (d < bestD && Math.abs(pk.y - p.y) < 2) (best = { parked: pk, view }), (bestD = d);
      }
    }
    // (e os do estacionamento do shopping)
    for (const pk of mallView?.parked ?? []) {
      if (pk.taken) continue;
      const d = Math.hypot(pk.x - p.x, pk.z - p.z);
      if (d < bestD && Math.abs(pk.y - p.y) < 2) (best = { parked: pk, view: mallView! }), (bestD = d);
    }
    return best;
  };
  // a entrada no carro: o jogador anda até à porta do condutor (à esquerda) e senta-se ao volante; só depois conduz
  // (antes desaparecia para dentro do carro). Os testes entram de uma vez (instant).
  let boarding: { t: number; walk: number; x0: number; y0: number; z0: number } | null = null;
  const BOARD_SIT = 0.7;
  const carLocal = (c: Car, lx: number, lz: number): [number, number] => [c.pos.x + lx * Math.cos(c.yaw) + lz * Math.sin(c.yaw), c.pos.z - lx * Math.sin(c.yaw) + lz * Math.cos(c.yaw)];
  const enterCar = (instant = false) => {
    const near = nearestCar();
    if (!near) return;
    if (near.parked && near.view) {
      if (car) dropCar(car);
      if (mallCovered?.set.has(near.parked)) (near.parked.taken = true), ((mallCovered.g5.has(near.parked) ? mallCovered.alive5 : mallCovered.alive)[near.parked.index] = 0);
      else takeParked(near.view, near.parked);
      instances.touch();
      car = newCar(near.parked.color);
      car.place(near.parked.x, near.parked.y, near.parked.z, near.parked.yaw);
    }
    waterTime = 0;
    if (!instant && car && people.crowd?.has(0, 'sentado')) {
      const [dx, dz] = carLocal(car, -1.05, -0.15);
      boarding = { t: 0, walk: Math.max(0.3, Math.min(1.8, Math.hypot(dx - walker.pos.x, dz - walker.pos.z) / 1.6)), x0: walker.pos.x, y0: walker.pos.y, z0: walker.pos.z };
      return;
    }
    driving = true;
    model.root.visible = false;
  };
  /** A pose do jogador a entrar no carro (para a multidão), ou null; acaba a entrada quando o tempo chega ao fim. */
  const boardPose = (dt: number): { x: number; y: number; z: number; yaw: number; clip: string; rate: number } | null => {
    if (!boarding || !car) return (boarding = null);
    const b = boarding;
    b.t += dt;
    const [dx, dz] = carLocal(car, -1.05, -0.15);
    const [sx, sz] = carLocal(car, -0.38, -0.1);
    const sm = (u: number) => u * u * (3 - 2 * u);
    if (b.t < b.walk) {
      const u = sm(b.t / b.walk);
      return { x: b.x0 + (dx - b.x0) * u, y: b.y0 + (car.pos.y - b.y0) * u, z: b.z0 + (dz - b.z0) * u, yaw: Math.atan2(dx - b.x0, dz - b.z0), clip: 'andar', rate: Math.hypot(dx - b.x0, dz - b.z0) / b.walk / 1.3 };
    }
    const u = Math.min(1, (b.t - b.walk) / BOARD_SIT);
    if (u >= 1) {
      boarding = null;
      driving = true;
      model.root.visible = false;
      return null;
    }
    // vira-se para a frente do carro (o carro olha para -z) enquanto se senta e desliza para o banco
    const k = sm(u);
    return { x: dx + (sx - dx) * k, y: car.pos.y + 0.1 * k, z: dz + (sz - dz) * k, yaw: car.yaw + Math.PI, clip: 'sentado', rate: 1 };
  };
  const leaveCar = (swimming = false) => {
    if (!car) return;
    driving = false;
    const rx = Math.cos(car.yaw),
      rz = -Math.sin(car.yaw);
    let x = car.pos.x - rx * 1.6,
      z = car.pos.z - rz * 1.6;
    if (!swimming && ground.push(x, z, 0.4, car.pos.y + 0.3, car.pos.y + 1.7)) {
      x = car.pos.x + rx * 1.6;
      z = car.pos.z + rz * 1.6;
    }
    const y = swimming ? car.pos.y : (ground.surface(x, z, car.pos.y + 0.5)?.y ?? car.pos.y);
    walker.place(x, y, z, car.yaw);
    model.root.visible = true;
    sound.engine(false, 0, 0);
    sound.horn(false);
  };

  /** O ponto mais perto numa via de carros (do grafo dos blocos carregados) e a direção dela. */
  const nearestRoad = (x: number, z: number, max: number): { x: number; z: number; dx: number; dz: number } | null => {
    let best: { x: number; z: number; dx: number; dz: number } | null = null,
      bd = max;
    for (const slot of streamer.slots.values()) {
      const v = slot.view;
      const g = v?.graph;
      if (!v || !g) continue;
      const [ox, oz] = v.origin;
      for (let e = 0; e < g.edges.length / 2; e++) {
        const cls = g.info[e * 4];
        if (cls > 6) continue;
        const a = g.edges[e * 2],
          b = g.edges[e * 2 + 1];
        const ax = g.nodes[a * 3] + ox,
          az = g.nodes[a * 3 + 2] + oz,
          bx = g.nodes[b * 3] + ox,
          bz = g.nodes[b * 3 + 2] + oz;
        const vx = bx - ax,
          vz = bz - az;
        const l2 = vx * vx + vz * vz;
        if (l2 < 1) continue;
        const t = Math.max(0.1, Math.min(0.9, ((x - ax) * vx + (z - az) * vz) / l2));
        const px = ax + vx * t,
          pz = az + vz * t;
        const d = Math.hypot(px - x, pz - z);
        if (d < bd) {
          const l = Math.sqrt(l2);
          bd = d;
          best = { x: px, z: pz, dx: vx / l, dz: vz / l };
        }
      }
    }
    return best;
  };

  /* ---------------------------------------------------------------- viagens */

  const travel = (x: number, z: number, feet: number, name: string, yaw = 0, withCar = false) => {
    if (driving) leaveCar();
    travelTarget = { x, z, feet, yaw, name, withCar };
    mode = 'travel';
    $('travelTitle').textContent = t('A caminho: {lugar}', { lugar: name });
    $('travel').hidden = false;
    $('hud').hidden = true;
    $('mapPanel').hidden = true;
    $('menu').hidden = true;
    input.release();
  };
  const arrive = () => {
    const tt = travelTarget!;
    const s = ground.surface(tt.x, tt.z, tt.feet);
    walker.place(tt.x, (s?.y ?? 0) + 0.05, tt.z, tt.yaw);
    chase.yaw = tt.yaw;
    chase.pitch = -0.2;
    chase.snap();
    model.root.visible = true;
    travelTarget = null;
    post.resetHistory();
    post.resetExposure();
    // o carro da demonstração: estacionado ao lado de quem chega
    if (tt.withCar) {
      if (car) dropCar(car);
      car = newCar(new THREE.Color(0x8a0f14));
      // no meio da faixa da via de carros mais perto, virado no sentido dela que mais se parece com o pedido
      const road = nearestRoad(tt.x, tt.z, 60);
      let cx = tt.x,
        cz = tt.z,
        yaw = tt.yaw;
      if (road) {
        cx = road.x;
        cz = road.z;
        const a1 = Math.atan2(-road.dx, -road.dz),
          a2 = Math.atan2(road.dx, road.dz);
        const diff = (a: number) => Math.abs(Math.atan2(Math.sin(a - tt.yaw), Math.cos(a - tt.yaw)));
        yaw = diff(a1) < diff(a2) ? a1 : a2;
        // a faixa da direita
        const fx = -Math.sin(yaw),
          fz = -Math.cos(yaw);
        cx += -fz * 1.6;
        cz += fx * 1.6;
        tt.yaw = yaw;
      }
      car.place(cx, ground.surface(cx, cz, (s?.y ?? 0) + 3)?.y ?? s?.y ?? 0, cz, yaw);
      // como no GTA: começa-se ao volante
      driving = true;
      model.root.visible = false;
      chase.yaw = tt.yaw;
      chase.pitch = -0.13;
      chase.snap();
    }
    $('travel').hidden = true;
    startPlay();
  };
  const startPlay = () => {
    mode = 'play';
    $('hud').hidden = false;
    $('menu').hidden = true;
    input.enabled = true;
    sound.start();
    canvas.requestPointerLock?.();
  };
  const openMenu = () => {
    mode = 'menu';
    input.enabled = false;
    input.release();
    sound.engine(false, 0, 0);
    sound.horn(false);
    $('menu').hidden = false;
    $('hud').hidden = true;
    $('goPlayLabel').textContent = city.text.back;
  };
  const openMap = () => {
    mode = 'map';
    input.enabled = false;
    input.release();
    sound.engine(false, 0, 0);
    $('mapPanel').hidden = false;
    const me = driving && car ? car : walker;
    bigMap.open({ x: me.pos.x, z: me.pos.z, yaw: me.yaw, driving });
    updateReal(me.pos.x, me.pos.z);
  };
  // comparar com o mundo real: o sítio onde se está, noutros mapas e fotos (abrem noutro separador; nada deles entra
  // no jogo), virados para onde olha a câmara
  const REAL: [string, (lat: string, lon: string, hdg: number) => string][] = [
    ['Google Maps', (la, lo) => `https://www.google.com/maps/@?api=1&map_action=map&center=${la},${lo}&zoom=19&basemap=satellite`],
    ['Street View', (la, lo, h) => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${la},${lo}&heading=${h}`],
    ['Google Earth', (la, lo, h) => `https://earth.google.com/web/@${la},${lo},60a,350d,35y,${h}h,65t,0r`],
    ['Mapillary', (la, lo) => `https://www.mapillary.com/app/?lat=${la}&lng=${lo}&z=18`],
    ['OpenStreetMap', (la, lo) => `https://www.openstreetmap.org/?mlat=${la}&mlon=${lo}#map=19/${la}/${lo}`],
    ['Bing Maps', (la, lo) => `https://www.bing.com/maps?cp=${la}~${lo}&lvl=19&style=a`],
    ['Apple Maps', (la, lo) => `https://maps.apple.com/?ll=${la},${lo}&z=19&t=k`]
  ];
  const realBox = document.createElement('div');
  realBox.className = 'realLinks';
  const realTitle = document.createElement('h3');
  realTitle.textContent = t('Comparar com o mundo real');
  const realNote = document.createElement('p');
  realNote.className = 'muted small';
  realNote.textContent = t('Abre este sítio noutro separador, virado para onde olha a câmara.');
  const realLinks = REAL.map(([name]) => {
    const a = document.createElement('a');
    a.className = 'btn alt sm';
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = name;
    return a;
  });
  const realGrid = document.createElement('div');
  realGrid.className = 'realGrid';
  realGrid.append(...realLinks);
  realBox.append(realTitle, realNote, realGrid);
  // no alto do painel (a lista dos lugares é comprida)
  $('mapClose').parentElement!.prepend(realBox);
  const updateReal = (x: number, z: number) => {
    const [lon, lat] = unproject(x, z);
    const d = camera.getWorldDirection(new THREE.Vector3());
    const hdg = Math.round(((Math.atan2(d.x, -d.z) * 180) / Math.PI + 360) % 360);
    REAL.forEach(([, f], i) => (realLinks[i].href = f(lat.toFixed(6), lon.toFixed(6), hdg)));
  };
  const closeMap = () => {
    $('mapPanel').hidden = true;
    startPlay();
  };
  bigMap.onTravel = (x, z) => travel(x, z, Infinity, t('um sítio no mapa'));

  /* ---------------------------------------------------------------- menus */

  // o lugar de partida destacado da cidade (começa de carro)
  {
    const { id, name, x, z, y } = city.start;
    manifest.places = [{ id, name, x, z, y }, ...manifest.places.filter(p => p.id !== id)];
  }
  const placeById = new Map(manifest.places.map(p => [p.id, p]));
  const startSel = $<HTMLSelectElement>('startAt');
  const list = $('placeList');
  for (const p of manifest.places) {
    const o = document.createElement('option');
    o.value = p.id;
    o.textContent = p.name;
    startSel.appendChild(o);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn alt sm';
    b.textContent = p.name;
    b.addEventListener('click', () => travel(p.x, p.z, p.y + 1, p.name));
    list.appendChild(b);
  }
  if (placeById.has(settings.start)) startSel.value = settings.start;
  startSel.addEventListener('change', () => {
    settings.start = startSel.value;
    saveSettings(settings);
  });
  let started = false;
  $('goPlay').addEventListener('click', () => {
    sound.start();
    if (started) return startPlay();
    started = true;
    const p = placeById.get(startSel.value) ?? manifest.places[0];
    travel(p.x, p.z, p.y + 1, p.name, p.id === city.start.id ? city.start.yaw : Math.PI * 0.15, p.id === city.start.id);
  });
  $('goHelp').addEventListener('click', () => ($('help').hidden = false));
  $('helpClose').addEventListener('click', () => ($('help').hidden = true));
  $('goSettings').addEventListener('click', () => ($('settings').hidden = false));
  $('settingsClose').addEventListener('click', () => ($('settings').hidden = true));
  $('mapClose').addEventListener('click', closeMap);
  $('clickToPlay').addEventListener('click', () => canvas.requestPointerLock?.());
  const vol = $<HTMLInputElement>('optVolume'),
    range = $<HTMLSelectElement>('optRange'),
    scale = $<HTMLSelectElement>('optScale'),
    sens = $<HTMLInputElement>('optSens'),
    fps = $<HTMLInputElement>('optFps'),
    quality = $<HTMLSelectElement>('optQuality');
  // o translatePage não mexe nos <select>: as opções traduzem-se aqui
  for (const o of document.querySelectorAll<HTMLOptionElement>('#settings option')) o.textContent = t(o.textContent || '');
  quality.value = settings.quality;
  quality.addEventListener('change', () => {
    settings.quality = quality.value as typeof settings.quality;
    applyQuality();
    saveSettings(settings);
  });
  vol.value = String(Math.round(settings.volume * 100));
  range.value = String(settings.range);
  scale.value = String(settings.scale);
  sens.value = String(Math.round(settings.sens * 100));
  fps.checked = settings.fps;
  $('fps').hidden = !settings.fps;
  vol.addEventListener('input', () => {
    settings.volume = Number(vol.value) / 100;
    sound.setVolume(settings.volume);
    saveSettings(settings);
  });
  range.addEventListener('change', () => {
    settings.range = Number(range.value);
    applyRange();
    saveSettings(settings);
  });
  scale.addEventListener('change', () => {
    settings.scale = Number(scale.value);
    resize();
    saveSettings(settings);
  });
  sens.addEventListener('input', () => {
    settings.sens = Number(sens.value) / 100;
    chase.sensitivity = settings.sens;
    saveSettings(settings);
  });
  fps.addEventListener('change', () => {
    settings.fps = fps.checked;
    $('fps').hidden = !settings.fps;
    saveSettings(settings);
  });
  document.addEventListener('pointerlockchange', () => {
    $('clickToPlay').hidden = !(mode === 'play' && document.pointerLockElement !== canvas);
  });

  /* ---------------------------------------------------------------- o ciclo */

  // fundo do menu: a câmara roda devagar sobre o lugar de partida
  const menuSpot = placeById.get(startSel.value) ?? manifest.places[0];
  let menuAngle = 0.6;
  const where = $('where'),
    hint = $('hint'),
    clockEl = $('clock'),
    speedo = $('speedo'),
    speedEl = $('speed'),
    fpsEl = $('fps');
  let lastWhere = '';
  let frames = 0,
    fpsTime = 0;
  let stepTime = 0;
  const placeName = (x: number, z: number): string => {
    let best = '',
      bestD = 220;
    for (const p of manifest.places) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bestD) (best = p.name), (bestD = d);
    }
    if (best) return best;
    bestD = Infinity;
    for (const a of manifest.areas) {
      const d = Math.hypot(a.x - x, a.z - z);
      if (d < bestD) (best = a.name), (bestD = d);
    }
    return best;
  };

  // o trânsito e os transportes (malhas em instâncias; o carro e os veículos têm materiais próprios por
  // causa da cor por instância)
  const trafficCarMat = carMaterial({ instanced: true, dynamic: true });
  const fleet = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, color: number) => {
    const im = new THREE.InstancedMesh(geo, mat, n);
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) im.setColorAt(i, c);
    scene.add(im);
    return im;
  };
  const traffic = new Traffic({
    car: fleet(carWholeGeometry(), trafficCarMat, Math.max(64, (city.trafficCars ?? 60) + 4), 0xffffff),
    bus: fleet(busModel(), Object.assign(busMaterial(), { name: 'bus' }), 6, 0x1c5a9a),
    metroNose: fleet(railGeometry(RAIL.metroCab), Object.assign(railMaterial(RAIL.metroCab), { name: 'carril' }), 12, city.rail?.metro ?? 0xf2b200),
    metroMid: fleet(railGeometry(RAIL.metro), Object.assign(railMaterial(RAIL.metro), { name: 'carril' }), 18, city.rail?.metro ?? 0xf2b200),
    tram: fleet(railGeometry(RAIL.heritage), Object.assign(railMaterial(RAIL.heritage), { name: 'carril' }), 5, 0x5e0f12),
    bonde: fleet(railGeometry(RAIL.bonde), Object.assign(railMaterial(RAIL.bonde), { name: 'carril' }), 3, 0xe0b010),
    vltNose: fleet(railGeometry(RAIL.metroCab), Object.assign(railMaterial(RAIL.metroCab), { name: 'carril' }), 12, city.rail?.tram ?? 0xffffff),
    vltMid: fleet(railGeometry(RAIL.metro), Object.assign(railMaterial(RAIL.metro), { name: 'carril' }), 12, city.rail?.tram ?? 0xffffff),
    trainCab: fleet(railGeometry(RAIL.trainCab), Object.assign(railMaterial(RAIL.trainCab), { name: 'carril' }), 8, city.rail?.train ?? 0xc8102e),
    trainMid: fleet(railGeometry(RAIL.train), Object.assign(railMaterial(RAIL.train), { name: 'carril' }), 4, city.rail?.train ?? 0xc8102e),
    subwayCab: fleet(railGeometry(RAIL.subwayCab), Object.assign(railMaterial(RAIL.subwayCab), { name: 'carril' }), 8, city.rail?.metro ?? 0xe86a1c),
    subwayMid: fleet(railGeometry(RAIL.subway), Object.assign(railMaterial(RAIL.subway), { name: 'carril' }), 8, city.rail?.metro ?? 0xe86a1c)
  });
  traffic.modernTram = !!city.rail?.modernTram;
  traffic.maxCars = city.trafficCars ?? 60;
  // as camadas globais de instâncias (uma malha por tipo para o mundo todo) e até onde cada uma se vê
  const instances = new Instances(scene);
  const registered = new Map<string, ChunkView>();
  kit.trees.forEach(([nearGeo, farGeo], k) => {
    instances.define(`tree${k}`, nearGeo, kit.tree, { far: 170, depthMat: kit.treeDepth });
    // as de longe: até 420 m projetam sombra (só na cascata de longe); mais longe, não
    instances.define(`tree${k}`, farGeo, kit.tree, { near: 170, far: 420, depthMat: kit.treeDepth, cascades: 0b100 });
    // ao longe, metade das árvores chega (a mata fecha-se na mesma, e o ar esbate-a)
    instances.define(`tree${k}`, farGeo, kit.tree, { near: 420, far: (settings.range + 0.5) * CHUNK, cast: false, thin: [650, 0.5] });
  });
  instancesRef = instances;
  applyQuality();
  const DETAIL_REACH = [220, 420, 300, 300, 300, 200, 200, 650, 160, 500, 450, 500, 1600, 450, 1600, 2500, 250, 140, 160, 150, 260, 320, 900, 600, 700, 400];
  const pitchMat = Object.assign(pitchMaterial(), { name: 'campo' });
  kit.details.forEach((geo, k) => {
    const tinted = k === DETAIL.awning || k === DETAIL.tank || k === DETAIL.railing || k === DETAIL.umbrella;
    const mat = k === DETAIL.pitch ? pitchMat : k === DETAIL.sign ? kit.signMat : k === DETAIL.graffiti ? kit.graffitiMat : k === DETAIL.billboard ? kit.adMat : tinted ? kit.propTinted : kit.prop;
    // varandas, letreiros, toldos e cercas: sombra só nas duas cascatas de perto
    const nearOnly = k === DETAIL.balcony || k === DETAIL.sign || k === DETAIL.awning || k === DETAIL.aircon || k === DETAIL.antenna || k === DETAIL.rebar || k === DETAIL.fence || k === DETAIL.railing || k === DETAIL.guardRail;
    instances.define(`detail${k}`, geo, mat, { far: DETAIL_REACH[k], colored: tinted, cascades: nearOnly ? 0b011 : undefined, ...(k === DETAIL.pitch ? { cast: false } : {}) });
  });
  // a malha das redes de arame (o mesmo painel, outro material; não faz sombra)
  instances.define(`detail${DETAIL.fence}`, chainMesh(), Object.assign(fenceMeshMaterial(), { name: 'rede' }), { far: DETAIL_REACH[DETAIL.fence], cast: false });
  const STREET_REACH = [600, 350, 160, 160, 200, 400, 300, 250, 220, 220, 450, 450, 200, 600];
  [kit.lamp, kit.wallLamp, ...kit.street].forEach((geo, k) =>
    instances.define(`street${k}`, geo, k === 7 ? kit.adMat : kit.prop, { far: STREET_REACH[k], cast: k !== 2 && k !== 3, cascades: 0b011 })
  );
  instances.define('parked', kit.car, kit.carMat, { far: 90, colored: true, cascades: 0b011 });
  // o capim nas células de relva, só perto (não faz sombra)
  instances.define('grass', kit.grass, kit.prop, { far: 45, cast: false });
  instances.define('parked', carWholeGeometry(true), kit.carMat, { near: 90, far: 350, colored: true, cast: false });
  // os carros dos pisos cobertos do shopping: sem sombra (debaixo das lajes o sol não chega), só de perto e só quando a
  // câmara está no piso deles (as lajes tapam; desenhados de qualquer sítio custavam 3 ms lá dentro)
  instances.define('parkedIn', kit.car, kit.carMat, { far: 40, colored: true, cast: false });
  instances.define('parkedIn', carWholeGeometry(true), kit.carMat, { near: 40, far: 140, colored: true, cast: false });
  // os peões nos passeios
  const people = new People(scene, personGeometry(), Object.assign(peopleMaterial(), { name: 'people' }), peopleDepthMaterial(), (x, z, feet) => ground.height(x, z, feet));
  people.builtNear = (x, z) => ground.builtNear(x, z, 35);
  // as pessoas modeladas (pipeline/pessoas), da pasta do jogo; até chegarem (ou sem elas), o corpo simples
  void Crowd.load(scene, `${import.meta.env.BASE_URL}${city.data.split('/')[0]}/pessoas`).then(c => {
    if (c && c.count) people.crowd = c;
  });
  // as fachadas em relevo (molduras, peitoris, lojas, varandas): perto da câmara
  const facades = new FacadeLayer(scene, facadeKits(), Object.assign(facadeMaterial(), { name: 'facade' }), facadeDepthMaterial());
  facadesRef = facades;
  peopleRef = people;
  applyQuality();
  // interiores: as lojas com letreiro e o átrio da estação abrem-se quando se chega perto a pé
  const interiors = new Interiors(scene, ground, propMaterial({ indoor: true }), panelMaterial(), city);
  // os monumentos com modelo próprio (o Cristo Redentor): sempre na cena, veem-se de longe
  for (const s of manifest.landmarks?.statues ?? []) {
    const geo = monumentGeometry(s.kind);
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, kit.prop);
    mesh.name = s.kind;
    mesh.position.set(s.x, s.y, s.z);
    // o modelo olha para +z; o rumo é da bússola (0 = norte = -z, 90 = leste = +x)
    mesh.rotation.y = Math.PI - (s.heading * Math.PI) / 180;
    mesh.frustumCulled = false;
    mesh.layers.enable(CAST);
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
  }
  // os teleféricos (o bondinho do Pão de Açúcar)
  const cables = (manifest.landmarks?.cables ?? []).map(c => {
    const cc = new CableCar(c.a, c.b, kit.prop, dynamicProp);
    cc.group.traverse(o => o.layers.enable(CAST));
    scene.add(cc.group);
    return cc;
  });
  let debugCam: number[] | null = null;
  let luizMesh: THREE.Mesh | null = null;
  // o shopping com modelo próprio (a PoC de auditoria/POC-BOULEVARD.md)
  let mall: Mall | null = null;
  // os carros estacionados do shopping: uma vista à parte com a camada 'parked' (como a de um bloco), para se desenharem
  // e se poderem levar como os da rua
  let mallView: ChunkView | null = null;
  // os carros dos pisos cobertos (a camada 'parkedIn', com a lista alive dela)
  let mallCovered: { set: Set<Parked>; alive: Uint8Array; alive5: Uint8Array; g5: Set<Parked>; sources: Record<'out' | 'g4' | 'g5', Source>; state: string } | null = null;
  // as luzes de noite do shopping (os projetores das fachadas e os postes do terraço), como as dos candeeiros
  let mallLights: Float32Array | null = null;
  // (para medir: as plantas do shopping e se a gente de lá dentro se desenha; __invicta.mallShow)
  const mallExtras: THREE.Object3D[] = [];
  let mallPeopleOn = true,
    mallCarsOn = true;
  const mallMaterial = propMaterial(),
    mallIndoor = propMaterial({ indoor: true, mall: true });
  const lampPick: [number, number, number, number][] = [];
  // a luz de todos os candeeiros perto no chão (as ruas acesas ao longe)
  const lampMap = new LampMap();
  let last = performance.now();
  // tempos de cada fase (média móvel, ms), para os testes de desempenho
  const timing = { update: 0, shadows: 0, post: 0 };
  let frameCalls = 0,
    frameTris = 0;
  const lap = (k: keyof typeof timing, t0: number) => {
    const t = performance.now();
    timing[k] += (t - t0 - timing[k]) * 0.05;
    return t;
  };
  const frame = (now: number) => {
    let t0 = performance.now();
    requestAnimationFrame(frame);
    // até 0,1 s por quadro (abaixo de 10 q/s o jogo abranda); a física anda em passos de 25 ms no máximo
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    clock += dt;
    if (mode !== 'menu') {
      sky.hour = (sky.hour + dt / 60) % 24; // um minuto do jogo por segundo
      weather.update(dt);
    }
    rainFx.update();
    sound.rain(weather.rain, driving);
    {
      const me = driving && car ? car.pos : walker.pos;
      sound.mall(mall?.holds(me.x, me.y, me.z) ? 1 : 0);
    }
    if (mode === 'menu') {
      menuAngle += dt * 0.05;
      const r = 260;
      const cx = menuSpot.x + Math.sin(menuAngle) * r,
        cz = menuSpot.z + Math.cos(menuAngle) * r;
      camera.position.set(cx, Math.max(ground.height(cx, cz) + 40, menuSpot.y + 90), cz);
      camera.lookAt(menuSpot.x, menuSpot.y + 10, menuSpot.z);
      streamer.update(menuSpot.x, menuSpot.z);
    } else if (mode === 'travel') {
      const tt = travelTarget!;
      streamer.update(tt.x, tt.z);
      const pr = streamer.progress(tt.x, tt.z, 1);
      ($('travelBar') as HTMLElement).style.width = `${Math.round((pr.ready / Math.max(1, pr.total)) * 100)}%`;
      $('travelInfo').textContent = t('{n} de {total} blocos de 500 m', { n: pr.ready, total: pr.total });
      if (pr.ready >= pr.total && ground.has(tt.x, tt.z)) arrive();
    } else {
      const active = mode === 'play' ? input : null;
      if (active?.hit(...KEY.menu)) openMenu();
      else if (active?.hit(...KEY.map)) openMap();
      if (active?.hit(...KEY.time)) {
        sky.hour = (Math.floor(sky.hour) + 1) % 24;
        sky.invalidate();
        toast(t('Relógio: {h}', { h: `${String(Math.floor(sky.hour)).padStart(2, '0')}:00` }));
      }
      if (active?.hit(...KEY.weather)) {
        weather.set(((weather.state + 1) % 3) as Sky3);
        toast(t('Tempo: {w}', { w: t(WEATHER_NAMES[weather.state]) }));
      }
      if (active?.hit(...KEY.use)) {
        if (driving && car && Math.abs(car.forward) < 4) leaveCar();
        else if (!driving && !boarding) enterCar();
      }
      const steps = Math.max(1, Math.ceil(dt / 0.025));
      for (let i = 0; i < steps; i++) {
        if (driving && car) car.update(dt / steps, mode === 'play' ? input : null, ground);
        else if (!boarding) walker.update(dt / steps, mode === 'play' ? input : null, chase.facing, ground);
        if (car && !driving) car.update(dt / steps, null, ground);
      }
      if (driving && car) {
        sound.engine(true, car.forward, active ? Math.max(0, active.axis(KEY.back, KEY.fwd)) : 0);
        sound.horn(!!active?.held(...KEY.horn));
        if (car.impact > 0.25) sound.hit(car.impact);
        if (car.inWater) {
          waterTime += dt;
          if (waterTime > 1.2) {
            leaveCar(true);
            toast(city.text.sunk);
          }
        }
      } else if (walker.grounded && walker.speed > 1) {
        stepTime += dt * walker.speed;
        if (stepTime > 1.6) {
          stepTime = 0;
          sound.step(walker.speed > 5);
        }
      }
      const me = driving && car ? car : walker;
      streamer.update(me.pos.x, me.pos.z);
      const target = me.pos.clone();
      target.y += driving ? 1.3 : 1.55;
      chase.update(dt, mode === 'play' ? input : null, target, driving && car ? car.yaw : null, driving && car ? Math.abs(car.forward) : walker.speed, ground);
      // HUD
      const kmh = driving && car ? Math.round(Math.abs(car.forward) * 3.6) : 0;
      speedo.hidden = !driving;
      if (driving) speedEl.textContent = String(kmh);
      let h = '';
      if (driving && car && Math.abs(car.forward) < 4) h = t('F — sair do carro');
      else if (!driving && nearestCar()) h = t('F — conduzir');
      else if (!driving && walker.swimming) h = city.text.swimming;
      if (hint.textContent !== h) hint.textContent = h;
      const w = placeName(me.pos.x, me.pos.z);
      if (w !== lastWhere) where.textContent = lastWhere = w;
      minimap.draw({ x: me.pos.x, z: me.pos.z, yaw: me.yaw, driving }, chase.yaw, kmh / 3.6);
    }
    input.endFrame();
    if (debugCam) {
      camera.position.set(debugCam[0], debugCam[1], debugCam[2]);
      camera.lookAt(debugCam[3], debugCam[4], debugCam[5]);
      streamer.update(debugCam[3], debugCam[5]);
    }
    const hh = Math.floor(sky.hour),
      mm = Math.floor((sky.hour - hh) * 60);
    clockEl.textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    // trânsito e transportes à volta da câmara
    const views: ChunkView[] = [];
    for (const slot of streamer.slots.values()) if (slot.view) views.push(slot.view);
    traffic.sync(views);
    traffic.update(dt, camera.position, driving && car ? car : null, clock);
    for (const c of cables) c.update(shared.time.value);
    if (far) {
      far.setLoaded((function* () {
        for (const slot of streamer.slots.values()) if (slot.view) yield [slot.cx, slot.cz] as [number, number];
      })());
      far.update(camera);
    }
    people.sync(views);
    // o jogador a pé como uma das pessoas modeladas (o boneco simples esconde-se): parado, a andar ou a correr, ao
    // ritmo da velocidade (o boneco simples olha para -z; as pessoas para +z)
    const crowd = people.crowd;
    const asPerson = !!crowd && model.root.visible;
    for (const c of model.root.children) c.visible = !asPerson;
    const bp = crowd && asPerson ? boardPose(dt) : (boarding = null);
    if (bp) {
      playerAnim += dt * bp.rate;
      people.player = { x: bp.x, y: bp.y, z: bp.z, yaw: bp.yaw, clip: bp.clip, t: playerAnim, kind: 0 };
    } else if (crowd && asPerson) {
      const sp = walker.speed;
      const run = sp > 4.6 && crowd.has(0, 'correr');
      const clip = walker.swimming || sp < 0.25 ? 'parado' : run ? 'correr' : 'andar';
      const rate = clip === 'parado' ? 1 : sp / crowd.clipSpeed(0, clip, run ? 4 : 1.3);
      playerAnim += dt * rate;
      people.player = { x: walker.pos.x, y: walker.pos.y, z: walker.pos.z, yaw: walker.yaw + Math.PI, clip, t: playerAnim, kind: 0 };
    } else people.player = null;
    // de noite um terço da gente na rua
    people.max = Math.round(people.maxBase * (1 - 0.65 * shared.night.value));
    people.update(dt, camera.position);
    // a Ponte Luiz I: montada quando os blocos das duas margens e do meio estão carregados
    const luizData = manifest.landmarks?.luiz;
    if (luizData && !luizMesh) {
      const a = luizData.upper[0],
        b = luizData.upper[luizData.upper.length - 1];
      if (ground.has(a[0], a[2]) && ground.has(b[0], b[2]) && ground.has((a[0] + b[0]) / 2, (a[2] + b[2]) / 2)) {
        luizMesh = buildLuiz(luizData, (x, z) => ground.surface(x, z, -Infinity)?.y ?? 0);
        luizMesh.updateMatrix();
        scene.add(luizMesh);
      }
    }
    // o shopping: montado quando os blocos do contorno estão carregados
    const mallData = manifest.landmarks?.mall;
    if (mallData && !mall) {
      const [ex, ez] = mallData.entrance;
      if (ground.has(ex, ez) && mallData.outer.every(([x, z]) => ground.has(x, z))) {
        mall = new Mall(mallData, mallMaterial, mallIndoor);
        mall.group.updateMatrixWorld(true);
        scene.add(mall.group);
        attachMall(ground, mall);
        {
          const cars = parkedCars(mall.plan);
          const parked: Parked[] = cars.map((c, index) => ({ x: c.x, y: c.y, z: c.z, yaw: c.yaw, color: new THREE.Color(c.color), index, taken: false }));
          // duas camadas: os do terraço com sombra (a 'parked' da rua), os dos pisos cobertos sem ela ('parkedIn'); a
          // marca de levado (alive) é a mesma lista para as duas, cada uma com os seus
          const roof = mall.plan.base + 23;
          const o = new THREE.Object3D();
          const layer = (list: Parked[]) => {
            const mats = new Float32Array(list.length * 16),
              pos = new Float32Array(list.length * 2),
              cols = new Float32Array(list.length * 3);
            list.forEach((pk, i) => {
              o.position.set(pk.x, pk.y, pk.z);
              o.rotation.set(0, pk.yaw, 0);
              o.updateMatrix();
              o.matrix.toArray(mats, i * 16);
              pos[i * 2] = pk.x;
              pos[i * 2 + 1] = pk.z;
              pk.color.toArray(cols, i * 3);
            });
            return { mats, cols, pos, alive: new Uint8Array(list.length).fill(1) };
          };
          const outside = parked.filter(pk => pk.y > roof),
            g4 = parked.filter(pk => pk.y <= roof && pk.y < roof - 5),
            g5 = parked.filter(pk => pk.y <= roof && pk.y >= roof - 5);
          const sOut = layer(outside),
            s4 = layer(g4),
            s5 = layer(g5);
          // (o índice de cada carro aponta para a lista da camada dele: takeParked marca alive[index])
          for (const l of [outside, g4, g5]) l.forEach((pk, i) => (pk.index = i));
          const mv: ChunkView = { group: new THREE.Group(), parked, parkedAlive: sOut.alive, sources: { parked: sOut }, lights: new Float32Array(0), details: new Float32Array(0), origin: [0, 0], graph: null, seats: new Float32Array(0), triangles: 0, dispose() {} };
          mallCovered = { set: new Set([...g4, ...g5]), alive: s4.alive, alive5: s5.alive, g5: new Set(g5), sources: { out: sOut, g4: s4, g5: s5 }, state: '' };
          mallView = mv;
          registered.set('mall', mv);
          instances.set('mall', mv.sources);
        }
        mallLights = mallLamps(mall.plan);
        // a gente lá dentro (desenhada pela multidão da rua, no mesmo quadro)
        const mp = new MallPeople(mall.plan);
        people.extras.push((c, cam, dt) => mallPeopleOn && mp.draw(c, cam, dt));
        // as palmeiras-imperiais do passeio e as árvores dos vasos do tambor (as espécies e o material das árvores)
        const bySp = new Map<number, ReturnType<typeof mallPlants>>();
        for (const pl of mallPlants(mall.plan)) {
          if (!bySp.has(pl.species)) bySp.set(pl.species, []);
          bySp.get(pl.species)!.push(pl);
        }
        const o = new THREE.Object3D();
        for (const [sp, list] of bySp) {
          const im = new THREE.InstancedMesh(kit.trees[sp][0], kit.tree, list.length);
          list.forEach((pl, i) => {
            const y = pl.potY >= 0 ? mall!.plan.base + pl.potY : (ground.surface(pl.x, pl.z, mall!.plan.base + 4)?.y ?? mall!.plan.base);
            o.position.set(pl.x, y - 0.1, pl.z);
            o.rotation.set(0, i * 2.1, 0);
            o.scale.setScalar(pl.scale);
            o.updateMatrix();
            im.setMatrixAt(i, o.matrix);
          });
          im.layers.enable(CAST);
          im.userData.depthMat = kit.treeDepth;
          im.frustumCulled = false;
          scene.add(im);
          mallExtras.push(im);
        }
      }
    }
    mall?.update(camera.position.x, camera.position.z, dt);
    // os carros do shopping: os de cada piso coberto só com a câmara nesse piso; os do terraço só com ela fora do prédio
    // ou acima do telhado (de dentro não se veem)
    if (mall && mallCovered && mallPeopleOn && mallCarsOn) {
      const cy = camera.position.y - mall.plan.base;
      const inside = mall.holdsXZ(camera.position.x, camera.position.z);
      const st = `${inside && cy < 23 ? '' : 'T'}${inside && cy > 16 && cy < 20.3 ? '4' : ''}${inside && cy > 19.8 && cy < 24 ? '5' : ''}`;
      if (st !== mallCovered.state) {
        mallCovered.state = st;
        const src = mallCovered.sources;
        instances.set('mall', st.includes('T') ? { parked: src.out } : null);
        instances.set('mall4', st.includes('4') ? { parkedIn: src.g4 } : null);
        instances.set('mall5', st.includes('5') ? { parkedIn: src.g5 } : null);
      }
    }
    // o interior aberto (perto, a pé)
    {
      const me = driving && car ? car.pos : walker.pos;
      interiors.update(me.x, me.y, me.z, !driving && mode !== 'menu', views);
    }
    lampMap.update(
      dt,
      camera.position.x,
      camera.position.z,
      shared.night.value,
      function* () {
        for (const slot of streamer.slots.values()) if (slot.view?.lights) yield slot.view.lights;
        if (mallLights) yield mallLights;
      }
    );
    // à noite: os candeeiros mais perto da câmara (de 4 em 4 quadros) e os faróis do carro; as luzes do
    // interior aberto estão sempre acesas
    if (shared.night.value > 0.02 || interiors.lights.length) {
      if (frames % 4 === 0) {
        const cx = camera.position.x,
          cz = camera.position.z;
        lampPick.length = 0;
        for (const l of [...[...streamer.slots.values()].map(sl => sl.view?.lights), mallLights]) {
          if (!l) continue;
          for (let i = 0; i < l.length; i += 3) {
            const d = (l[i] - cx) ** 2 + (l[i + 2] - cz) ** 2;
            if (d < 120 * 120) lampPick.push([d, l[i], l[i + 1], l[i + 2]]);
          }
        }
        lampPick.sort((a, b) => a[0] - b[0]);
        const inside = interiors.lights;
        const n = Math.min(24 - inside.length, shared.night.value > 0.02 ? lampPick.length : 0);
        for (let i = 0; i < n; i++) shared.lampPos.value[i].set(lampPick[i][1], lampPick[i][2], lampPick[i][3], 90 * shared.night.value);
        inside.forEach((l, k) => shared.lampPos.value[n + k].copy(l));
        shared.lampCount.value = n + inside.length;
      }
    } else shared.lampCount.value = 0;
    // os faróis do trânsito acesos de noite (só se acendiam os do carro do jogador)
    trafficCarMat.uniforms.lights.value = shared.night.value;
    if (car) {
      // farolins de travão e faróis do carro do jogador
      const braking = driving && mode === 'play' && (input.held(...KEY.back) && car.forward > 0.5);
      playerCarMat.uniforms.brake.value += ((braking ? 1 : 0) - playerCarMat.uniforms.brake.value) * Math.min(1, dt * 12);
      playerCarMat.uniforms.lights.value = driving ? shared.night.value : 0;
    }
    if (driving && car && shared.night.value > 0.1) {
      const fx = -Math.sin(car.yaw),
        fz = -Math.cos(car.yaw);
      const rx = Math.cos(car.yaw),
        rz = -Math.sin(car.yaw);
      for (let k = 0; k < 2; k++) {
        const side = k ? 0.62 : -0.62;
        shared.headPos.value[k].set(car.pos.x + fx * 2.2 + rx * side, car.pos.y + 0.75, car.pos.z + fz * 2.2 + rz * side);
      }
      shared.headDir.value.set(fx, -0.08, fz).normalize();
      shared.headOn.value = 1400 * shared.night.value;
    } else shared.headOn.value = 0;
    camera.updateMatrixWorld();
    // as camadas globais de instâncias: junta/tira os blocos que entraram/saíram e refaz o que está ao alcance
    for (const [key, slot] of streamer.slots)
      if (slot.view && !registered.has(key)) {
        registered.set(key, slot.view);
        instances.set(key, slot.view.sources);
        facades.set(key, slot.view.facade, slot.view.origin);
      }
    for (const [key, view] of registered)
      if (view !== mallView && streamer.slots.get(key)?.view !== view) {
        registered.delete(key);
        instances.set(key, null);
        facades.set(key, null, [0, 0]);
      }
    instances.update(camera.position.x, camera.position.z);
    facades.update(camera.position.x, camera.position.z);
    sky.update(renderer, dt, clock, camera.position);
    t0 = lap('update', t0);
    // contagem de chamadas de todos os passes do quadro (para os testes)
    renderer.info.autoReset = false;
    renderer.info.reset();
    shadows.update(renderer, scene, camera, prof);
    t0 = lap('shadows', t0);
    // de noite os olhos não se habituam por completo: a cidade fica escura e as luzes brilham
    post.ev = -2.2 * shared.night.value;
    post.begin(camera);
    post.render(scene, camera, dt);
    lap('post', t0);
    frameCalls = renderer.info.render.calls;
    frameTris = renderer.info.render.triangles;
    frames++;
    fpsTime += dt;
    if (fpsTime > 0.5) {
      if (settings.fps) {
        const st = streamer.stats();
        fpsEl.textContent = `${Math.round(frames / fpsTime)} q/s · ${post.sceneCalls} ch · ${(post.sceneTriangles / 1e6).toFixed(1)} M tri · ${st.chunks} bl`;
      }
      frames = 0;
      fpsTime = 0;
    }
  };
  // os shaders compilados de uma vez e em paralelo antes do primeiro quadro: o three liga cada programa e lê logo os
  // erros dele, o que obriga o navegador a esperar por cada compilação, uma a uma, com a página parada (17 a 26 s no
  // carregamento, e o menu sem responder: "não parece carregar os locais iniciais"); juntos, com o
  // KHR_parallel_shader_compile, os mesmos 42 programas levam ~10 s e a página continua a responder (?shaders: com a
  // verificação dos erros, como antes)
  await warmShaders();
  requestAnimationFrame(frame);

  // para os testes automáticos
  (window as unknown as { __invicta: unknown }).__invicta = {
    get mode() {
      return mode;
    },
    /** O trânsito, para as medidas da auditoria: carros, batidas entre eles e cruzamentos com semáforo. */
    traffic: () => ({ cars: traffic.count, collisions: traffic.collisions, signals: traffic.signals, ...traffic.flow() }),
    trafficPairs: () => traffic.closePairs(),
    buses: () => traffic.buses(),
    trains: () => traffic.trains(),
    trafficPause: (on: boolean) => (traffic.paused = on),
    trafficStuck: () => traffic.stuckInfo(),
    get driving() {
      return driving;
    },
    player: () => {
      const me = driving && car ? car : walker;
      return { x: me.pos.x, y: me.pos.y, z: me.pos.z, yaw: me.yaw, driving: !!(driving && car), camYaw: chase.facing };
    },
    stats: () => ({ ...streamer.stats(), instanced: Math.round(instances.triangles), facade: facades.count, facadeTris: Math.round(facades.triangles), people: people.count, layers: instances.calls, calls: post.sceneCalls, drawn: post.sceneTriangles, traffic: traffic.stats }),
    surface: (x: number, z: number, feet?: number) => ground.surface(x, z, feet ?? Infinity),
    decksAt: (x: number, z: number) => ground.decksAt(x, z),
    carsNear: (x: number, z: number, r: number, minY?: number) => traffic.carsNear(x, z, r, minY),
    /** Se um ponto (com 0,5 m de raio, de y a y + 1,7) está dentro de um prédio ou de um muro: para as capturas. */
    blocked: (x: number, z: number, y: number) => !!ground.push(x, z, 0.5, y + 0.2, y + 1.7),
    // o shopping (a PoC): o referencial e a planta, para as capturas de dentro
    mall: () => {
      if (!mall) return null;
      const p = mall.plan;
      return { cx: p.cx, cz: p.cz, base: p.base, ux: p.ux, uz: p.uz, vx: p.vx, vz: p.vz, amin: p.amin, amax: p.amax, aN: p.aN, aS: p.aS, bW: p.bW, bE: p.bE, hw: p.hw, voids: p.voids, helix: p.helix, drum: p.drum, westDoor: p.westDoor, northDoor: p.northDoor, helixDoor: p.helixDoor, lift: p.lift, shops: p.shops.length, ring: p.ring, cinema: p.shops.find(s => s.kind === 'cinema') };
    },
    /** Os carros estacionados nos blocos carregados (para medir as regras dos lugares). */
    parkedCount: () => [...registered.values()].reduce((a, v) => a + v.parked.length, 0),
    places: manifest.places,
    project: (lon: number, lat: number) => project(lon, lat),
    /** O pormenor de um tipo mais perto de (x, z): posição do mundo e rotação. */
    nearestDetail: (kind: number, x: number, z: number) => {
      let best: number[] | null = null,
        bd = Infinity;
      for (const slot of streamer.slots.values()) {
        const v = slot.view;
        if (!v) continue;
        const d = v.details;
        for (let i = 0; i < d.length; i += 6) {
          if (d[i + 4] !== kind) continue;
          const wx = d[i] + v.origin[0],
            wz = d[i + 2] + v.origin[1];
          const dd = Math.hypot(wx - x, wz - z);
          if (dd < bd) (bd = dd), (best = [wx, d[i + 1], wz, d[i + 3], d[i + 5]]);
        }
      }
      return best;
    },
    /** Quantas instâncias há de cada material (para os testes). */
    instances: () => {
      const out: Record<string, number> = {};
      scene.traverse(o => {
        const im = o as THREE.InstancedMesh;
        if (!im.isInstancedMesh) return;
        const k = (im.material as THREE.Material).name || 'sem-nome';
        out[k] = (out[k] ?? 0) + im.count;
        if (im.instanceColor) out[k + '+cor'] = (out[k + '+cor'] ?? 0) + im.count;
      });
      return out;
    },
    timing: () => ({ ...timing, frameCalls, frameTris }),
    peds: (n?: number) => people.sample(n),
    crowd: () => people.crowd?.stats() ?? null,
    seated: () => people.seated(),
    /** Liga e desliga as pessoas modeladas (o corpo simples volta), para medir o custo. */
    crowdOn: (on: boolean) => {
      if (!on && people.crowd) (crowdOff = people.crowd), (people.crowd = null), crowdOff.begin(), crowdOff.end();
      if (on && crowdOff) (people.crowd = crowdOff), (crowdOff = null);
    },
    pedPause: (on: boolean) => (people.paused = on),
    /** Liga o perfilador da placa e devolve os tempos (ms) de cada passe. */
    gpu: (on = true) => ((prof.enabled = on), { ...prof.ms }),
    meter: () => ({ ...post.meter(), sun: shared.sunRadiance.value.dot(new THREE.Vector3(0.2126, 0.7152, 0.0722)), overcast: shared.overcast.value }),
    /** Muda um efeito só (para os testes de desempenho). */
    effect: (k: 'ao' | 'ssr' | 'bloom', on: boolean) => {
      post.quality = { ...post.quality, [k]: on };
    },
    cascades: (n: number) => shadows.configure(n, post.quality.shadowSize, post.quality.shadowFar),
    /** Liga/desliga uma camada de instâncias (para os testes de desempenho). */
    layer: (name: string, on: boolean) => instances.layers.get(name)?.forEach(l => (l.mesh.visible = on && l.mesh.count > 0)),
    layerNames: () => [...instances.layers.keys()].map(k => `${k}:${instances.layers.get(k)!.map(l => l.mesh.count).join('/')}`),
    lamps: () => ({ count: shared.lampCount.value, first: shared.lampPos.value[0].toArray(), night: shared.night.value, mapRect: shared.lampMapRect.value.toArray(), chunkLights: [...streamer.slots.values()].reduce((n, sl) => n + (sl.view?.lights.length ?? 0) / 3, 0) }),
    chunk: CHUNK,
    /** Os blocos à volta: estado e se trazem terreno (para os testes). */
    slots: () => [...streamer.slots.values()].map(s => ({ key: s.key, state: s.state, terrain: !!s.data?.terrain, decks: s.data?.decks?.length ?? 0 })),
    travel: (x: number, z: number, feet = Infinity) => travel(x, z, feet, 'teste'),
    /** Viagem com o carro da demonstração na faixa da via mais perto (para os testes de condução). */
    travelCar: (x: number, z: number, feet = Infinity, yaw = 0) => travel(x, z, feet, 'teste', yaw, true),
    enterCar: () => enterCar(true),
    /** Como a tecla F: com a entrada animada (para as capturas). */
    useKey: () => (!driving && !boarding ? enterCar() : undefined),
    boarding: () => !!boarding,
    leaveCar: () => leaveCar(),
    /** Leva o jogador ao carro estacionado mais perto (até 300 m) e entra nele. */
    nearestCar: () => {
      let best: Parked | null = null,
        bestD = 300;
      for (const slot of streamer.slots.values())
        for (const pk of slot.view?.parked ?? []) {
          const d = Math.hypot(pk.x - walker.pos.x, pk.z - walker.pos.z);
          if (!pk.taken && d < bestD) (best = pk), (bestD = d);
        }
      if (!best) return false;
      walker.place(best.x + 1, best.y, best.z, walker.yaw);
      enterCar(true);
      chase.yaw = car?.yaw ?? chase.yaw;
      chase.snap();
      return driving;
    },
    speed: () => (car ? car.forward : 0),
    /** Mostra ou esconde as malhas de um material ('terrain', 'road', 'building'). */
    /** O elevador do shopping: a cota da cabina e o piso em que está parada (−1 a andar). */
    mallLift: () => (mall ? { y: mall.liftY, stop: mall.liftStop } : null),
    /** Os triângulos das malhas do shopping (para medir). */
    mallStats: () => {
      const out: [string, number, boolean][] = [];
      mall?.group.traverse(o => {
        if (!(o instanceof THREE.Mesh)) return;
        const g = o.geometry as THREE.BufferGeometry;
        out.push([o.parent === mall!.group ? 'fora' : 'dentro', Math.round((g.index ? g.index.count : g.getAttribute('position').count) / 3), (o.layers.mask & (1 << CAST)) !== 0]);
      });
      return out;
    },
    /** Mostra ou esconde uma parte do shopping (para medir): gente, dentro, carros, fora. */
    mallPart: (name: string, on: boolean) => {
      if (name === 'gente') mallPeopleOn = on;
      if (name === 'carros') {
        mallCarsOn = on;
        if (mallCovered) mallCovered.state = '-';
        if (!on) for (const k of ['mall', 'mall4', 'mall5']) instances.set(k, null);
      }
      mall?.group.children.forEach(o => {
        const inside = o.children.length > 0;
        if ((name === 'dentro' && inside) || (name === 'fora' && !inside)) o.visible = on;
      });
    },
    /** Mostra ou esconde o shopping todo (o prédio, as plantas, a gente e os carros estacionados), para medir. */
    mallShow: (on: boolean) => {
      if (mall) mall.group.visible = on;
      for (const o of mallExtras) o.visible = on;
      mallPeopleOn = mallCarsOn = on;
      if (mallCovered) mallCovered.state = '-';
      if (!on) for (const k of ['mall', 'mall4', 'mall5']) instances.set(k, null);
    },
    show: (name: string, on: boolean) => scene.traverse(o => {
      if (o instanceof THREE.Mesh && (o.material as THREE.Material).name === name) o.visible = on;
    }),
    /** Que malha está no pixel (x, y) do ecrã (normalizado -1..1) e os atributos do triângulo. */
    pick: (nx: number, ny: number) => {
      const rc = new THREE.Raycaster();
      rc.setFromCamera(new THREE.Vector2(nx, ny), camera);
      const hits = rc.intersectObjects(scene.children, true).filter(h => h.object !== sky.sky && h.object !== sky.water).slice(0, 4);
      return hits.map(h => {
        const m = h.object as THREE.Mesh;
        const g = m.geometry as THREE.BufferGeometry;
        const attr = g.getAttribute('attr');
        const uv = g.getAttribute('uv');
        const i = h.face ? h.face.a : -1;
        return {
          mat: (m.material as THREE.Material).name,
          d: h.distance,
          y: h.point.y,
          attr: attr && i >= 0 ? [attr.getX(i), attr.getY(i), attr.getZ(i), attr.getW(i)] : null,
          uv: uv && i >= 0 ? [uv.getX(i), uv.getY(i)] : null
        };
      });
    },
    /** Câmara livre para capturas: (x, y, z) a olhar para (tx, ty, tz); sem argumentos, volta ao normal. */
    look: (...v: number[]) => (debugCam = v.length === 6 ? v : null),
    setHour: (h: number) => {
      sky.hour = h;
      sky.invalidate();
    },
    /** O tempo já, sem transição: 0 sol, 1 nublado, 2 chuva. */
    setWeather: (s: number) => {
      weather.set(s as Sky3, true);
      sky.invalidate();
    },
    quality: (q: keyof typeof QUALITIES) => {
      settings.quality = q;
      applyQuality();
    }
  };
}
