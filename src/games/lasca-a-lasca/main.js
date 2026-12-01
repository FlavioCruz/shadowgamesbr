/* Ponto de entrada da página: confere se há WebGL, prepara o THREE global (base 3D comum) e carrega o jogo.
   Sem WebGL, mostra um aviso amigável com link de volta para o início. */
import './style.css';
import '../../shared/three/three-global.js';

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

function noWebGL(error) {
  if (error) console.warn('Lasca a Lasca: não foi possível iniciar o 3D.', error);
  document.getElementById('start')?.remove();
  document.getElementById('nowebgl').hidden = false;
}

if (!hasWebGL()) noWebGL();
else import('./game.js').catch(noWebGL);
