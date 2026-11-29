/* Tudo que aparece no mundo: chão e neve, árvores, máquina, banca, bonecos, personagem,
   ajudantes, partículas e moedas. */
import { SEG, HALF, VN, NV, PLAZA, LAKE, MP, BP, PP, clamp, lerp, rnd } from './config.js';
import { S } from './state.js';
import { G, SN, H, samp } from './terrain.js';
import { THREE, scene, M, mat, mesh, B, SP, CY } from './scene.js';

/* ---------- chão e camada de neve ---------- */
function grid(){const g=new THREE.PlaneGeometry(SEG,SEG,SEG,SEG),p=g.attributes.position;for(let k=0;k<NV;k++)p.setXYZ(k,-HALF+k%VN,G[k],-HALF+Math.floor(k/VN));
  g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(NV*3),3));return g}
const gG=grid(),gc=gG.attributes.color,col=new THREE.Color();
for(let k=0;k<NV;k++){const i=k%VN,j=Math.floor(k/VN),x=-HALF+i,z=-HALF+j;
  const sl=Math.abs(G[Math.min(NV-1,k+1)]-G[k])+Math.abs(G[Math.min(NV-1,k+VN)]-G[k]);
  if(Math.hypot(x-LAKE.x,z-LAKE.z)<7.6)col.set(0x8fc4e8);else if(Math.hypot(x-PLAZA.x,z-PLAZA.z)<7)col.set((i+j)%2?0xb1aa9e:0x9d968b);
  else if(sl>1.1)col.set(0x7d7f86);else col.set(((i*7+j*13)%5)<2?0x5a9644:0x67a650);gc.setXYZ(k,col.r,col.g,col.b)}
gG.computeVertexNormals();const groundMesh=mesh(gG,new THREE.MeshLambertMaterial({vertexColors:true}),0,0,0,false);scene.add(groundMesh);
const gS=grid(),snowMesh=mesh(gS,new THREE.MeshLambertMaterial({vertexColors:true}),0,0,0,false);scene.add(snowMesh);
const farM=M(0xeef5ff);[[0,-170,600,260],[0,170,600,260],[-170,0,260,80],[170,0,260,80]].forEach(([x,z,w,d])=>{const f=mesh(new THREE.PlaneGeometry(w,d),farM,x,4.6,z,false);f.rotation.x=-Math.PI/2;scene.add(f)});
let normT=0;
export function updSnow(dt){const p=gS.attributes.position;for(let k=0;k<NV;k++)p.setY(k,SN[k]>.015?G[k]+SN[k]:G[k]-.12);p.needsUpdate=true;
  if((normT+=dt)>.2){normT=0;gS.computeVertexNormals();const c=gS.attributes.color;for(let k=0;k<NV;k++){const t=clamp(SN[k]/.6);c.setXYZ(k,lerp(.8,1,t),lerp(.87,1,t),lerp(.96,1,t))}c.needsUpdate=true}}

/* ---------- árvores e pedras ---------- */
export const colliders=[];
for(let n=0;n<220&&colliders.length<46;n++){const x=(rnd()-.5)*68,z=(rnd()-.5)*68;
  if(Math.hypot(x-PLAZA.x,z-PLAZA.z)<11||Math.hypot(x-LAKE.x,z-LAKE.z)<10||colliders.some(c=>Math.hypot(c.x-x,c.z-z)<3.2))continue;
  const s=.8+rnd()*.7,t=new THREE.Group();t.add(mesh(CY(.15,.22,1,6),mat.wood,0,.5,0));
  [[1.3,1.6,1.4],[1,1.4,2.3],[.65,1.1,3.1]].forEach(([r,h,y],i)=>{t.add(mesh(new THREE.ConeGeometry(r,h,8),i%2?mat.pine2:mat.pine,0,y,0));t.add(mesh(new THREE.ConeGeometry(r*.55,h*.45,8),mat.snow,0,y+h*.3,0))});
  t.scale.setScalar(s);t.rotation.y=rnd()*6;t.position.set(x,H(x,z)-.1,z);scene.add(t);colliders.push({x,z,r:.55*s})}
for(let n=0;n<14;n++){const x=(rnd()-.5)*64,z=(rnd()-.5)*64;if(Math.hypot(x-PLAZA.x,z-PLAZA.z)<10)continue;
  const r=mesh(new THREE.DodecahedronGeometry(.6+rnd()*.7),mat.stone,x,H(x,z)+.2,z);r.rotation.set(rnd()*3,rnd()*3,0);scene.add(r)}

function signTex(txt,bg,fg){const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,512,128);
  x.fillStyle=fg;x.font='700 58px Fredoka, Nunito, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(txt,256,68);return new THREE.CanvasTexture(c)}
function sign(txt,w,x,y,z){const s=new THREE.Mesh(new THREE.PlaneGeometry(w,w/4),new THREE.MeshBasicMaterial({map:signTex(txt,'#13203b','#ffffff')}));s.position.set(x,y,z);return s}

/* ---------- máquina ---------- */
const mach=new THREE.Group();mach.position.set(MP.x,0,MP.z);scene.add(mach);
mach.add(mesh(B(3,2.4,2.4),mat.red,0,1.2,0),mesh(B(3.2,.3,2.6),mat.red2,0,2.5,0));
const funnel=mesh(new THREE.CylinderGeometry(1.3,.5,1.3,18,1,true),new THREE.MeshLambertMaterial({color:0xd9e8ff,side:THREE.DoubleSide}),0,3.3,0);mach.add(funnel);
export const heap=mesh(SP(1,16,8),mat.snow,0,3.2,0);heap.scale.set(1,.01,1);mach.add(heap);
export const gear=new THREE.Group();gear.position.set(-.6,1.1,1.22);mach.add(gear);
gear.add(mesh(CY(.5,.5,.12,12),mat.gold));for(let i=0;i<8;i++){const t=mesh(B(.2,.12,.22),mat.gold);const a=i/8*Math.PI*2;t.position.set(Math.cos(a)*.55,0,Math.sin(a)*.55);t.rotation.y=-a;gear.add(t)}
gear.rotation.x=Math.PI/2;
export const lamp=mesh(SP(.16),new THREE.MeshBasicMaterial({color:0x4a5c88}),.7,1.45,1.22);mach.add(lamp);
mach.add(mesh(B(.9,.5,.1),new THREE.MeshLambertMaterial({color:0x0d1830}),.6,1.05,1.22));
export const prog=mesh(B(.8,.38,.05),new THREE.MeshBasicMaterial({color:0x9fd3ff}),.6,1.05,1.28,false);prog.scale.x=.001;mach.add(prog);
mach.add(mesh(B(3.3,.25,1),new THREE.MeshLambertMaterial({color:0x3a4d7a}),2.6,.55,-.6));
mach.add(mesh(CY(.18,.22,1.2,8),mat.dark,1,3.2,-.7));
const ms=sign('MÁQUINA DE BONECOS',3.2,0,3.4,1.25);ms.position.y=-.9+1.9;ms.position.set(0,2.05,1.23);ms.scale.setScalar(.85);mach.add(ms);
colliders.push({x:MP.x,z:MP.z,r:1.9});
/* plataforma e banca */
const plat=mesh(B(4.6,.25,2.8),mat.wood,PP.x,.12,PP.z);scene.add(plat);colliders.push({x:PP.x-1.2,z:PP.z,r:1.4},{x:PP.x+1.2,z:PP.z,r:1.4});
const menGroup=new THREE.Group();scene.add(menGroup);
const stall=new THREE.Group();stall.position.set(BP.x,0,BP.z);scene.add(stall);
stall.add(mesh(B(2.6,1,1.1),mat.wood,0,.5,.3));[[-1.2,-.4],[1.2,-.4],[-1.2,.8],[1.2,.8]].forEach(([x,z])=>stall.add(mesh(CY(.07,.07,2.6,6),mat.dark,x,1.3,z)));
const stripe=(()=>{const c=document.createElement('canvas');c.width=256;c.height=32;const x=c.getContext('2d');for(let i=0;i<8;i++){x.fillStyle=i%2?'#fff':'#e5483d';x.fillRect(i*32,0,32,32)}return new THREE.CanvasTexture(c)})();
const awn=mesh(B(2.9,.12,1.6),new THREE.MeshLambertMaterial({map:stripe}),0,2.6,.2);awn.rotation.x=.18;stall.add(awn);
const ss2=sign('VENDAS',1.6,0,1.15,.87);ss2.position.set(0,.6,.87);stall.add(ss2);
colliders.push({x:BP.x,z:BP.z+.2,r:1.6});

/* ---------- bonecos de neve ---------- */
function snowman(l){const g=new THREE.Group(),w=l>=7?mat.ice:mat.snow;
  g.add(mesh(SP(.45),w,0,.4,0),mesh(SP(.33),w,0,1,0),mesh(SP(.24),w,0,1.45,0));
  g.add(mesh(SP(.035,6,4),mat.black,-.08,1.5,.21),mesh(SP(.035,6,4),mat.black,.08,1.5,.21));
  if(l>=1){const n=mesh(new THREE.ConeGeometry(.05,.28,8),mat.orange,0,1.44,.34);n.rotation.x=Math.PI/2;g.add(n)}
  if(l>=2)[.88,1.02,1.16].forEach(y=>g.add(mesh(SP(.04,6,4),mat.black,0,y,.32)));
  if(l>=3){const s=mesh(new THREE.TorusGeometry(.22,.06,6,14),mat.red,0,1.25,0);s.rotation.x=Math.PI/2;g.add(s,mesh(B(.1,.3,.06),mat.red,.12,1.1,.22))}
  if(l>=4)g.add(mesh(CY(.3,.3,.04,14),mat.black,0,1.66,0),mesh(CY(.18,.18,.32,14),mat.black,0,1.84,0),mesh(CY(.185,.185,.07,14),mat.red,0,1.72,0));
  if(l>=5){const b=mesh(CY(.03,.03,1.5,6),mat.wood,.5,.9,0);b.rotation.z=-.3;g.add(b,mesh(new THREE.ConeGeometry(.15,.35,8),mat.yellow,.72,.18,0))}
  if(l>=6){const k=new THREE.Group();k.add(mesh(SP(.22),w,0,.2,0),mesh(SP(.15),w,0,.5,0));k.position.set(-.65,0,.1);g.add(k)}
  return g}
let menKey='';
export const resetMen=()=>{menKey=''};
export function showMen(recent){const n=Math.min(12,S.men||(recent?1:0)),key=n+':'+S.deco;if(key===menKey)return;menKey=key;
  menGroup.clear();for(let i=0;i<n;i++){const s=snowman(S.deco);s.scale.setScalar(.55);s.position.set(PP.x-1.65+(i%4)*1.1,.25,PP.z-.85+Math.floor(i/4)*.85);s.rotation.y=.2*Math.sin(i*3);menGroup.add(s)}}

/* ---------- personagem ---------- */
function person(coat,pants,hat,sc=1){const g=new THREE.Group(),P={g};
  const leg=x=>{const p=new THREE.Group();p.position.set(x,.8,0);p.add(mesh(B(.2,.72,.22),pants,0,-.36,0),mesh(B(.24,.16,.32),mat.dark,0,-.74,.04));g.add(p);return p};
  const arm=x=>{const p=new THREE.Group();p.position.set(x,1.45,0);p.add(mesh(CY(.09,.09,.6,8),coat,0,-.3,0),mesh(SP(.11,8,6),hat,0,-.62,0));g.add(p);return p};
  P.legL=leg(-.14);P.legR=leg(.14);P.armL=arm(-.42);P.armR=arm(.42);
  g.add(mesh(CY(.3,.36,.8,14),coat,0,1.17,0),mesh(SP(.27,16,12),mat.skin,0,1.8,0));
  g.add(mesh(SP(.035,6,4),mat.black,-.09,1.84,.24),mesh(SP(.035,6,4),mat.black,.09,1.84,.24),mesh(SP(.05,8,6),M(0xf29a8a),0,1.77,.27));
  g.add(mesh(new THREE.SphereGeometry(.29,16,8,0,Math.PI*2,0,Math.PI/2),hat,0,1.84,0),mesh(SP(.1,8,6),mat.snow,0,2.15,0));
  const br=mesh(new THREE.TorusGeometry(.27,.06,6,16),hat,0,1.86,0);br.rotation.x=Math.PI/2;g.add(br);
  const sc2=mesh(new THREE.TorusGeometry(.24,.08,6,16),mat.yellow,0,1.55,0);sc2.rotation.x=Math.PI/2;g.add(sc2,mesh(B(.12,.35,.07),mat.yellow,.12,1.38,.24));
  g.scale.setScalar(sc);return P}
export const me=person(mat.red,M(0x2a3f75),mat.blue);scene.add(me.g);
const bag=new THREE.Group();bag.position.set(0,1.2,-.36);bag.add(mesh(B(.48,.55,.26),mat.wood));export const bagSnow=mesh(SP(.22,10,8),mat.snow,0,.3,0);bag.add(bagSnow);me.g.add(bag);
const toolHold=new THREE.Group();toolHold.position.y=-.62;me.armR.add(toolHold);
export function buildTool(){toolHold.clear();const i=S.tool;if(i===0)return;
  if(i<3){const w=i===1?.32:.55;toolHold.add(mesh(CY(.035,.035,1.1,6),mat.wood,0,-.45,0),mesh(B(w,.42,.04),mat.gray,0,-1.1,.04))}
  else{const c=[mat.orange,mat.red2,mat.yellow][i-3],s=1+(i-3)*.25;const b=mesh(B(.32*s,.32*s,.5*s),c,0,-.2,.05);const t=mesh(CY(.09*s,.12*s,.9*s,8),mat.black,0,-.75,.1);toolHold.add(b,t)}}
export const ring=new THREE.Mesh(new THREE.RingGeometry(.85,1,40),new THREE.MeshBasicMaterial({color:0x2f5fb3,transparent:true,opacity:.45,depthWrite:false}));ring.rotation.x=-Math.PI/2;scene.add(ring);
export const marker=mesh(new THREE.ConeGeometry(.45,.9,12),new THREE.MeshBasicMaterial({color:0xffd166}),0,0,0,false);marker.rotation.x=Math.PI;scene.add(marker);

/* ---------- ajudantes ---------- */
function helperMesh(t){const g=new THREE.Group();let rot=[];
  if(t===0){const p=person(M(0x3f9b56),M(0x2a3f75),mat.yellow,.62);g.add(p.g);return{g,p}}
  if(t===1){g.add(mesh(B(.7,.7,.6),mat.gray,0,.65,0),mesh(B(.5,.4,.45),mat.gray,0,1.25,0),mesh(B(.32,.08,.05),mat.cyan,0,1.28,.24),mesh(CY(.02,.02,.4,4),mat.black,0,1.6,0),mesh(SP(.06,6,4),mat.red,0,1.82,0));
    g.add(mesh(CY(.18,.18,.75,10),mat.black,-.3,.18,0),mesh(CY(.18,.18,.75,10),mat.black,.3,.18,0));g.children.slice(-2).forEach(m=>m.rotation.z=Math.PI/2);return{g}}
  if(t===2){g.add(mesh(B(.5,.18,.5),mat.blue,0,0,0));[[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([a,b])=>{g.add(mesh(B(.7,.05,.05),mat.black,a*.25,0,b*.25));const r=mesh(CY(.28,.28,.02,12),new THREE.MeshLambertMaterial({color:0xffffff,transparent:true,opacity:.6}),a*.45,.08,b*.45,false);g.add(r);rot.push(r)});return{g,rot}}
  g.add(mesh(B(1.4,.8,2),mat.yellow,0,.8,0),mesh(B(1.1,.9,.9),mat.yellow,0,1.65,-.3),mesh(B(1,.6,.05),new THREE.MeshLambertMaterial({color:0x9fd3ff}),0,1.7,.16),mesh(B(2,.6,.12),mat.gray,0,.4,1.2));
  [[-.75,.6],[.75,.6],[-.75,-.6],[.75,-.6]].forEach(([x,z])=>{const w=mesh(CY(.35,.35,.25,12),mat.black,x,.35,z);w.rotation.z=Math.PI/2;g.add(w)});return{g}}
export const HV=[]; // ajudantes visíveis (até 4 de cada tipo)
export function syncHelpers(){for(let t=0;t<4;t++){const want=Math.min(4,S.help[t]);let have=HV.filter(h=>h.t===t);
  while(have.length<want){const m=helperMesh(t),a=Math.random()*6;const h={t,...m,x:PLAZA.x+Math.cos(a)*5,z:PLAZA.z+Math.sin(a)*5,tx:0,tz:0,timer:0,ph:Math.random()*6};pickTarget(h);scene.add(h.g);HV.push(h);have.push(h)}}}
export function clearHelpers(){HV.forEach(h=>scene.remove(h.g));HV.length=0}
export function pickTarget(h){let best=-1,bk=0;for(let n=0;n<14;n++){const k=Math.floor(Math.random()*NV),i=k%VN,j=Math.floor(k/VN);if(i<6||j<6||i>SEG-6||j>SEG-6)continue;if(SN[k]>best){best=SN[k];bk=k}}
  h.tx=-HALF+bk%VN;h.tz=-HALF+Math.floor(bk/VN);h.timer=7}

/* ---------- partículas ---------- */
export const PN=1600,pg=new THREE.BufferGeometry(),pa=new Float32Array(PN*3),pv=new Float32Array(PN);
for(let i=0;i<PN;i++){pa[i*3]=(Math.random()-.5)*50;pa[i*3+1]=Math.random()*22;pa[i*3+2]=(Math.random()-.5)*50;pv[i]=1+Math.random()*1.5}
pg.setAttribute('position',new THREE.BufferAttribute(pa,3));
const flakes=new THREE.Points(pg,new THREE.PointsMaterial({color:0xffffff,size:.13,transparent:true,opacity:.9,depthWrite:false}));scene.add(flakes);
export const bits=[];for(let i=0;i<70;i++){const m=mesh(SP(.09,6,4),mat.snow,0,-50,0,false);scene.add(m);bits.push({m,vx:0,vy:0,vz:0,t:0})}
let bitI=0;export function spray(x,y,z,n){for(let i=0;i<n;i++){const b=bits[bitI++%bits.length];b.m.position.set(x+(Math.random()-.5),y,z+(Math.random()-.5));b.vx=(Math.random()-.5)*3;b.vy=3+Math.random()*3;b.vz=(Math.random()-.5)*3;b.t=.7}}

/* ---------- moedas ---------- */
// criadas depois de carregar o save, porque escolhem lugares com neve funda
export function makeCoins(){const coins=[];for(let i=0;i<8;i++){const m=mesh(CY(.28,.28,.07,18),mat.coin);m.rotation.z=Math.PI/2;scene.add(m);const c={m,x:0,z:0};placeCoin(c);coins.push(c)}return coins}
export function placeCoin(c){for(let n=0;n<40;n++){c.x=(Math.random()-.5)*62;c.z=(Math.random()-.5)*62;if(Math.hypot(c.x-PLAZA.x,c.z-PLAZA.z)>10&&samp(SN,c.x,c.z)>.35)break}}
