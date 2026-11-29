/* Estado do jogador e fórmulas da economia que dependem dele. */
import { HELP, DECO, BAGS } from './config.js';

export const fresh = () => ({money:0,bag:0,hop:0,men:0,stock:0,tool:0,bagL:0,speed:0,molds:0,deco:0,auto:false,boots:0,help:[0,0,0,0],busy:false,prog:0,made:0,px:0,pz:2,started:false});

// S é um único objeto compartilhado entre os módulos; "recomeçar" troca o conteúdo, não a referência.
export const S = fresh();
export function resetState(){for(const k of Object.keys(S))delete S[k];Object.assign(S,fresh())}

export const bagCap=()=>BAGS[S.bagL].v,mtime=()=>4*Math.pow(.82,S.speed),mcount=()=>1+S.molds,mval=()=>DECO[S.deco].v,need=()=>5*mcount();
export const speedCost=()=>Math.round(30*Math.pow(1.75,S.speed)),moldCost=()=>Math.round(250*Math.pow(3.2,S.molds)),helpCost=i=>Math.round(HELP[i].c*Math.pow(1.15,S.help[i])),bootCost=()=>Math.round(60*Math.pow(3,S.boots));
