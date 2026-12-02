/** Renderizador, cena, câmeras, luzes e pós-processamento (brilho, cor e vinheta). */
import { tagGpu, log, reportError } from '../../../shared/telemetry.js';
import { t } from '../i18n.js';
import { $ } from '../core/dom.js';
import { gfx } from '../core/settings.js';
import './toon.js'; // rampa de desenho e luz de recorte (antes de qualquer material compilar)

const wrap = $('game');
export let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
} catch (e) {
  $('prompt').textContent = t('Seu navegador não conseguiu abrir o modo 3D (WebGL).');
  throw e;
}
tagGpu(renderer.getContext());
renderer.setPixelRatio(Math.min(gfx().pixel, devicePixelRatio || 1));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.autoClear = false;
wrap.appendChild(renderer.domElement);
export const cvs = renderer.domElement;
cvs.tabIndex = 0;
export const scene = new THREE.Scene();
export const fog = new THREE.FogExp2(0xcfe0f2, 0.00004);
scene.fog = fog;
scene.background = new THREE.Color(0xcfe0f2);
export const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 150000);
camera.rotation.order = 'YXZ';
scene.add(camera);
export const vmScene = new THREE.Scene();
export const vmCam = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
export const vmHemi = new THREE.HemisphereLight(0xeaf4ff, 0x6d7f99, 0.9);
vmScene.add(vmHemi);
{
  const l = new THREE.DirectionalLight(0xfff1dc, 0.6);
  l.position.set(1, 2, 1);
  vmScene.add(l);
}
export const hemi = new THREE.HemisphereLight(0xe6f1ff, 0x8090a8, 0.7);
scene.add(hemi);
export const sun = new THREE.DirectionalLight(0xffe9cc, 0.85);
sun.castShadow = gfx().shadow > 0;
sun.shadow.mapSize.set(gfx().shadow || 1024, gfx().shadow || 1024);
Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 500 });
sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);
export const lamp = new THREE.SpotLight(0xfff0d0, 0, 90, 0.62, 0.55, 1);
camera.add(lamp);
lamp.position.set(0, 0, 0);
camera.add(lamp.target);
lamp.target.position.set(0, -0.15, -1);
/* pós-processamento: brilho, correção de cor e vinheta (com plano B se não carregar) */
let composer = null,
  bloom = null,
  grade = null;
try {
  if (THREE.EffectComposer && THREE.RenderPass && THREE.ShaderPass && THREE.UnrealBloomPass) {
    const w0 = Math.max(2, wrap.clientWidth),
      h0 = Math.max(2, wrap.clientHeight),
      gl2 = renderer.capabilities.isWebGL2 && THREE.WebGLMultisampleRenderTarget;
    const rt = gl2 ? new THREE.WebGLMultisampleRenderTarget(w0, h0, { format: THREE.RGBAFormat }) : undefined;
    composer = new THREE.EffectComposer(renderer, rt);
    const p1 = new THREE.RenderPass(scene, camera);
    composer.addPass(p1);
    const p2 = new THREE.RenderPass(vmScene, vmCam);
    p2.clear = false;
    p2.clearDepth = true;
    composer.addPass(p2);
    bloom = new THREE.UnrealBloomPass(new THREE.Vector2(w0 / 2, h0 / 2), 0.32, 0.45, 0.965);
    composer.addPass(bloom);
    grade = new THREE.ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uTime: { value: 0 },
        uNight: { value: 0 },
        uHaze: { value: 0 }, // nevasca: 0 = ar limpo, 1 = turvo
        uHazeCol: { value: new THREE.Color() },
        uTexel: { value: new THREE.Vector2(1 / w0, 1 / h0) }
      },
      vertexShader:
        'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D tDiffuse;uniform float uTime,uNight,uHaze;uniform vec3 uHazeCol;uniform vec2 uTexel;varying vec2 vUv;
void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;
if(uHaze>.001){
  // nevasca: um pouco de desfoque (8 amostras em volta) e um véu na cor da névoa
  vec2 o=uTexel*2.5;vec3 b=texture2D(tDiffuse,vUv+vec2(o.x,0.)).rgb+texture2D(tDiffuse,vUv-vec2(o.x,0.)).rgb
   +texture2D(tDiffuse,vUv+vec2(0.,o.y)).rgb+texture2D(tDiffuse,vUv-vec2(0.,o.y)).rgb
   +texture2D(tDiffuse,vUv+o).rgb+texture2D(tDiffuse,vUv-o).rgb
   +texture2D(tDiffuse,vUv+vec2(o.x,-o.y)).rgb+texture2D(tDiffuse,vUv+vec2(-o.x,o.y)).rgb;
  c=mix(c,b*.125,.6*uHaze);c=mix(c,uHazeCol,.14*uHaze);}
float l=dot(c,vec3(.299,.587,.114));
c=mix(vec3(l),c,1.22-.45*uHaze);c=(c-.5)*(1.06-.16*uHaze)+.5;
c+=vec3(.02,.012,-.014)*smoothstep(.5,1.,l)*(1.-uNight)+vec3(.006,-.004,.02)*(1.-smoothstep(0.,.55,l));
c=c/(1.+max(c-1.,0.)*.6);
vec2 d=vUv-.5;c*=1.-dot(d,d)*(.5+uNight*.35);
c+=(fract(sin(dot(vUv*913.+uTime,vec2(12.9898,78.233)))*43758.5453)-.5)*.012;
gl_FragColor=vec4(clamp(c,0.,1.),1.);}`
    });
    composer.addPass(grade);
  }
} catch (e) {
  composer = null;
  log('warn', 'pós-processamento desligado ao iniciar', { motivo: String(e.message) });
}
function resize() {
  const w = wrap.clientWidth,
    h = wrap.clientHeight;
  renderer.setSize(w, h, false);
  if (composer) {
    try {
      composer.setPixelRatio?.(renderer.getPixelRatio());
      composer.setSize(w, h);
      bloom.resolution.set(w / 2, h / 2);
      grade.uniforms.uTexel.value.set(1 / Math.max(2, w), 1 / Math.max(2, h));
    } catch (e) {}
  }
  camera.aspect = vmCam.aspect = w / h;
  camera.updateProjectionMatrix();
  vmCam.updateProjectionMatrix();
}
const ro = new ResizeObserver(resize);
ro.observe(wrap);
/** Aplica o nível de gráfico escolhido nas Configurações (resolução, sombras, pós-processamento), na hora. */
export function applyGraphics() {
  const g = gfx();
  renderer.setPixelRatio(Math.min(g.pixel, devicePixelRatio || 1));
  sun.castShadow = g.shadow > 0;
  if (g.shadow && sun.shadow.mapSize.x !== g.shadow) {
    sun.shadow.mapSize.set(g.shadow, g.shadow);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }
  resize();
}
/** Desenha a cena e as mãos/painel por cima. Cai para o caminho simples se o pós-processamento falhar.
 *  haze (0 a 1) deixa a imagem turva durante a nevasca. */
export function renderFrame(t, dt, night, haze = 0) {
  let done = false;
  if (composer && gfx().post) {
    try {
      grade.uniforms.uTime.value = (t / 1000) % 100;
      grade.uniforms.uNight.value = night;
      grade.uniforms.uHaze.value = haze;
      grade.uniforms.uHazeCol.value.copy(fog.color);
      composer.render(dt);
      done = true;
    } catch (e) {
      composer = null;
      log('warn', 'pós-processamento desligado durante o jogo', { motivo: String(e.message) });
    }
  }
  if (!done)
    try {
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.clearDepth();
      renderer.render(vmScene, vmCam);
    } catch (e) {
      reportError(e, { stage: 'desenho' });
    }
}
