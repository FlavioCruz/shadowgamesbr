/* Renderer, cena, luzes, câmera e materiais compartilhados. */
import * as THREE from 'three';
import { $ } from './config.js';

export { THREE };
export const wrap=$('game'),renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
wrap.appendChild(renderer.domElement);renderer.domElement.tabIndex=0;
export const scene=new THREE.Scene(),SKY=0xbcd4ee;scene.background=new THREE.Color(SKY);scene.fog=new THREE.Fog(SKY,35,95);
export const camera=new THREE.PerspectiveCamera(55,1,.1,300);
scene.add(new THREE.HemisphereLight(0xe8f3ff,0x5d7190,.78));
export const sun=new THREE.DirectionalLight(0xfff1dc,.8);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:90});sun.shadow.bias=-.0006;scene.add(sun,sun.target);
const ro=new ResizeObserver(()=>{const w=wrap.clientWidth,h=wrap.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()});ro.observe(wrap);

export const M=c=>new THREE.MeshLambertMaterial({color:c});
export const mat={snow:M(0xffffff),wood:M(0x8a5a32),dark:M(0x3a2a1e),red:M(0xe5483d),red2:M(0xb8352c),gold:M(0xffd166),black:M(0x1b1b1f),orange:M(0xf08a24),
  pine:M(0x2b6236),pine2:M(0x3d7d45),stone:M(0x9aa0a8),blue:M(0x2f5fb3),skin:M(0xf2c9a0),yellow:M(0xffc93c),gray:M(0x8d97a8),cyan:new THREE.MeshBasicMaterial({color:0x7df9ff}),
  ice:new THREE.MeshPhongMaterial({color:0xcdeeff,shininess:90,transparent:true,opacity:.88}),coin:new THREE.MeshPhongMaterial({color:0xffcc33,shininess:120,emissive:0x664400})};
export function mesh(geo,m,x=0,y=0,z=0,cast=true){const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;return o}
export const B=(w,h,d)=>new THREE.BoxGeometry(w,h,d),SP=(r,a=14,b=10)=>new THREE.SphereGeometry(r,a,b),CY=(a,b,h,s=10)=>new THREE.CylinderGeometry(a,b,h,s);
