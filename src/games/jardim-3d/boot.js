/* Ponto de entrada da página: confere se há WebGL antes de carregar o jogo.
   Sem WebGL, mostra um aviso amigável com link para a versão 2D. */
import './style.css';

function hasWebGL(){
  try{const c=document.createElement('canvas');return !!(window.WebGLRenderingContext&&(c.getContext('webgl')||c.getContext('experimental-webgl')))}
  catch(e){return false}
}

function noWebGL(err){
  if(err)console.warn('Jardim Nevado 3D: não foi possível iniciar o WebGL.',err);
  document.getElementById('start')?.remove();
  document.getElementById('nowebgl').hidden=false;
}

if(!hasWebGL())noWebGL();
else import('./main.js').catch(noWebGL);
