/* Terreno: altura do chão (G), neve acumulada (SN), taxa de neve por ponto (DR) e amostragem.
   A malha é um heightmap de 81×81 pontos, um por metro, de -40 a +40. */
import { SEG, HALF, VN, NV, KG, MAXS, PLAZA, LAKE, clamp, ss, lerp } from './config.js';

export function H(x,z){let h=2.2*Math.sin(x*.09)*Math.cos(z*.08)+1.3*Math.sin(x*.17+1.3)*Math.sin(z*.15+.4)+.5*Math.sin(x*.4+z*.3);
  h+=7.5*Math.exp(-((x-22)**2+(z-18)**2)/90)+4.5*Math.exp(-((x+20)**2+(z+22)**2)/60)+3*Math.exp(-((x-24)**2+(z+20)**2)/40);
  h*=ss(8,15,Math.hypot(x-PLAZA.x,z-PLAZA.z));
  h=lerp(-1.6,h,ss(7,10.5,Math.hypot(x-LAKE.x,z-LAKE.z)));
  return h+ss(30,40,Math.max(Math.abs(x),Math.abs(z)))*8}

export const G=new Float32Array(NV),SN=new Float32Array(NV),DR=new Float32Array(NV);
for(let k=0;k<NV;k++){const x=-HALF+k%VN,z=-HALF+Math.floor(k/VN);G[k]=H(x,z);DR[k]=Math.hypot(x-PLAZA.x,z-PLAZA.z)<7.5?0:.7+.6*clamp((3-G[k])/8)}

export const newSnow=()=>{for(let k=0;k<NV;k++)SN[k]=Math.min(MAXS,(.55+Math.random()*.35)*DR[k])};

export function samp(A,x,z){const gx=clamp(x+HALF,0,SEG),gz=clamp(z+HALF,0,SEG),i=Math.min(SEG-1,Math.floor(gx)),j=Math.min(SEG-1,Math.floor(gz)),fx=gx-i,fz=gz-j,k=j*VN+i;
  return lerp(lerp(A[k],A[k+1],fx),lerp(A[k+VN],A[k+VN+1],fx),fz)}

/* tira neve num círculo e devolve quantos kg saíram (limit = espaço que sobra) */
export function digAt(x,z,r,rate,dt,limit){let got=0;const i0=Math.max(0,Math.floor(x+HALF-r)),i1=Math.min(SEG,Math.ceil(x+HALF+r)),j0=Math.max(0,Math.floor(z+HALF-r)),j1=Math.min(SEG,Math.ceil(z+HALF+r));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const d=Math.hypot(-HALF+i-x,-HALF+j-z);if(d>r)continue;const k=j*VN+i;
    let rem=Math.min(SN[k],rate*(1-d/r)*dt);if(limit!=null)rem=Math.min(rem,(limit-got)/KG);if(rem<=0)continue;SN[k]-=rem;got+=rem*KG}
  return got}

/* neve caindo: soma a cada ponto conforme DR, até o máximo */
export function snowfall(fr){for(let k=0;k<NV;k++)if(SN[k]<MAXS)SN[k]=Math.min(MAXS,SN[k]+fr*DR[k])}
