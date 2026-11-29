/* Controles: teclado, mouse (girar câmera e zoom) e toque (joystick + botão Escavar).
   O estado fica em `input`, lido pelo loop em main.js. */
import { $, clamp } from './config.js';
import { S } from './state.js';
import { renderer } from './scene.js';
import { toggleShop } from './ui.js';

export const input={keys:{},dig:false,yaw:0,pitch:.42,dist:9,joyX:0,joyY:0};
const keys=input.keys;
if(matchMedia('(pointer:coarse)').matches)document.body.classList.add('touch');
addEventListener('keydown',e=>{if(e.target.closest&&e.target.closest('#shop')&&e.code!=='Escape'&&e.code!=='KeyB')return;
  keys[e.code]=true;if(e.code==='Space'){input.dig=true;e.preventDefault()}if(e.code==='KeyB')toggleShop();if(e.code==='Escape')toggleShop(false);if(e.code.startsWith('Arrow'))e.preventDefault()});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='Space')input.dig=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;input.dig=false});
const cvs=renderer.domElement;let drag=null;
cvs.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,id:e.pointerId};try{cvs.setPointerCapture(e.pointerId)}catch(_){}cvs.focus()});
cvs.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;input.yaw-=(e.clientX-drag.x)*.006;input.pitch=clamp(input.pitch+(e.clientY-drag.y)*.004,.08,1.25);drag.x=e.clientX;drag.y=e.clientY});
const endDrag=()=>{drag=null};cvs.addEventListener('pointerup',endDrag);cvs.addEventListener('pointercancel',endDrag);
cvs.addEventListener('wheel',e=>{input.dist=clamp(input.dist+e.deltaY*.01,4.5,22);e.preventDefault()},{passive:false});
const joy=$('joy'),knob=$('knob');let joyId=null;
const joyMove=e=>{const r=joy.getBoundingClientRect();let dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;const l=Math.hypot(dx,dy),m=50;if(l>m){dx*=m/l;dy*=m/l}
  input.joyX=dx/m;input.joyY=dy/m;knob.style.transform=`translate(${dx}px,${dy}px)`};
joy.addEventListener('pointerdown',e=>{joyId=e.pointerId;joy.setPointerCapture(e.pointerId);joyMove(e)});
joy.addEventListener('pointermove',e=>{if(e.pointerId===joyId)joyMove(e)});
const joyEnd=()=>{joyId=null;input.joyX=input.joyY=0;knob.style.transform=''};joy.addEventListener('pointerup',joyEnd);joy.addEventListener('pointercancel',joyEnd);
const db=$('digBtn');db.addEventListener('pointerdown',e=>{input.dig=true;db.setPointerCapture(e.pointerId);e.preventDefault()});
['pointerup','pointercancel'].forEach(ev=>db.addEventListener(ev,()=>{input.dig=false}));db.addEventListener('contextmenu',e=>e.preventDefault());

export function initStart(){
  $('play').addEventListener('click',()=>{$('start').remove();S.started=true;cvs.focus()});
  if(S.started)$('play').textContent='Continuar';
}
