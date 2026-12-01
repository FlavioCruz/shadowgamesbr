/**
 * Terreno em anéis de detalhe (clipmap): 7 malhas de 129×129 vértices, cada uma 4× maior e
 * mais grosseira que a anterior, centradas no jogador. Os anéis externos têm um furo onde o
 * anel interno já desenha. A cor de cada vértice mostra neve fresca, neve antiga, camadas
 * nas paredes escavadas ou o chão exposto.
 */
import { clamp, lerp } from '../core/math.js';
import { groundAt, snowBaseAt } from '../world/terrain.js';
import { lvl, bankAt, levelGroundCol, iceCol } from '../world/level.js';
import { LAYERS, layerAt } from '../config/areas.js';
import { FINE, COARSE, snowState, onSnowChanged } from '../world/snowField.js';
import { scene } from './renderer.js';
import { origin } from './origin.js';

/** Uniformes do shader de neve (brilho dos cristais, controlado pelo ciclo do dia). */
export const snowUniforms = { uSun: { value: 1 } };
const fallMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const terrMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
terrMat.onBeforeCompile = sh => {
  sh.uniforms.uSun = snowUniforms.uSun;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
    .replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.0)).xyz;'
    );
  sh.fragmentShader = sh.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
varying vec3 vWP;uniform float uSun;
float hsh(vec2 p){p=mod(p,256.);return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vno(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hsh(i),hsh(i+vec2(1.,0.)),f.x),mix(hsh(i+vec2(0.,1.)),hsh(i+vec2(1.,1.)),f.x),f.y);}`
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
{// neve com textura de ilustração: manchas grandes bem suaves e, perto, marcas de vento
float sM=smoothstep(.8,.92,min(vColor.r,vColor.b));vec2 wq=vWP.xz;float dC=length(vWP-cameraPosition);
float big=vno(wq*.035)*.6+vno(wq*.11)*.4;
float rip=smoothstep(.55,1.,sin(wq.x*.7+wq.y*.33+vno(wq*.12)*5.))*(1.-smoothstep(20.,90.,dC));
diffuseColor.rgb*=1.-sM*(.045*big+.03*rip);
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.97,.97,1.02),sM*smoothstep(.5,.9,big));}`
    )
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
float snowM=smoothstep(.8,.92,min(vColor.r,vColor.b));float dCam=length(vWP-cameraPosition);vec2 q=vWP.xz;vec2 gr=vec2(0.);
float iceM=smoothstep(.2,.28,vColor.b-vColor.r)*(1.-snowM);
float f1=1.-smoothstep(12.,80.,dCam),f2=1.-smoothstep(60.,700.,dCam);
if(f1>0.){float c0=vno(q*4.);gr+=vec2(vno((q+vec2(.06,0.))*4.)-c0,vno((q+vec2(0.,.06))*4.)-c0)/.06*.045*f1;}
if(f2>0.){float c0=vno(q*.5+vec2(q.y*.15,0.));gr+=vec2(vno((q+vec2(.4,0.))*.5+vec2(q.y*.15,0.))-c0,vno((q+vec2(0.,.4))*.5+vec2((q.y+.4)*.15,0.))-c0)/.4*.3*f2;}
normal=normalize(normal+(viewMatrix*vec4(-gr.x,0.,-gr.y,0.)).xyz*snowM);`
    )
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.22,smoothstep(.2,.28,vColor.b-vColor.r)*(1.-smoothstep(.8,.92,min(vColor.r,vColor.b))));')
    .replace(
      'gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
      `{float L=dot(outgoingLight,vec3(.299,.587,.114));
// neve com cara de desenho: o lado na sombra puxa para o lilás, o lado no sol fica levemente quente,
// e a luz forte é contida (a neve não estoura em branco puro e o relevo aparece)
float sh=1.-smoothstep(.42,1.05,L);
outgoingLight=mix(outgoingLight,outgoingLight*vec3(.92,.9,1.05),sh*snowM);
outgoingLight=mix(outgoingLight,outgoingLight*vec3(1.03,1.,.95),(1.-sh)*snowM*.6);
// (vale para todo o chão: chão com pó de neve, gelo e grama clara também não estouram)
outgoingLight=outgoingLight/(1.+max(L-.82,0.)*mix(.9,1.1,snowM));}
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
{vec3 vd=normalize(cameraPosition-vWP);float r=hsh(floor(vWP.xz*9.)+vec2(7.,3.));float tw=fract(r*57.3+dot(vd,vec3(3.1,5.7,2.3))*1.4);
float sp=step(.92,r)*smoothstep(.9,.975,tw)*(1.-smoothstep(3.,32.,dCam));totalEmissiveRadiance+=vec3(.9,.95,1.)*sp*snowM*uSun*1.8;
totalEmissiveRadiance+=diffuseColor.rgb*vec3(.02,.04,.09)*snowM;
if(iceM>0.){vec3 vd2=normalize(cameraPosition-vWP);float fres=pow(1.-max(vd2.y,0.),3.);
float rs=pow(abs(sin(dot(q,vec2(.12,.05))+vno(q*.03)*5.+vd2.x*2.)),40.)+pow(abs(sin(dot(q,vec2(-.05,.17))*1.7+vno(q*.05+3.)*4.)),60.)*.6;
totalEmissiveRadiance+=(vec3(.55,.72,.85)*fres*.45+vec3(.8,.9,1.)*rs*.35*(1.-smoothstep(60.,400.,dCam)))*iceM*uSun;}}`
    );
};
const LS = [0.5, 2, 8, 32, 128, 512, 2048],
  NQ = 128,
  VQ = 129,
  NL = VQ * VQ;
const levels = LS.map((s, li) => {
  const pos = new Float32Array(NL * 3),
    col = new Float32Array(NL * 3);
  for (let k = 0; k < NL; k++) {
    pos[k * 3] = ((k % VQ) - 64) * s;
    pos[k * 3 + 2] = (Math.floor(k / VQ) - 64) * s;
  }
  const geo = new THREE.BufferGeometry(),
    pa = new THREE.BufferAttribute(pos, 3),
    ca = new THREE.BufferAttribute(col, 3);
  pa.setUsage(THREE.DynamicDrawUsage);
  ca.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pa);
  geo.setAttribute('color', ca);
  const idx = new Uint16Array(NQ * NQ * 6),
    ia = new THREE.BufferAttribute(idx, 1);
  geo.setIndex(ia);
  const m = new THREE.Mesh(geo, terrMat);
  m.frustumCulled = false;
  m.receiveShadow = li < 3;
  scene.add(m);
  return {
    s,
    li,
    pos,
    col,
    geo,
    pa,
    ca,
    idx,
    ia,
    m,
    cx: NaN,
    cz: NaN,
    G: new Float64Array(NL),
    B: new Float32Array(NL),
    G2: new Float64Array(NL),
    B2: new Float32Array(NL),
    F: new Float32Array(NL),
    F2: new Float32Array(NL),
    step: s * 16,
    dirty: true,
    idxDirty: true,
    dd: false,
    t: 0,
    gf: -1
  };
});
function snapLevel(L, px, pz) {
  const nx = Math.round(px / L.step) * L.step,
    nz = Math.round(pz / L.step) * L.step;
  if (nx === L.cx && nz === L.cz) return false;
  const s = L.s,
    ok = !isNaN(L.cx),
    di = ok ? Math.round((nx - L.cx) / s) : 0,
    dj = ok ? Math.round((nz - L.cz) / s) : 0;
  for (let j = 0; j < VQ; j++) {
    const oj = j + dj,
      wz = nz + (j - 64) * s;
    for (let i = 0; i < VQ; i++) {
      const k = j * VQ + i,
        oi = i + di;
      if (ok && oi >= 0 && oi < VQ && oj >= 0 && oj < VQ) {
        const o = oj * VQ + oi;
        L.G2[k] = L.G[o];
        L.B2[k] = L.B[o];
        L.F2[k] = L.F[o];
      } else {
        const wx = nx + (i - 64) * s;
        L.G2[k] = groundAt(wx, wz);
        L.B2[k] = snowBaseAt(wx, wz);
        L.F2[k] = bankAt(wx, wz);
      }
    }
  }
  let t = L.G;
  L.G = L.G2;
  L.G2 = t;
  t = L.B;
  L.B = L.B2;
  L.B2 = t;
  t = L.F;
  L.F = L.F2;
  L.F2 = t;
  L.cx = nx;
  L.cz = nz;
  L.dirty = true;
  L.idxDirty = true;
  if (levels[L.li + 1]) levels[L.li + 1].idxDirty = true;
  return true;
}
function buildIdx(L) {
  const f = levels[L.li - 1],
    s = L.s,
    idx = L.idx;
  let n = 0,
    hx0 = 1,
    hx1 = -1,
    hz0 = 1,
    hz1 = -1;
  if (f) {
    const E = 64 * f.s;
    hx0 = f.cx - E + s;
    hx1 = f.cx + E - s;
    hz0 = f.cz - E + s;
    hz1 = f.cz + E - s;
  }
  for (let j = 0; j < NQ; j++) {
    const z0 = L.cz + (j - 64) * s,
      inZ = z0 >= hz0 && z0 + s <= hz1;
    for (let i = 0; i < NQ; i++) {
      if (inZ) {
        const x0 = L.cx + (i - 64) * s;
        if (x0 >= hx0 && x0 + s <= hx1) continue;
      }
      const a = j * VQ + i,
        b = a + 1,
        c = a + VQ,
        d = c + 1;
      idx[n++] = a;
      idx[n++] = c;
      idx[n++] = b;
      idx[n++] = b;
      idx[n++] = c;
      idx[n++] = d;
    }
  }
  L.ia.needsUpdate = true;
  L.geo.setDrawRange(0, n);
  L.idxDirty = false;
}
/* cores: neve fresca, neve antiga azulada, camadas nas paredes, chão variado onde não há neve */
function groundCol(wx, wz, g, steep, out) {
  if (lvl.on) {
    levelGroundCol(wx, wz, out);
    if (steep && lvl.theme !== 'geleira') {
      // encostas íngremes: rocha
      const v = 0.05 * Math.sin(wx * 0.11 + wz * 0.07);
      out[0] = 0.44 + v;
      out[1] = 0.44 + v;
      out[2] = 0.47 + v;
    }
    return;
  }
  const d2 = wx * wx + wz * wz;
  if (d2 < 2900) {
    const c = (Math.floor(wx / 1.6) + Math.floor(wz / 1.6)) & 1 ? 1 : 0,
      ring = Math.abs(Math.sqrt(d2) - 30) < 1.5;
    out[0] = ring ? 0.72 : c ? 0.6 : 0.52;
    out[1] = ring ? 0.36 : c ? 0.57 : 0.49;
    out[2] = ring ? 0.3 : c ? 0.53 : 0.45;
    return;
  }
  if (steep || g > 1700) {
    const v = 0.05 * Math.sin(wx * 0.11 + wz * 0.07);
    out[0] = 0.46 + v;
    out[1] = 0.45 + v;
    out[2] = 0.47 + v;
    return;
  }
  const a = Math.sin(wx * 0.013 + Math.cos(wz * 0.011) * 2.1),
    b = Math.sin(wz * 0.017 - Math.cos(wx * 0.009) * 1.7),
    c = Math.sin((wx + wz) * 0.05) * 0.04;
  if (a > 0.55) {
    iceCol(wx, wz, out);
    return;
  } // lago congelado (gelo de verdade: veios, riscos e reflexo, não uma mancha branca)
  if (b > 0.4) {
    out[0] = 0.48 + c;
    out[1] = 0.34 + c;
    out[2] = 0.47 + c;
    return;
  } // urze roxa
  if (a < -0.5) {
    out[0] = 0.6 + c;
    out[1] = 0.37 + c;
    out[2] = 0.25;
    return;
  } // rocha avermelhada
  out[0] = 0.36 + c;
  out[1] = 0.47 + c;
  out[2] = 0.3 + c;
} // musgo e grama
const gc = [0, 0, 0];
function updGeom(L) {
  const s = L.s,
    pos = L.pos,
    col = L.col,
    G = L.G,
    Bv = L.B,
    gf = 1 - snowState.gf,
    li = L.li,
    drop = li ? s * 0.012 : 0;
  for (let j = 0; j < VQ; j++) {
    const wz = L.cz + (j - 64) * s;
    for (let i = 0; i < VQ; i++) {
      const k = j * VQ + i,
        wx = L.cx + (i - 64) * s,
        base = Bv[k] * gf;
      const dug = li < 2 ? FINE.sample(wx, wz) + COARSE.sample(wx, wz) : li === 2 ? COARSE.sample(wx, wz) : 0,
        sn = Math.max(0, base - dug) + L.F[k],
        g = G[k],
        y = g + sn;
      pos[k * 3 + 1] = y - drop;
      let r, gg, b;
      if (sn > 0.05) {
        const df = base > 0 ? clamp(dug / base) : 0,
          big = Math.sin(wx * 0.0021 + Math.sin(wz * 0.0017) * 2) * 0.5 + 0.5;
        if (df > 0.03) {
          // paredes e fundo do buraco: a cor da camada alcançada, com faixas finas de anos de neve
          // (como as rochas em camadas de um cânion) e linhas de poeira de tempos em tempos
          const depth = Math.max(0, dug),
            li = layerAt(depth),
            A = LAYERS[li].col,
            Bn = LAYERS[Math.min(LAYERS.length - 1, li + 1)].col,
            span = (LAYERS[li + 1] ? LAYERS[li + 1].d : depth + 100) - LAYERS[li].d,
            u = Math.min(1, Math.max(0, (depth - LAYERS[li].d) / span)) * 0.35,
            st = Math.sin(y * 1.7 + Math.sin(wx * 0.05 + wz * 0.04) * 1.5),
            band = st > 0.55 ? 0.035 : st < -0.6 ? -0.03 : 0,
            dust = Math.sin(y * 0.61 + 1.3) > 0.985 ? 1 : 0;
          r = A[0] + (Bn[0] - A[0]) * u + band - dust * 0.12;
          gg = A[1] + (Bn[1] - A[1]) * u + band - dust * 0.12;
          b = A[2] + (Bn[2] - A[2]) * u + band * 0.5 - dust * 0.08;
        } else if (dug < -0.05) {
          r = 0.97;
          gg = 0.985;
          b = 1;
        } else {
          const t = clamp(sn / 30);
          r = 0.955 - 0.04 * t - 0.02 * big;
          gg = 0.97 - 0.025 * t - 0.01 * big;
          b = 1;
        }
        if (sn < 0.3) {
          groundCol(wx, wz, g, false, gc);
          const t = sn / 0.3;
          r = lerp(lerp(gc[0], r, 0.6), r, t);
          gg = lerp(lerp(gc[1], gg, 0.6), gg, t);
          b = lerp(lerp(gc[2], b, 0.6), b, t);
        }
      } else {
        const kx = i < NQ ? k + 1 : k - 1,
          kz = j < NQ ? k + VQ : k - VQ,
          steep = (Math.abs(G[kx] - g) + Math.abs(G[kz] - g)) / s > 1.3;
        groundCol(wx, wz, g, steep, gc);
        const t = sn / 0.05;
        r = lerp(gc[0], 0.94, t);
        gg = lerp(gc[1], 0.96, t);
        b = lerp(gc[2], 1, t);
      }
      col[k * 3] = r;
      col[k * 3 + 1] = gg;
      col[k * 3 + 2] = b;
    }
  }
  L.pa.needsUpdate = true;
  L.ca.needsUpdate = true;
  L.geo.computeVertexNormals();
  L.dirty = false;
  L.dd = false;
  L.gf = snowState.gf;
}
onSnowChanged(coarse => {
  levels[0].dd = levels[1].dd = true;
  if (coarse) levels[2].dd = true;
});
/** Se o shader detalhado não compilar nesta placa de vídeo, usa o material simples. */
export function useFallbackMaterial() {
  levels.forEach(L => (L.m.material = fallMat));
}
export function invalidateTerrain() {
  levels.forEach(L => {
    L.dirty = true;
  });
}
/** Recentraliza os anéis na posição (cxw, czw) e refaz as malhas que mudaram. */
export function updateTerrain(cxw, czw, dt) {
  levels.forEach(L => snapLevel(L, cxw, czw));
  levels.forEach(L => {
    if (L.idxDirty) buildIdx(L);
  });
  levels.forEach(L => {
    L.t += dt;
    const gfCh = Math.abs(snowState.gf - L.gf) > 1e-4;
    if (L.dirty || (L.dd && L.t > [0.06, 0.2, 0.8, 9, 9, 9, 9][L.li]) || (gfCh && L.t > 2)) {
      updGeom(L);
      L.t = 0;
    }
    L.m.position.set(L.cx - origin.x, 0, L.cz - origin.z);
  });
}
