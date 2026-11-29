/* Interface por cima do 3D: HUD, loja, toasts, números flutuantes e mensagem de dica. */
import { TOOLS, HELP, DECO, BAGS, MP, BP, $, fmt, fmt1, R } from './config.js';
import { S, resetState, bagCap, mtime, mcount, mval, need, speedCost, moldCost, helpCost, bootCost } from './state.js';
import { newSnow } from './terrain.js';
import { THREE, renderer, camera } from './scene.js';
import { buildTool, syncHelpers, clearHelpers, resetMen } from './models.js';
import { save, wipe } from './save.js';

/* ---------- toasts e números flutuantes ---------- */
const lastToast={};
export function toast(msg,cls='',key){const now=performance.now();if(key){if(now-(lastToast[key]||0)<3000)return;lastToast[key]=now}
  const t=document.createElement('div');t.className='toast '+cls;t.textContent=msg;$('toasts').prepend(t);const ts=$('toasts').children;while(ts.length>3)ts[ts.length-1].remove();setTimeout(()=>t.remove(),2800)}
const V=new THREE.Vector3();
export function floatAt(x,y,z,txt,color){V.set(x,y,z).project(camera);if(V.z>1)return;const d=document.createElement('div');d.className='float';d.textContent=txt;d.style.color=color;
  d.style.left=(V.x+1)/2*innerWidth+'px';d.style.top=(1-V.y)/2*innerHeight+'px';document.body.appendChild(d);setTimeout(()=>d.remove(),1200)}

/* ---------- loja ---------- */
let tab='tools';
function item(k,title,desc,cost,state,lvl=''){const p=state==='own'?'Comprada':state==='max'?'Máximo':R(cost);
  return`<button class="item ${state!=='buy'?'owned':''}" data-k="${k}" data-cost="${state==='buy'?cost:-1}"><span><b>${title}</b>${lvl?`<span class="lvl">${lvl}</span>`:''}</span><span class="price">${p}</span><small>${desc}</small></button>`}
export function renderShop(){let h='';
  if(tab==='tools')h=TOOLS.map((t,i)=>i?item('tool:'+i,t.n,`${t.d} Alcance ${fmt1(t.r)} m · força ${fmt1(t.p)}`,t.c,i<=S.tool?'own':'buy'):'').join('');
  if(tab==='help')h=HELP.map((t,i)=>item('help:'+i,t.n,`${t.d} +${fmt1(t.k)} kg/s cada`,helpCost(i),'buy',S.help[i]?'× '+S.help[i]:'')).join('');
  if(tab==='mach'){const nd=DECO[S.deco+1];
    h=item('deco',nd?nd.n:'Decoração',nd?`Bonecos mais caprichados valem ${R(nd.v)} cada (hoje: ${R(mval())}).`:'Seus bonecos já são obras de arte.',nd?nd.c:0,nd?'buy':'max',DECO[S.deco].n)
     +item('speed','Motor turbo',`Cada boneco fica pronto 18% mais rápido. Agora: ${fmt1(mtime())} s.`,speedCost(),S.speed>=14?'max':'buy','nível '+S.speed)
     +item('mold','Moldes extras',`Mais um boneco por ciclo (usa +5 kg). Agora: ${mcount()} por ciclo.`,moldCost(),S.molds>=5?'max':'buy',mcount()+' molde'+(mcount()>1?'s':''))
     +item('auto','Vendedor automático','Vende cada boneco assim que sai da máquina. Sem precisar ir até a banca.',400,S.auto?'own':'buy')}
  if(tab==='equip'){const nb=BAGS[S.bagL+1];
    h=item('bag',nb?nb.n:'Mochila',nb?`Carrega até ${fmt(nb.v)} kg de neve (hoje: ${fmt(bagCap())} kg).`:'Cabe o inverno inteiro.',nb?nb.c:0,nb?'buy':'max',BAGS[S.bagL].n)
     +item('boots','Botas de neve','Você afunda menos e anda mais rápido na neve funda.',bootCost(),S.boots>=5?'max':'buy','nível '+S.boots)}
  $('list').innerHTML=h;refreshShop()}
function refreshShop(){for(const b of $('list').querySelectorAll('.item')){const c=+b.dataset.cost;b.disabled=c<0||S.money<c}}
function pay(c){if(S.money<c)return false;S.money-=c;return true}
function buy(k){const[a,b]=k.split(':'),i=+b;
  if(a==='tool'){if(i<=S.tool||!pay(TOOLS[i].c))return;S.tool=i;buildTool();toast('Nova ferramenta: '+TOOLS[i].n+'!','gold')}
  else if(a==='help'){if(!pay(helpCost(i)))return;S.help[i]++;syncHelpers();toast(HELP[i].n+' chegou para ajudar!')}
  else if(a==='deco'){const d=DECO[S.deco+1];if(!d||!pay(d.c))return;S.deco++;resetMen();toast('Novo modelo: '+d.n+'!','gold')}
  else if(a==='speed'){if(S.speed>=14||!pay(speedCost()))return;S.speed++}
  else if(a==='mold'){if(S.molds>=5||!pay(moldCost()))return;S.molds++}
  else if(a==='auto'){if(S.auto||!pay(400))return;S.auto=true;sell(true)}
  else if(a==='bag'){const n=BAGS[S.bagL+1];if(!n||!pay(n.c))return;S.bagL++}
  else if(a==='boots'){if(S.boots>=5||!pay(bootCost()))return;S.boots++}
  renderShop();ui();save()}
$('list').addEventListener('click',e=>{const b=e.target.closest('.item');if(b&&!b.disabled)buy(b.dataset.k)});
document.querySelectorAll('.tab').forEach(t=>t.addEventListener('click',()=>{tab=t.dataset.tab;document.querySelectorAll('.tab').forEach(x=>x.setAttribute('aria-selected',x===t));renderShop()}));
export const toggleShop=v=>{$('shop').classList.toggle('open',v);if($('shop').classList.contains('open'))renderShop();else renderer.domElement.focus()};
$('shopBtn').addEventListener('click',()=>toggleShop());$('closeShop').addEventListener('click',()=>toggleShop(false));
export function sell(silent){if(!S.men)return;S.money+=S.stock;if(!silent){toast(`Vendeu ${fmt(S.men)} boneco${S.men>1?'s':''} por ${R(S.stock)}!`,'gold');floatAt(BP.x,3,BP.z,'+'+R(S.stock),'#ffd166')}S.men=0;S.stock=0;save()}
let armed=0;$('reset').addEventListener('click',()=>{const r=$('reset');
  if(performance.now()-armed<3000){resetState();newSnow();wipe();clearHelpers();buildTool();resetMen();r.classList.remove('arm');r.textContent='Recomeçar do zero';renderShop();ui();return}
  armed=performance.now();r.classList.add('arm');r.textContent='Clique de novo para apagar tudo';setTimeout(()=>{r.classList.remove('arm');r.textContent='Recomeçar do zero'},3000)});

/* ---------- HUD ---------- */
export function ui(){$('sMoney').textContent=R(S.money);$('sBag').textContent=`${fmt(S.bag)} / ${fmt(bagCap())} kg`;$('sBagName').textContent=BAGS[S.bagL].n;
  const f=S.bag/bagCap();$('sBar').firstElementChild.style.width=Math.min(100,f*100)+'%';$('sBar').classList.toggle('full',f>.98);
  $('sHop').textContent=fmt(S.hop)+' kg';$('sMen').textContent=S.auto?'venda automática':`${fmt(S.men)}${S.men?' · '+R(S.stock):''}`;refreshShop()}

export function promptText(P,bliz){const p=$('prompt');let t,w=false;const dM=Math.hypot(P.x-MP.x,P.z-MP.z);
  if(S.bag>=bagCap()*.98){t='Mochila cheia! Siga a seta até a máquina de bonecos';w=true}
  else if(S.men>0&&!S.auto){t=`${fmt(S.men)} boneco${S.men>1?'s':''} pronto${S.men>1?'s':''}! Vá até a banca de VENDAS`;w=true}
  else if(dM<5&&S.hop<need()&&!S.busy&&S.bag<1)t='O funil está vazio: cave mais neve e traga para cá';
  else if(bliz>0)t='Nevasca! Aproveite: a neve está acumulando';
  else t=document.body.classList.contains('touch')?'Segure Escavar para tirar a neve à sua frente':'Segure Espaço para escavar · neve funda deixa você lento';
  p.textContent=t;p.classList.toggle('warn',w)}
