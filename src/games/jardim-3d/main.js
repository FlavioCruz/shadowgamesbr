/* Loop do jogo: carrega o save, simula cada quadro (neve, movimento, escavação, máquina,
   ajudantes, moedas, partículas, câmera) e desenha. */
import { TOOLS, HELP, KG, MP, BP, HR, HS, $, clamp, fmt, fmt1, R } from './config.js';
import { S, bagCap, mtime, mcount, mval, need } from './state.js';
import { G, SN, samp, digAt, snowfall } from './terrain.js';
import { THREE, scene, renderer, camera, sun } from './scene.js';
import { me, bagSnow, ring, marker, gear, lamp, prog, heap, colliders, HV, syncHelpers, pickTarget, showMen, buildTool, updSnow,
  pg, pa, pv, PN, bits, spray, makeCoins, placeCoin } from './models.js';
import { toast, floatAt, sell, renderShop, ui, promptText } from './ui.js';
import { input, initStart } from './input.js';
import { load, save } from './save.js';

load();
initStart();
buildTool();
const coins=makeCoins();
const keys=input.keys,V=new THREE.Vector3();

let bliz=0,nextBliz=120+Math.random()*90,walkT=0,digT=0,depT=0,gotAcc=0,gotT=0,lastSold=-9;
const P={x:S.px,z:S.pz,rot:Math.PI,y:0};
function step(dt,now){
  const {dig,yaw,pitch,dist,joyX,joyY}=input;
  /* neve caindo e nevasca */
  if(bliz>0){bliz-=dt;if(bliz<=0){toast('A nevasca passou.');scene.fog.near=35;scene.fog.far=95}}
  else if((nextBliz-=dt)<=0){bliz=35;nextBliz=150+Math.random()*120;toast('Nevasca! A neve vai acumular rápido.','warn');scene.fog.near=14;scene.fog.far=55}
  snowfall(.003*(bliz>0?7:1)*dt);
  /* movimento */
  let ix=joyX,iz=-joyY;if(keys.KeyW||keys.ArrowUp)iz+=1;if(keys.KeyS||keys.ArrowDown)iz-=1;if(keys.KeyD||keys.ArrowRight)ix+=1;if(keys.KeyA||keys.ArrowLeft)ix-=1;
  const il=Math.hypot(ix,iz);let moving=false;const under=samp(SN,P.x,P.z);
  if(il>.1){const n=Math.min(1,il),fx=-Math.sin(yaw),fz=-Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw);let mx=(fx*iz+rx*ix)/il,mz=(fz*iz+rz*ix)/il;
    const sp=(keys.ShiftLeft||keys.ShiftRight?7.5:4.8)*n/(1+under*1.8*Math.pow(.62,S.boots))*(dig?.45:1);
    P.x=clamp(P.x+mx*sp*dt,-34,34);P.z=clamp(P.z+mz*sp*dt,-34,34);
    for(const c of colliders){const dx=P.x-c.x,dz=P.z-c.z,d=Math.hypot(dx,dz),m=c.r+.45;if(d<m&&d>1e-4){P.x=c.x+dx/d*m;P.z=c.z+dz/d*m}}
    let tr=Math.atan2(mx,mz),dr=tr-P.rot;dr=Math.atan2(Math.sin(dr),Math.cos(dr));P.rot+=dr*Math.min(1,dt*12);moving=true;walkT+=dt*sp*2.2;
    if(under>.25)digAt(P.x,P.z,.6,.5,dt,null)}
  P.y=samp(G,P.x,P.z)+samp(SN,P.x,P.z)*.45;me.g.position.set(P.x,P.y,P.z);me.g.rotation.y=P.rot;
  /* escavar */
  const T=TOOLS[S.tool],off=T.r*.55+.75,dx=P.x+Math.sin(P.rot)*off,dz=P.z+Math.cos(P.rot)*off,surf=samp(G,dx,dz)+samp(SN,dx,dz);
  ring.position.set(dx,surf+.06,dz);ring.scale.setScalar(T.r);ring.material.opacity=dig?.75:.35;
  const sw=moving?Math.sin(walkT):0;me.legL.rotation.x=sw*.7;me.legR.rotation.x=-sw*.7;
  if(dig){digT+=dt*9;const a=-1.1-Math.abs(Math.sin(digT))*.7;me.armR.rotation.x=a;me.armL.rotation.x=a*.8;
    const room=bagCap()-S.bag;if(room<=.01)toast('Mochila cheia! Leve a neve até a máquina.','warn','full');
    else{const got=digAt(dx,dz,T.r,T.p,dt,room);S.bag+=got;gotAcc+=got;if(got>0&&Math.random()<dt*25)spray(dx,surf,dz,1+S.tool)}}
  else{me.armR.rotation.x=-sw*.6;me.armL.rotation.x=sw*.6}
  if(now-gotT>450&&gotAcc>.5){floatAt(P.x,P.y+2.4,P.z,'+'+fmt1(gotAcc)+' kg','#ffffff');gotAcc=0;gotT=now}
  const bf=clamp(S.bag/bagCap());bagSnow.scale.set(.3+bf,.15+bf,.3+bf);bagSnow.visible=bf>.01;
  /* depositar e vender */
  const dM=Math.hypot(P.x-MP.x,P.z-MP.z),dB=Math.hypot(P.x-BP.x,P.z-BP.z);
  if(dM<3.6&&S.bag>.5&&now-depT>300){depT=now;S.hop+=S.bag;floatAt(MP.x,4.5,MP.z,'+'+fmt(S.bag)+' kg no funil','#9fd3ff');S.bag=0}
  if(dB<3.3&&S.men>0)sell();
  /* máquina */
  if(!S.busy){if(S.hop>=need()){S.hop-=need();S.busy=true;S.prog=0}}
  else{S.prog+=dt/mtime();if(S.prog>=1){const m=mcount();S.busy=false;S.prog=0;S.made+=m;if(S.auto){S.money+=m*mval();lastSold=now}else{S.men+=m;S.stock+=m*mval()}}}
  showMen(S.auto&&now-lastSold<900);
  gear.rotation.y+=S.busy?dt*3:0;lamp.material.color.set(S.busy?0x7dff9a:0x4a5c88);prog.scale.x=Math.max(.001,S.busy?S.prog:0);prog.position.x=.6-.4*(1-prog.scale.x);
  heap.scale.y=Math.min(.5,S.hop/need()*.08+.01);$('sProg').style.width=(S.busy?S.prog*100:0)+'%';
  /* ajudantes */
  for(const h of HV){const tot=HELP[h.t].k*S.help[h.t],vis=Math.max(1,Math.min(4,S.help[h.t]));h.timer-=dt;
    const ddx=h.tx-h.x,ddz=h.tz-h.z,d=Math.hypot(ddx,ddz);
    if(d>.6){const s=HS[h.t]*dt;h.x+=ddx/d*Math.min(s,d);h.z+=ddz/d*Math.min(s,d);h.g.rotation.y=Math.atan2(ddx,ddz);if(h.p){const w=Math.sin(now*.012+h.ph);h.p.legL.rotation.x=w*.7;h.p.legR.rotation.x=-w*.7;h.p.armR.rotation.x=-w*.5}}
    else{const r=HR[h.t];S.hop+=digAt(h.x,h.z,r,tot/vis/KG/(Math.PI*r*r/3),dt,null);if(h.p)h.p.armR.rotation.x=-1.2-Math.abs(Math.sin(now*.01+h.ph))*.6;if(Math.random()<dt*6)spray(h.x,samp(G,h.x,h.z)+samp(SN,h.x,h.z),h.z,1)}
    if(h.timer<=0||(d<=.6&&samp(SN,h.x,h.z)<.08))pickTarget(h);
    const gy=samp(G,h.x,h.z)+samp(SN,h.x,h.z)*(h.t===3?.2:.4);h.g.position.set(h.x,h.t===2?gy+2.4+Math.sin(now*.003+h.ph)*.2:gy,h.z);if(h.rot)h.rot.forEach(r=>r.rotation.y+=dt*30)}
  /* moedas */
  for(const c of coins){const s=samp(SN,c.x,c.z);c.m.visible=s<.22;c.m.position.set(c.x,samp(G,c.x,c.z)+s+.45+Math.sin(now*.004)*.1,c.z);c.m.rotation.y+=dt*2.5;
    if(c.m.visible&&Math.hypot(P.x-c.x,P.z-c.z)<1.2){const v=Math.max(5,Math.round(mval()*mcount()*5));S.money+=v;toast(`Achou uma moeda enterrada! +${R(v)}`,'gold');floatAt(c.x,c.m.position.y+1,c.z,'+'+R(v),'#ffd166');placeCoin(c)}}
  /* seta de objetivo */
  let tg=null;if(S.bag>=bagCap()*.98)tg=MP;else if(S.men>0&&!S.auto)tg=BP;marker.visible=!!tg;if(tg)marker.position.set(tg.x,5.3+Math.sin(now*.005)*.3,tg.z);
  /* partículas */
  for(const b of bits){if(b.t<=0)continue;b.t-=dt;b.vy-=14*dt;b.m.position.x+=b.vx*dt;b.m.position.y+=b.vy*dt;b.m.position.z+=b.vz*dt;if(b.t<=0)b.m.position.y=-50}
  const fs=bliz>0?2.4:1;for(let i=0;i<PN;i++){let x=pa[i*3],y=pa[i*3+1],z=pa[i*3+2];y-=pv[i]*fs*dt;x+=Math.sin(now*.001+i)*.4*dt+(bliz>0?3*dt:0);
    if(y<P.y-4)y+=22;if(x-P.x>25)x-=50;else if(x-P.x<-25)x+=50;if(z-P.z>25)z-=50;else if(z-P.z<-25)z+=50;pa[i*3]=x;pa[i*3+1]=y;pa[i*3+2]=z}
  pg.attributes.position.needsUpdate=true;
  /* câmera */
  const ty=P.y+1.4,cd=Math.cos(pitch)*dist,cx=P.x+Math.sin(yaw)*cd,cz=P.z+Math.cos(yaw)*cd;let cy=ty+Math.sin(pitch)*dist;
  cy=Math.max(cy,samp(G,cx,cz)+samp(SN,cx,cz)+.7);V.set(cx,cy,cz);camera.position.lerp(V,1-Math.exp(-dt*10));camera.lookAt(P.x,ty,P.z);
  sun.position.set(P.x+18,P.y+30,P.z+12);sun.target.position.set(P.x,P.y,P.z);
  S.px=P.x;S.pz=P.z}

syncHelpers();renderShop();ui();
let last=performance.now(),uiT=0,saveT=0;
function frame(t){const dt=Math.min(.05,(t-last)/1000);last=t;step(dt,t);updSnow(dt);renderer.render(scene,camera);
  if((uiT+=dt)>.15){uiT=0;ui();promptText(P,bliz)}if((saveT+=dt)>5){saveT=0;save()}requestAnimationFrame(frame)}
camera.position.set(P.x,P.y+5,P.z+9);
requestAnimationFrame(frame);addEventListener('pagehide',save);
