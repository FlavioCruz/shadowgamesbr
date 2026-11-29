/* Tabelas e constantes do Jardim Nevado 3D. Os números da economia ficam todos aqui. */

export const KEY = 'jardimNevado3d.v1'; // chave do save; não mude, para não perder o progresso de quem já joga
export const SEG = 80, HALF = 40, VN = SEG + 1, NV = VN * VN, KG = 10, MAXS = 1.6;

export const TOOLS = [
  {n:'Mãos',r:.9,p:.8,c:0,d:'Cava pouquinho por vez.'},
  {n:'Pá pequena',r:1.2,p:1.3,c:20,d:'Tira bem mais neve a cada pazada.'},
  {n:'Pá larga',r:1.6,p:2,c:160,d:'Lâmina larga para abrir caminhos.'},
  {n:'Soprador de neve',r:2.2,p:2.8,c:1300,d:'Suga a neve de uma área grande.'},
  {n:'Limpa-neve a gasolina',r:3,p:3.6,c:10000,d:'Ronca alto e engole montes inteiros.'},
  {n:'Lança-neve industrial',r:4.2,p:5,c:85000,d:'Abre clareiras num instante.'}];
export const HELP = [
  {n:'Criança do vizinho',k:.8,c:40,d:'Cava por uns trocados e leva a neve direto para o funil.'},
  {n:'Robô com pá',k:6,c:550,d:'Nunca reclama do frio.'},
  {n:'Drone soprador',k:40,c:7000,d:'Voa sobre os morros sugando neve.'},
  {n:'Trator limpa-neve',k:300,c:100000,d:'Uma máquina pesada a seu serviço.'}];
export const DECO = [{n:'Bola simples',v:2,c:0},{n:'Nariz de cenoura',v:4,c:60},{n:'Botões de carvão',v:7,c:320},{n:'Cachecol vermelho',v:12,c:1600},
  {n:'Cartola',v:22,c:7500},{n:'Vassoura',v:40,c:32000},{n:'Família de bonecos',v:75,c:130000},{n:'Escultura de gelo',v:140,c:520000}];
export const BAGS = [{n:'Mochila',v:40,c:0},{n:'Balde nas costas',v:120,c:25},{n:'Mochila grande',v:400,c:150},{n:'Mochila de expedição',v:1500,c:900},
  {n:'Mochila mágica',v:6000,c:5000},{n:'Bolso dimensional',v:25000,c:28000},{n:'Geleira de bolso',v:100000,c:150000}];

/* lugares do mapa */
export const PLAZA = {x:0,z:-3}, LAKE = {x:-20,z:16};
export const MP = {x:-5,z:-6}, BP = {x:5,z:-6}, PP = {x:0,z:-6.6}; // máquina, banca, plataforma

/* ajudantes: raio de escavação e velocidade por tipo */
export const HR = [1.2,1.2,1.8,2.6], HS = [2.4,2.8,5,3.2];

/* utilitários */
export const $ = id => document.getElementById(id);
export const clamp = (v,a=0,b=1)=>v<a?a:v>b?b:v, ss = (a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}, lerp = (a,b,t)=>a+(b-a)*t;
let seed = 7;
export const rnd = () => (seed=seed*16807%2147483647)/2147483647; // aleatório com semente: árvores e pedras sempre no mesmo lugar

const NF=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0}),NC=new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:1});
export const fmt = n=>Math.abs(n)<10000?NF.format(Math.floor(n)):NC.format(n), fmt1 = n=>n<10?n.toLocaleString('pt-BR',{maximumFractionDigits:1}):fmt(n), R = n=>'R$ '+fmt(n);
