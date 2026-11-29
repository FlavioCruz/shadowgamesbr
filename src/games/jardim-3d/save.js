/* Save em localStorage. A chave continua 'jardimNevado3d.v1' para manter o progresso antigo.
   Formato: o estado S inteiro + a neve (snow, em centésimos) + a versão do formato (ver). */
import { KEY, NV } from './config.js';
import { S } from './state.js';
import { SN, newSnow } from './terrain.js';

export const SAVE_VERSION = 1;

// Saves antigos (feitos antes de existir "ver") usam o mesmo formato da versão 1.
// Quando o formato mudar, converta aqui: if (d.ver < 2) { ...; d.ver = 2 }
function migrate(d){if(!d.ver)d.ver=1;return d}

export function load(){
  try{const raw=JSON.parse(localStorage.getItem(KEY)||'null');
    if(raw){const d=migrate(raw);Object.assign(S,d);if(Array.isArray(d.snow)&&d.snow.length===NV)d.snow.forEach((v,k)=>SN[k]=v/100);else newSnow();delete S.snow;delete S.ver}else newSnow();
  }catch(e){newSnow()}
  while(S.help.length<4)S.help.push(0);
}

export function save(){try{localStorage.setItem(KEY,JSON.stringify({...S,snow:Array.from(SN,v=>Math.round(v*100)),ver:SAVE_VERSION}))}catch(e){}}

export function wipe(){try{localStorage.removeItem(KEY)}catch(e){}}
