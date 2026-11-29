/* Jardim Nevado (2D): jogo incremental visto de cima, desenhado em canvas.
   Save em localStorage na chave 'jardimNevado.v1' (mantida para não perder o progresso antigo).
   O save guarda o estado S, a neve (grid, em décimos) e a versão do formato (ver). */
import './style.css';

const $=id=>document.getElementById(id);
const GW=48,GH=28,N=GW*GH,MAXD=10,KEY='jardimNevado.v1',SAVE_VERSION=1;
const TOOLS=[
  {n:'Mãos',r:0,p:1,c:0,d:'Uma célula por vez. É de graça, mas congela os dedos.'},
  {n:'Pá pequena',r:1,p:1,c:20,d:'Limpa uma área 3×3 a cada passada.'},
  {n:'Pá larga',r:1,p:2.5,c:160,d:'Mesma área, mas tira o dobro e meio de neve.'},
  {n:'Soprador de neve',r:2,p:3.5,c:1300,d:'Raio maior e muito mais força.'},
  {n:'Limpa-neve a gasolina',r:3,p:5,c:10000,d:'Ronca alto e engole a neve de uma faixa larga.'},
  {n:'Trator limpa-neve',r:5,p:8,c:85000,d:'Uma lâmina gigante. O jardim treme.'}];
const HELP=[
  {n:'Criança do vizinho',k:.6,c:40,d:'Ganha uns trocados e limpa devagarinho.'},
  {n:'Robô com pá',k:5,c:550,d:'Nunca reclama do frio.'},
  {n:'Drone soprador',k:35,c:7000,d:'Sobrevoa o jardim soprando neve para o depósito.'},
  {n:'Frota de tratores',k:280,c:100000,d:'Uma equipe inteira trabalhando sem parar.'}];
const DECO=[
  {n:'Bola simples',v:2,c:0},{n:'Nariz de cenoura',v:4,c:60},{n:'Botões de carvão',v:7,c:320},
  {n:'Cachecol vermelho',v:12,c:1600},{n:'Cartola',v:22,c:7500},{n:'Vassoura',v:40,c:32000},
  {n:'Família de bonecos',v:75,c:130000},{n:'Escultura de gelo',v:140,c:520000}];
const CAPS=[
  {n:'Balde',v:40,c:0},{n:'Carrinho de mão',v:120,c:25},{n:'Caçamba',v:400,c:150},{n:'Contêiner',v:1500,c:900},
  {n:'Silo',v:6000,c:5000},{n:'Galpão refrigerado',v:25000,c:28000},{n:'Geleira particular',v:100000,c:150000}];
const fresh=()=>({money:0,snow:0,men:0,stock:0,tool:0,cap:0,speed:0,molds:0,deco:0,auto:false,cloud:0,help:[0,0,0,0],busy:false,prog:0,made:0,started:false});
let S=fresh(),grid=new Float32Array(N);
const newGrid=()=>{for(let i=0;i<N;i++)grid[i]=6+Math.random()*4};
try{const d=JSON.parse(localStorage.getItem(KEY)||'null');
  if(d){Object.assign(S,d);if(Array.isArray(d.grid)&&d.grid.length===N)grid=Float32Array.from(d.grid,v=>v/10);else newGrid();delete S.grid;delete S.ver}else newGrid();
}catch(e){newGrid()}
while(S.help.length<HELP.length)S.help.push(0);
function save(){try{localStorage.setItem(KEY,JSON.stringify({...S,grid:Array.from(grid,v=>Math.round(v*10)),ver:SAVE_VERSION}))}catch(e){}}

const cap=()=>CAPS[S.cap].v, mtime=()=>4*Math.pow(.82,S.speed), mcount=()=>1+S.molds, mval=()=>DECO[S.deco].v;
const need=()=>5*mcount(), fall=()=>2*Math.pow(1.7,S.cloud), helpRate=()=>HELP.reduce((a,h,i)=>a+h.k*S.help[i],0);
const speedCost=()=>Math.round(30*Math.pow(1.75,S.speed)), moldCost=()=>Math.round(250*Math.pow(3.2,S.molds));
const helpCost=i=>Math.round(HELP[i].c*Math.pow(1.15,S.help[i])), cloudCost=()=>Math.round(80*Math.pow(2.3,S.cloud));
const NF=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0}),NC=new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:1});
const fmt=n=>Math.abs(n)<10000?NF.format(Math.floor(n)):NC.format(n);
const fmt1=n=>n<10?n.toLocaleString('pt-BR',{maximumFractionDigits:1}):fmt(n);
const R=n=>'R$ '+fmt(n);

/* ---------- toasts ---------- */
const lastToast={};
function toast(msg,cls='',key){const now=performance.now();if(key){if(now-(lastToast[key]||0)<2500)return;lastToast[key]=now}
  const t=document.createElement('div');t.className='toast '+cls;t.textContent=msg;$('toasts').prepend(t);
  const ts=$('toasts').children;while(ts.length>4)ts[ts.length-1].remove();setTimeout(()=>t.remove(),2800)}

/* ---------- jardim ---------- */
const cv=$('cv'),ctx=cv.getContext('2d'),ground=document.createElement('canvas');let cs=10,dpr=1;
const BEDS=[[4,3,6,4],[38,3,6,4],[4,21,6,4],[38,21,6,4]];
const TREES=[[3,13.5],[44.5,13.5],[14,4],[34,4],[14,24],[34,24],[8,10],[40,17]];
function cellType(x,y){if(x===0||y===0||x===GW-1||y===GH-1)return'hedge';
  for(const b of BEDS)if(x>=b[0]&&x<b[0]+b[2]&&y>=b[1]&&y<b[1]+b[3])return'bed';
  if(y===13||y===14||x===23||x===24)return'path';return((x>>1)+(y>>1))%2?'g1':'g2'}
function paintGround(){ground.width=cv.width;ground.height=cv.height;const g=ground.getContext('2d');let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const C={hedge:'#24572f',bed:'#5b3b26',path:'#cbb999',g1:'#5f9c47',g2:'#6aa851'};
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const t=cellType(x,y);g.fillStyle=C[t];g.fillRect(x*cs,y*cs,cs+1,cs+1);
    if(t==='path'){g.strokeStyle='#a8977c';g.lineWidth=Math.max(1,cs*.06);g.strokeRect(x*cs+cs*.08,y*cs+cs*.08,cs*.84,cs*.84)}
    if(t==='hedge'){g.fillStyle='#2f6b3a';g.beginPath();g.arc(x*cs+cs/2,y*cs+cs/2,cs*.55,0,7);g.fill()}
    if(t==='bed'&&rnd()<.7){g.fillStyle=['#e5483d','#ffd166','#f49ac1','#ffffff'][Math.floor(rnd()*4)];g.beginPath();g.arc(x*cs+cs*(.25+rnd()*.5),y*cs+cs*(.25+rnd()*.5),cs*.2,0,7);g.fill()}}
  const fx=24*cs,fy=14*cs;g.fillStyle='#8f99a6';g.beginPath();g.arc(fx,fy,2.7*cs,0,7);g.fill();
  g.fillStyle='#3d8fd1';g.beginPath();g.arc(fx,fy,2.1*cs,0,7);g.fill();g.fillStyle='#7cc0ff';g.beginPath();g.arc(fx-.5*cs,fy-.5*cs,.9*cs,0,7);g.fill();
  g.fillStyle='#b5bcc6';g.beginPath();g.arc(fx,fy,.6*cs,0,7);g.fill();
  g.fillStyle='#7a4f2e';[[18,11],[28,11],[18,16.4],[28,16.4]].forEach(([x,y])=>g.fillRect(x*cs,y*cs,2.4*cs,.6*cs));
  for(const[x,y]of TREES){g.fillStyle='#00000033';g.beginPath();g.arc(x*cs+.3*cs,y*cs+.3*cs,1.7*cs,0,7);g.fill();
    g.fillStyle='#2b6236';g.beginPath();g.arc(x*cs,y*cs,1.7*cs,0,7);g.fill();g.fillStyle='#3d7d45';g.beginPath();g.arc(x*cs-.4*cs,y*cs-.4*cs,1*cs,0,7);g.fill()}}
function resize(){const r=cv.getBoundingClientRect();if(!r.width)return;dpr=Math.min(2,devicePixelRatio||1);cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr);cs=cv.width/GW;paintGround()}
const ro=new ResizeObserver(resize);ro.observe(cv);

const SNOWC=Array.from({length:9},(_,k)=>{const a=[216,229,247],b=[255,255,255],t=k/8;return`rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')})`});
const flakes=Array.from({length:80},()=>({x:Math.random(),y:Math.random(),s:.4+Math.random(),v:.02+Math.random()*.04}));
let puffs=[],floats=[];
function draw(dt){if(!cv.width)return;ctx.globalAlpha=1;ctx.drawImage(ground,0,0);
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const d=grid[y*GW+x];if(d<=.05)continue;const l=Math.min(1,d/MAXD);
    ctx.globalAlpha=Math.min(1,.3+l*1.2);ctx.fillStyle=SNOWC[Math.round(l*8)];ctx.fillRect(x*cs-.5,y*cs-.5,cs+1,cs+1);
    if(y<GH-1&&grid[(y+1)*GW+x]<d-2.5){ctx.globalAlpha=.45;ctx.fillStyle='#7d97c4';ctx.fillRect(x*cs,(y+.82)*cs,cs,cs*.18)}}
  ctx.globalAlpha=1;
  puffs=puffs.filter(p=>(p.t-=dt)>0);for(const p of puffs){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=cs*6*dt;ctx.globalAlpha=Math.min(1,p.t*2);ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(p.x,p.y,cs*.18,0,7);ctx.fill()}
  ctx.fillStyle='#fff';for(const f of flakes){f.y+=f.v*dt;f.x+=Math.sin((f.y+f.s)*9)*.0008;if(f.y>1){f.y=0;f.x=Math.random()}
    ctx.globalAlpha=.75;ctx.beginPath();ctx.arc(f.x*cv.width,f.y*cv.height,f.s*1.6*dpr,0,7);ctx.fill()}
  floats=floats.filter(f=>(f.t-=dt)>0);ctx.font=`700 ${Math.round(15*dpr)}px Fredoka, sans-serif`;ctx.textAlign='center';
  for(const f of floats){ctx.globalAlpha=Math.min(1,f.t*1.5);ctx.fillStyle='#13203b';ctx.fillText(f.s,f.x+dpr,f.y-(1.2-f.t)*30*dpr+dpr);ctx.fillStyle=f.c;ctx.fillText(f.s,f.x,f.y-(1.2-f.t)*30*dpr)}
  if(hover){const r=(TOOLS[S.tool].r+.5)*cs;ctx.globalAlpha=.9;ctx.strokeStyle='#13203b';ctx.lineWidth=2*dpr;ctx.setLineDash([5*dpr,4*dpr]);ctx.beginPath();ctx.arc((Math.floor(px/cs)+.5)*cs,(Math.floor(py/cs)+.5)*cs,r,0,7);ctx.stroke();ctx.setLineDash([])}
  ctx.globalAlpha=1}

/* ---------- coletar ---------- */
let down=false,hover=false,px=0,py=0,lastCell=-1,lastT=0,gotAcc=0,gotT=0;
function pos(e){const r=cv.getBoundingClientRect();px=(e.clientX-r.left)*dpr;py=(e.clientY-r.top)*dpr;hover=true}
function shovel(force){const cx=Math.floor(px/cs),cy=Math.floor(py/cs);if(cx<0||cy<0||cx>=GW||cy>=GH)return;
  const id=cy*GW+cx,now=performance.now();if(!force&&id===lastCell&&now-lastT<110)return;lastCell=id;lastT=now;
  const t=TOOLS[S.tool],r=t.r;let got=0;
  for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){if(dx*dx+dy*dy>(r+.5)**2)continue;const x=cx+dx,y=cy+dy;if(x<0||y<0||x>=GW||y>=GH)continue;
    const i=y*GW+x,room=cap()-S.snow;if(room<=0)break;const take=Math.min(grid[i],t.p,room);if(take<=0)continue;
    grid[i]-=take;S.snow+=take;got+=take;if(Math.random()<.5)puffs.push({x:(x+.5)*cs,y:(y+.5)*cs,vx:(Math.random()-.5)*cs*8,vy:-cs*(3+Math.random()*4),t:.5});
    if(grid[i]<=.05&&Math.random()<.003){const v=Math.max(5,Math.round(mval()*mcount()*4));S.money+=v;toast(`Você achou uma moeda perdida na neve! +${R(v)}`,'gold');floats.push({x:(x+.5)*cs,y:y*cs,s:'+'+R(v),c:'#ffd166',t:1.2})}}
  if(S.snow>=cap()-.01)toast(`${CAPS[S.cap].n} cheio! A máquina precisa processar, ou aumente o depósito.`,'warn','full');
  if(got>0){if(!S.started){S.started=true;$('hint').style.opacity=0}gotAcc+=got;if(now-gotT>350){floats.push({x:px,y:py-10*dpr,s:'+'+fmt1(gotAcc)+' kg',c:'#ffffff',t:1.2});gotAcc=0;gotT=now}}}
cv.addEventListener('pointerdown',e=>{down=true;try{cv.setPointerCapture(e.pointerId)}catch(_){}pos(e);shovel(true)});
cv.addEventListener('pointermove',e=>{pos(e);if(down)shovel(false)});
const up=()=>{down=false};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
cv.addEventListener('pointerleave',()=>{hover=false});

/* ---------- simulação ---------- */
let fallAcc=0;
function step(dt){
  if(down)shovel(false);
  let amt=helpRate()*dt,tries=0;
  while(amt>.001&&tries++<300){const room=cap()-S.snow;if(room<=0)break;let i=Math.floor(Math.random()*N),k=0;while(grid[i]<=.05&&k++<N)i=(i+1)%N;if(k>=N)break;
    const take=Math.min(grid[i],amt,room,1.5);grid[i]-=take;S.snow+=take;amt-=take}
  fallAcc+=fall()*dt;let n=0;while(fallAcc>=.25&&n++<500){fallAcc-=.25;const i=Math.floor(Math.random()*N);if(grid[i]<MAXD)grid[i]=Math.min(MAXD,grid[i]+.25)}
  if(fallAcc>.25)fallAcc=.25;
  if(!S.busy){if(S.snow>=need()){S.snow-=need();S.busy=true;S.prog=0}}
  else{S.prog+=dt/mtime();if(S.prog>=1){const m=mcount();S.busy=false;S.prog=0;S.made+=m;
    if(S.auto){S.money+=m*mval();lastSold=performance.now()}else{S.men+=m;S.stock+=m*mval()}trayDirty=true}}}

/* ---------- bonecos ---------- */
function sm(l,x,y,s){const w=l>=7?'#d4efff':'#ffffff',st=l>=7?'#8fd0ff':'#b9cbe6';let g=`<g transform="translate(${x},${y}) scale(${s})">`;
  g+=`<ellipse cx="0" cy="0" rx="15" ry="3" fill="#00000033"/>`;
  if(l>=6)g+=`<circle cx="-19" cy="-6" r="6" fill="${w}" stroke="${st}"/><circle cx="-19" cy="-16" r="4.5" fill="${w}" stroke="${st}"/><circle cx="-20.5" cy="-17" r=".9" fill="#222"/><circle cx="-17.5" cy="-17" r=".9" fill="#222"/>`;
  if(l>=5)g+=`<line x1="12" y1="-34" x2="20" y2="-2" stroke="#8a5a32" stroke-width="2.4"/><path d="M17,-6 L25,-6 L23,2 L16,2Z" fill="#d9a441"/>`;
  g+=`<circle cx="0" cy="-12" r="13" fill="${w}" stroke="${st}" stroke-width="1.5"/><circle cx="0" cy="-32" r="9" fill="${w}" stroke="${st}" stroke-width="1.5"/>`;
  g+=`<circle cx="-3" cy="-34" r="1.4" fill="#222"/><circle cx="3" cy="-34" r="1.4" fill="#222"/>`;
  if(l>=1)g+=`<polygon points="0,-32.5 9,-31 0,-30" fill="#f08a24"/>`;
  if(l>=2)g+=`<circle cx="0" cy="-17" r="1.6" fill="#222"/><circle cx="0" cy="-11" r="1.6" fill="#222"/><circle cx="0" cy="-5" r="1.6" fill="#222"/>`;
  if(l>=3)g+=`<rect x="-9.5" y="-26" width="19" height="4.5" rx="2" fill="#e5483d"/><rect x="3" y="-24" width="4.5" height="10" rx="2" fill="#c7372d"/>`;
  if(l>=4)g+=`<rect x="-9" y="-43" width="18" height="3" rx="1" fill="#111"/><rect x="-6" y="-55" width="12" height="12" fill="#111"/><rect x="-6" y="-46" width="12" height="2.2" fill="#e5483d"/>`;
  return g+'</g>'}
let trayDirty=true,lastSold=0;
function renderTray(){const k=Math.min(6,S.men||(performance.now()-lastSold<900?1:0));let h='';
  for(let i=0;i<k;i++)h+=sm(S.deco,186+i*30,131,.52);$('tray').innerHTML=h;trayDirty=false}

/* ---------- loja ---------- */
let tab='tools';
function item(k,title,desc,cost,state,lvl=''){const p=state==='own'?'Comprada':state==='max'?'Máximo':R(cost);
  return`<button class="item ${state==='own'||state==='max'?'owned':''}" data-k="${k}" data-cost="${state==='buy'?cost:-1}"><span><b>${title}</b>${lvl?`<span class="lvl">${lvl}</span>`:''}</span><span class="price">${p}</span><small>${desc}</small></button>`}
function renderShop(){let h='';
  if(tab==='tools')h=TOOLS.map((t,i)=>i===0?'':item('tool:'+i,t.n,`${t.d} Força ${fmt1(t.p)} kg · raio ${t.r}`,t.c,i<=S.tool?'own':'buy')).join('');
  if(tab==='help')h=HELP.map((t,i)=>item('help:'+i,t.n,`${t.d} +${fmt1(t.k)} kg/s cada`,helpCost(i),'buy',S.help[i]?'× '+S.help[i]:'')).join('');
  if(tab==='mach'){const nd=DECO[S.deco+1];
    h=item('deco',nd?nd.n:'Decoração',nd?`Bonecos mais caprichados valem ${R(nd.v)} cada (hoje: ${R(mval())}).`:'Seus bonecos já são obras de arte.',nd?nd.c:0,nd?'buy':'max',DECO[S.deco].n)
     +item('speed','Motor turbo',`Cada boneco fica pronto 18% mais rápido. Agora: ${fmt1(mtime())} s.`,speedCost(),S.speed>=14?'max':'buy','nível '+S.speed)
     +item('mold','Moldes extras',`Faz mais um boneco por ciclo (usa +5 kg). Agora: ${mcount()} por ciclo.`,moldCost(),S.molds>=5?'max':'buy',mcount()+' molde'+(mcount()>1?'s':''))
     +item('auto','Vendedor automático','Vende cada boneco assim que sai da máquina.',400,S.auto?'own':'buy')}
  if(tab==='store'){const nc=CAPS[S.cap+1];
    h=item('cap',nc?nc.n:'Depósito',nc?`Guarda até ${fmt(nc.v)} kg de neve (hoje: ${fmt(cap())} kg).`:'Espaço de sobra para todo o inverno.',nc?nc.c:0,nc?'buy':'max',CAPS[S.cap].n)
     +item('cloud','Máquina de nuvens',`Faz nevar 70% mais no jardim, para ninguém ficar sem trabalho. Agora: ${fmt1(fall())} kg/s.`,cloudCost(),S.cloud>=12?'max':'buy','nível '+S.cloud)}
  $('shop').innerHTML=h;refreshShop()}
function refreshShop(){for(const b of $('shop').querySelectorAll('.item')){const c=+b.dataset.cost;b.disabled=c<0||S.money<c}}
function buy(k){const[a,b]=k.split(':'),i=+b;let c;
  if(a==='tool'){c=TOOLS[i].c;if(i<=S.tool||S.money<c)return;S.money-=c;S.tool=i;toast(`Nova ferramenta: ${TOOLS[i].n}!`)}
  else if(a==='help'){c=helpCost(i);if(S.money<c)return;S.money-=c;S.help[i]++}
  else if(a==='deco'){const d=DECO[S.deco+1];if(!d||S.money<d.c)return;S.money-=d.c;S.deco++;trayDirty=true;toast(`Novo modelo: ${d.n}!`)}
  else if(a==='speed'){c=speedCost();if(S.speed>=14||S.money<c)return;S.money-=c;S.speed++}
  else if(a==='mold'){c=moldCost();if(S.molds>=5||S.money<c)return;S.money-=c;S.molds++}
  else if(a==='auto'){if(S.auto||S.money<400)return;S.money-=400;S.auto=true;sell()}
  else if(a==='cap'){const n=CAPS[S.cap+1];if(!n||S.money<n.c)return;S.money-=n.c;S.cap++}
  else if(a==='cloud'){c=cloudCost();if(S.cloud>=12||S.money<c)return;S.money-=c;S.cloud++}
  renderShop();ui();save()}
$('shop').addEventListener('click',e=>{const b=e.target.closest('.item');if(b&&!b.disabled)buy(b.dataset.k)});
for(const t of document.querySelectorAll('.tab'))t.addEventListener('click',()=>{tab=t.dataset.tab;document.querySelectorAll('.tab').forEach(x=>x.setAttribute('aria-selected',x===t));renderShop()});
function sell(){if(!S.men)return;S.money+=S.stock;floats.push({x:cv.width-80*dpr,y:40*dpr,s:'+'+R(S.stock),c:'#ffd166',t:1.2});toast(`Vendeu ${fmt(S.men)} boneco${S.men>1?'s':''} por ${R(S.stock)}`,'gold');S.men=0;S.stock=0;trayDirty=true;ui();save()}
$('sellBtn').addEventListener('click',sell);
let armed=0;$('reset').addEventListener('click',()=>{const r=$('reset');
  if(performance.now()-armed<3000){S=fresh();newGrid();try{localStorage.removeItem(KEY)}catch(e){}r.classList.remove('arm');r.textContent='Recomeçar do zero';$('hint').style.opacity=1;renderShop();trayDirty=true;ui();return}
  armed=performance.now();r.classList.add('arm');r.textContent='Clique de novo para apagar tudo';setTimeout(()=>{r.classList.remove('arm');r.textContent='Recomeçar do zero'},3000)});

/* ---------- interface ---------- */
function ui(){$('sMoney').textContent=R(S.money);$('sSnow').textContent=`${fmt(S.snow)} / ${fmt(cap())} kg`;$('sCapName').textContent='Depósito: '+CAPS[S.cap].n;
  const f=S.snow/cap();$('sBar').firstElementChild.style.width=Math.min(100,f*100)+'%';$('sBar').classList.toggle('full',f>.98);
  $('sMen').textContent=S.auto?'auto':fmt(S.men);$('sellBtn').disabled=!S.men;$('sellBtn').textContent=S.men?'Vender '+R(S.stock):'Vender';
  let clean=0,tot=0;for(let i=0;i<N;i++){tot+=grid[i];if(grid[i]<.5)clean++}$('sClean').textContent=Math.round(clean/N*100)+'%';
  $('heap').setAttribute('ry',Math.min(14,S.snow/need()*4));
  const T=TOOLS[S.tool];$('iTool').textContent=`${T.n} (${fmt1(T.p)} kg, raio ${T.r})`;$('iHelp').textContent=fmt1(helpRate())+' kg/s';$('iFall').textContent=fmt1(fall())+' kg/s';
  $('mState').textContent=S.busy?`Moldando… ${Math.floor(S.prog*100)}%`:`Esperando neve (precisa de ${need()} kg)`;
  const pm=60/mtime()*mcount();$('mRate').textContent=fmt1(pm);$('mModel').textContent=DECO[S.deco].n;$('mVal').textContent=R(mval());
  $('machine').classList.toggle('busy',S.busy);$('lamp').setAttribute('fill',S.busy?'#7dff9a':'#4a5c88');refreshShop()}

if(S.started)$('hint').style.opacity=0;
renderShop();ui();
let last=performance.now(),uiT=0,saveT=0;
function frame(t){const dt=Math.min(.1,(t-last)/1000);last=t;step(dt);draw(dt);
  $('pb').setAttribute('width',S.busy?84*S.prog:0);
  if(trayDirty||(S.auto&&performance.now()-lastSold<1000))renderTray();
  if((uiT+=dt)>.2){uiT=0;ui()}if((saveT+=dt)>5){saveT=0;save()}
  requestAnimationFrame(frame)}
requestAnimationFrame(frame);
addEventListener('pagehide',save);
