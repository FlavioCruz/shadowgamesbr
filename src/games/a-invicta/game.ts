/**
 * A Invicta: monta o renderizador, o mundo que se carrega aos bocados, o jogador (a pé ou de carro), a
 * câmara, o som, o minimapa e os menus, e corre o ciclo do jogo.
 */
import * as THREE from 'three';
import { t } from './i18n.ts';
import { decodeOverview, type Manifest } from './data/format.ts';
import { CHUNK, project } from './data/geo.ts';
import { shared, buildingMaterial, terrainMaterial, roadMaterial, propMaterial } from './render/shaders.ts';
import { createAtlas } from './render/atlas.ts';
import { Sky } from './render/sky.ts';
import { Shadows, CAST } from './render/shadows.ts';
import { Post, QUALITIES } from './render/post.ts';
import { broadleafTree, needleTree, streetLamp, parkedCar, carBody, wheel, person } from './render/props.ts';
import { Ground } from './world/ground.ts';
import { Streamer, fetchBinary } from './world/stream.ts';
import { takeParked, type Kit, type Parked, type ChunkView } from './world/chunkview.ts';
import { Input, KEY } from './play/input.ts';
import { Walker } from './play/walker.ts';
import { Car } from './play/car.ts';
import { ChaseCamera } from './play/camera.ts';
import { Sound } from './audio.ts';
import { Minimap, BigMap, paintOverview } from './ui/map.ts';
import { loadSettings, saveSettings } from './settings.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

type Mode = 'menu' | 'travel' | 'play' | 'map';

/** Pinta a carroçaria (os vértices brancos) com a cor do carro. */
function paintedBody(color: THREE.Color): THREE.BufferGeometry {
  const geo = carBody();
  const c = geo.getAttribute('color') as THREE.BufferAttribute;
  for (let i = 0; i < c.count; i++) if (c.getX(i) > 0.99 && c.getY(i) > 0.99 && c.getZ(i) > 0.99) c.setXYZ(i, color.r, color.g, color.b);
  return geo;
}

function toast(text: string): void {
  const box = $('toasts');
  const el = document.createElement('div');
  el.className = 'toast info';
  el.textContent = text;
  box.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3200);
  setTimeout(() => el.remove(), 3800);
}

export async function boot(): Promise<void> {
  const settings = loadSettings();
  const canvas = $<HTMLCanvasElement>('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2) throw new Error('WebGL 2 indisponível');
  renderer.autoClear = false;
  const post = new Post(renderer, QUALITIES[settings.quality]);
  const shadows = new Shadows();
  const applyQuality = () => {
    const q = QUALITIES[settings.quality];
    post.quality = q;
    shadows.configure(q.shadows, q.shadowSize, q.shadowFar);
  };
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
  const prop = propMaterial();
  const dynamicProp = propMaterial({ dynamic: true });
  const kit: Kit = {
    building: buildingMaterial(),
    terrain: terrainMaterial(),
    road: roadMaterial(),
    prop,
    sway: propMaterial({ sway: true }),
    broadleaf: broadleafTree(),
    needle: needleTree(),
    lamp: streetLamp(),
    car: parkedCar()
  };
  kit.building.name = 'building';
  kit.terrain.name = 'terrain';
  kit.road.name = 'road';
  const sky = new Sky(scene);

  // os dados da escala
  const base = `${import.meta.env.BASE_URL}a-invicta/piloto/`;
  const manifest = (await (await fetch(`${base}manifest.json`)).json()) as Manifest;
  const overview = decodeOverview(await fetchBinary(`${base}map.bin`));
  const mapImg = paintOverview(overview);
  const ground = new Ground();
  const streamer = new Streamer(base, manifest, scene, kit, ground);
  streamer.radius = settings.range;
  const applyRange = () => {
    streamer.radius = settings.range;
    // o mundo carregado acaba a (raio + ½) blocos: o ar fecha antes disso
    const edge = (settings.range + 0.5) * CHUNK;
    shared.worldFade.value.set(edge * 0.62, edge * 0.97);
    shared.fogDensity.value = 0.00045;
    camera.far = edge + 200;
    camera.updateProjectionMatrix();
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
  let travelTarget: { x: number; z: number; feet: number; yaw: number; name: string; withCar?: boolean } | null = null;
  let clock = 0;
  sky.hour = 10.5;

  /* ---------------------------------------------------------------- carros */

  const newCar = (color: THREE.Color): Car => {
    const body = new THREE.Mesh(paintedBody(color), dynamicProp);
    const wheels: THREE.Object3D[] = [];
    for (const [x, z] of [
      [-0.78, -1.3],
      [0.78, -1.3],
      [-0.78, 1.3],
      [0.78, 1.3]
    ]) {
      const pivot = new THREE.Object3D();
      pivot.position.set(x, 0.33, z);
      pivot.add(new THREE.Mesh(wheel(), dynamicProp));
      wheels.push(pivot);
    }
    const c = new Car(body, wheels, color);
    c.group.traverse(o => o.layers.enable(CAST));
    scene.add(c.group);
    return c;
  };
  const dropCar = (c: Car) => {
    scene.remove(c.group);
    c.group.traverse(o => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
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
    return best;
  };
  const enterCar = () => {
    const near = nearestCar();
    if (!near) return;
    if (near.parked && near.view) {
      if (car) dropCar(car);
      takeParked(near.view, near.parked);
      car = newCar(near.parked.color);
      car.place(near.parked.x, near.parked.y, near.parked.z, near.parked.yaw);
    }
    driving = true;
    model.root.visible = false;
    waterTime = 0;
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
      const rx = Math.cos(tt.yaw),
        rz = -Math.sin(tt.yaw);
      const cx = tt.x + rx * 3,
        cz = tt.z + rz * 3;
      car.place(cx, ground.surface(cx, cz, (s?.y ?? 0) + 1)?.y ?? s?.y ?? 0, cz, tt.yaw);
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
    $('goPlayLabel').textContent = t('Voltar ao Porto');
  };
  const openMap = () => {
    mode = 'map';
    input.enabled = false;
    input.release();
    sound.engine(false, 0, 0);
    $('mapPanel').hidden = false;
    const me = driving && car ? car : walker;
    bigMap.open({ x: me.pos.x, z: me.pos.z, yaw: me.yaw, driving });
  };
  const closeMap = () => {
    $('mapPanel').hidden = true;
    startPlay();
  };
  bigMap.onTravel = (x, z) => travel(x, z, Infinity, t('um sítio no mapa'));

  /* ---------------------------------------------------------------- menus */

  // a Estação de São Bento (a praça em frente), entre a Avenida e a Luiz I
  {
    const [x, z] = project(-8.61095, 41.14487);
    manifest.places.unshift({ id: 'sao-bento', name: 'Estação de São Bento', x, z, y: 70 });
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
    travel(p.x, p.z, p.y + 1, p.name, Math.PI * 0.15, true);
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

  let debugCam: number[] | null = null;
  let last = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;
    if (mode !== 'menu') sky.hour = (sky.hour + dt / 60) % 24; // um minuto do jogo por segundo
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
      if (active?.hit(...KEY.use)) {
        if (driving && car && Math.abs(car.forward) < 4) leaveCar();
        else if (!driving) enterCar();
      }
      const steps = dt > 0.02 ? 2 : 1;
      for (let i = 0; i < steps; i++) {
        if (driving && car) car.update(dt / steps, mode === 'play' ? input : null, ground);
        else walker.update(dt / steps, mode === 'play' ? input : null, chase.facing, ground);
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
            toast(t('O carro foi ao fundo do Douro.'));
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
      else if (!driving && walker.swimming) h = t('A nadar no Douro');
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
    camera.updateMatrixWorld();
    sky.update(renderer, dt, clock, camera.position);
    shadows.update(renderer, scene, camera);
    // de noite os olhos não se habituam por completo: a cidade fica escura e as luzes brilham
    post.ev = -2.2 * shared.night.value;
    post.begin(camera);
    post.render(scene, camera, dt);
    frames++;
    fpsTime += dt;
    if (fpsTime > 0.5) {
      if (settings.fps) {
        const st = streamer.stats();
        fpsEl.textContent = `${Math.round(frames / fpsTime)} q/s · ${renderer.info.render.calls} ch · ${(st.triangles / 1e6).toFixed(1)} M tri · ${st.chunks} bl`;
      }
      frames = 0;
      fpsTime = 0;
    }
  };
  requestAnimationFrame(frame);

  // para os testes automáticos
  (window as unknown as { __invicta: unknown }).__invicta = {
    get mode() {
      return mode;
    },
    get driving() {
      return driving;
    },
    player: () => {
      const me = driving && car ? car : walker;
      return { x: me.pos.x, y: me.pos.y, z: me.pos.z };
    },
    stats: () => ({ ...streamer.stats(), calls: renderer.info.render.calls }),
    surface: (x: number, z: number, feet?: number) => ground.surface(x, z, feet ?? Infinity),
    places: manifest.places,
    chunk: CHUNK,
    travel: (x: number, z: number, feet = Infinity) => travel(x, z, feet, 'teste'),
    enterCar,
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
      enterCar();
      chase.yaw = car?.yaw ?? chase.yaw;
      chase.snap();
      return driving;
    },
    speed: () => (car ? car.forward : 0),
    /** Mostra ou esconde as malhas de um material ('terrain', 'road', 'building'). */
    show: (name: string, on: boolean) => scene.traverse(o => {
      if (o instanceof THREE.Mesh && (o.material as THREE.Material).name === name) o.visible = on;
    }),
    /** Que malha está no pixel (x, y) do ecrã (normalizado -1..1) e os atributos do triângulo. */
    pick: (nx: number, ny: number) => {
      const rc = new THREE.Raycaster();
      rc.setFromCamera(new THREE.Vector2(nx, ny), camera);
      const hits = rc.intersectObjects(scene.children, true).slice(0, 4);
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
    quality: (q: keyof typeof QUALITIES) => {
      settings.quality = q;
      applyQuality();
    }
  };
}
