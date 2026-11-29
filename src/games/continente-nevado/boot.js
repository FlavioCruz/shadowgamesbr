/* Ponto de entrada da página: confere se há WebGL, prepara o THREE global e carrega o jogo.
   Sem WebGL, mostra um aviso amigável com link para a versão 2D do Jardim Nevado. */
import './style.css';
import './three-global.js';

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
  } catch (e) {
    return false;
  }
}

function noWebGL(err) {
  if (err) console.warn('Continente Nevado: não foi possível iniciar o WebGL.', err);
  document.getElementById('start')?.remove();
  document.getElementById('nowebgl').hidden = false;
}

if (!hasWebGL()) noWebGL();
else import('./main.js').catch(noWebGL);
