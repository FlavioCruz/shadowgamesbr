/**
 * Sombras do sol em cascata: três mapas de profundidade (perto, meio, longe) num atlas 2 × 2, cada um com
 * uma câmara ortogonal ajustada à fatia da vista e presa à grelha dos texels (a sombra não treme quando a
 * câmara anda). As cascatas de longe atualizam-se menos vezes.
 * Projetam sombra os objetos com a camada 1 (prédios, terreno, árvores, carros, o boneco).
 */
import * as THREE from 'three';
import { shared } from './shaders.ts';
import type { GpuProfiler } from './gpuprof.ts';

export const CAST = 1;
/** Camada da pré-passagem de profundidade (prédios, terreno, ponte): opacos grandes, desenhados primeiro. */
export const PREPASS = 2;

export class Shadows {
  private rt: THREE.WebGLRenderTarget | null = null;
  private cams = [0, 1, 2].map(() => {
    const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    c.layers.set(CAST);
    return c;
  });
  /** O material de profundidade comum (para o aquecimento dos shaders, game.ts). */
  get depthMaterial(): THREE.Material {
    return this.depthMat;
  }
  private depthMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      void main() {
        vec4 p = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
    side: THREE.DoubleSide
  });
  private frame = 0;
  size = 0;
  count = 0;

  /** `count` cascatas de `size` px; 0 desliga. `far` = até onde há sombra (m). */
  configure(count: number, size: number, far: number): void {
    this.count = count;
    shared.shadowCount.value = count;
    if (!count) {
      this.rt?.dispose();
      this.rt = null;
      return;
    }
    const splits = count === 1 ? [far, far, far] : count === 2 ? [far * 0.22, far, far] : [far * 0.075, far * 0.27, far];
    shared.shadowSplits.value.set(splits[0], splits[1], splits[2]);
    if (this.size !== size || !this.rt) {
      this.rt?.dispose();
      this.size = size;
      this.rt = new THREE.WebGLRenderTarget(size * 2, size * 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
      this.rt.depthTexture = new THREE.DepthTexture(size * 2, size * 2, THREE.UnsignedIntType);
      this.rt.depthTexture.minFilter = THREE.NearestFilter;
      this.rt.depthTexture.magFilter = THREE.NearestFilter;
      shared.shadowMap.value = this.rt.depthTexture;
      shared.shadowTexel.value = 1 / (size * 2);
    }
    this.frame = 0;
  }

  private corner = new THREE.Vector3();
  private center = new THREE.Vector3();
  private lightView = new THREE.Matrix4();
  private tmp = new THREE.Matrix4();

  update(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, prof?: GpuProfiler): void {
    if (!this.count || !this.rt) return;
    this.frame++;
    const sun = shared.sunDir.value;
    const splits = shared.shadowSplits.value;
    const prev = renderer.getRenderTarget();
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    const bg = scene.background;
    scene.background = null;
    // cada objeto que projeta sombra desenha-se com o seu material de profundidade (as árvores recortam as
    // folhas); os outros com o comum
    const swapped: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
    scene.traverseVisible(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.layers.test(this.cams[0].layers)) return;
      swapped.push([m, m.material]);
      m.material = (m.userData.depthMat as THREE.Material | undefined) ?? this.depthMat;
    });
    // cada objeto pode dizer em que cascatas entra (userData.cascades, máscara de bits; por omissão todas)
    const masked = swapped.filter(([m]) => m.userData.cascades !== undefined);
    const tanY = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2),
      tanX = tanY * camera.aspect;
    for (let i = 0; i < this.count; i++) {
      // as de longe: a do meio a cada 2 quadros, a última a cada 4 (nunca as duas no mesmo quadro)
      if (this.frame > 4 && ((i === 1 && this.frame % 2 !== 0) || (i === 2 && this.frame % 4 !== 2))) continue;
      const near = i === 0 ? camera.near : splits.getComponent(i - 1);
      const far = splits.getComponent(i);
      // esfera que contém a fatia (o raio não depende da rotação: a sombra não "respira")
      const zc = (near + far) / 2;
      const k = tanX * tanX + tanY * tanY;
      const zCenter = Math.min(far, zc * (1 + k));
      const r = Math.sqrt((far - zCenter) ** 2 + far * far * k);
      this.center.set(0, 0, -zCenter).applyMatrix4(camera.matrixWorld);
      const cam = this.cams[i];
      // vista do sol, presa aos texels
      const texel = (2 * r) / this.size;
      this.lightView.lookAt(new THREE.Vector3(0, 0, 0), sun.clone().negate(), new THREE.Vector3(0, 1, 0));
      const inv = this.tmp.copy(this.lightView).invert();
      this.corner.copy(this.center).applyMatrix4(inv);
      this.corner.x = Math.round(this.corner.x / texel) * texel;
      this.corner.y = Math.round(this.corner.y / texel) * texel;
      this.corner.applyMatrix4(this.lightView);
      const back = 1500;
      cam.position.copy(this.corner).addScaledVector(sun, back);
      cam.quaternion.setFromRotationMatrix(this.lightView);
      cam.left = -r;
      cam.right = r;
      cam.top = r;
      cam.bottom = -r;
      cam.near = 0;
      cam.far = back + r * 2 + 200;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      cam.layers.set(CAST);
      shared.shadowTexelWorld.value.setComponent(i, texel);
      // o atlas: cascata 0 em baixo à esquerda, 1 em baixo à direita, 2 em cima à esquerda
      const ox = i === 1 ? 0.5 : 0,
        oy = i === 2 ? 0.5 : 0;
      const m = shared.shadowMatrix.value[i];
      m.set(0.25, 0, 0, 0.25 + ox, 0, 0.25, 0, 0.25 + oy, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
      m.multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      const s = this.size;
      this.rt.viewport.set(ox * 2 * s, oy * 2 * s, s, s);
      this.rt.scissor.set(ox * 2 * s, oy * 2 * s, s, s);
      this.rt.scissorTest = true;
      renderer.setRenderTarget(this.rt);
      renderer.clear(false, true, false);
      for (const [mm] of masked) mm.visible = ((mm.userData.cascades as number) & (1 << i)) !== 0;
      prof?.begin(`sombra${i}`);
      renderer.render(scene, cam);
      prof?.end();
      for (const [mm] of masked) mm.visible = true;
    }
    this.rt.scissorTest = false;
    for (const [m, mat] of swapped) m.material = mat;
    scene.background = bg;
    renderer.autoClear = autoClear;
    renderer.setRenderTarget(prev);
  }
}
