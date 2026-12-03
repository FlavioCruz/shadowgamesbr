/**
 * Guarda-roupa: cada parte do corpo (cabeça, tronco, braços, pernas, pés) com as peças — traje de bruxo,
 * leves, médias e pesadas —, a vitrine 3D do bruxo vestido girando e o que o conjunto muda (armadura,
 * velocidade, mana). Na história, a peça só vale depois da missão indicada; nos outros modos (arena,
 * duelo, batalha de exércitos, multijogador e campo livre) vale tudo.
 */
import * as THREE from 'three';
import { PARTS, PIECES, WEIGHTS, outfitStats, pieceOpen } from '../config/outfit.js';
import { missionById } from '../config/story.js';
import { previewModel, disposeModel, ROBES } from '../render/actors.js';
import { t } from '../i18n.js';

const $ = id => document.getElementById(id);
let view = null;

function preview() {
  if (view) return view;
  const canvas = $('wardrobeView');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, 1.25, 4.4);
  camera.lookAt(0, 0.95, 0);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a2a1a, 0.9));
  const sun = new THREE.DirectionalLight(0xfff0dc, 0.9);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.95, 0.08, 32), new THREE.MeshPhongMaterial({ color: 0x3a3048 }));
  floor.position.y = -0.04;
  scene.add(floor);
  view = { renderer, scene, camera, model: null, raf: 0, key: '' };
  return view;
}

export function openWardrobe(ctx) {
  const { profile, save } = ctx;
  const done = profile.story.done;
  const v = preview();
  function setModel() {
    const key = JSON.stringify(profile.outfit) + profile.robe;
    if (key === v.key) return;
    v.key = key;
    if (v.model) {
      v.scene.remove(v.model.group);
      disposeModel(v.model);
    }
    v.model = previewModel(profile.outfit, profile.robe);
    // braço da varinha um pouco para a frente (pose de vitrine)
    v.model.parts.armR.rotation.x = 0.7;
    v.scene.add(v.model.group);
  }
  function render() {
    const st = outfitStats(profile.outfit);
    $('wardrobeStats').innerHTML = [
      [t('Armadura'), `${Math.round(st.armor * 100)}%`],
      [t('Velocidade'), `${Math.round(st.speed * 100)}%`],
      [t('Mana que volta'), `${Math.round(st.mana * 100)}%`]
    ]
      .map(([k, val]) => `<span><b>${val}</b> ${k}</span>`)
      .join('');
    $('wardrobeParts').replaceChildren(
      ...PARTS.map(part => {
        const sec = document.createElement('section');
        sec.className = 'wpart';
        sec.innerHTML = '<h3></h3><div class="pieces"></div>';
        sec.querySelector('h3').textContent = part.n;
        for (const p of PIECES.filter(x => x.part === part.id)) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'piece' + (profile.outfit[part.id] === p.id ? ' on' : '');
          const story = pieceOpen(p, done) ? '' : t('Na história: depois da missão {id}', { id: p.unlock });
          b.innerHTML = '<b></b><small></small><span class="meta"></span>';
          b.querySelector('b').textContent = p.n;
          b.querySelector('small').textContent = `${WEIGHTS[p.weight]}${p.armor ? ` · ${t('armadura {a}%', { a: Math.round(p.armor * 100) })}` : ''}`;
          b.querySelector('.meta').textContent = story;
          b.addEventListener('click', () => {
            profile.outfit[part.id] = p.id;
            save();
            ctx.sound?.('clique');
            render();
          });
          sec.querySelector('.pieces').append(b);
        }
        return sec;
      })
    );
    $('wardrobeRobe').innerHTML = ROBES.map((c, i) => `<button type="button" class="swatch${i === profile.robe ? ' on' : ''}" data-robe="${i}" style="background:#${c.toString(16).padStart(6, '0')}" aria-label="${ctx.robeNames[i]}"></button>`).join('');
    for (const b of $('wardrobeRobe').querySelectorAll('[data-robe]'))
      b.addEventListener('click', () => {
        profile.robe = +b.dataset.robe;
        save();
        render();
      });
    setModel();
  }
  render();
  ctx.show('wardrobe');
  // vitrine: gira enquanto a tela estiver aberta
  cancelAnimationFrame(v.raf);
  let ang = 0.6;
  const loop = () => {
    if ($('wardrobe').hidden) return;
    v.raf = requestAnimationFrame(loop);
    const c = v.renderer.domElement;
    const w = c.clientWidth || 260,
      h = c.clientHeight || 320;
    if (c.width !== Math.round(w * v.renderer.getPixelRatio())) {
      v.renderer.setSize(w, h, false);
      v.camera.aspect = w / h;
      v.camera.updateProjectionMatrix();
    }
    ang += 0.01;
    if (v.model) v.model.group.rotation.y = ang;
    v.renderer.render(v.scene, v.camera);
  };
  loop();
  void missionById;
}
