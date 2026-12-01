/* O código do jogo foi escrito para o three.js r128 carregado por <script> (variável global THREE,
   com os efeitos de pós-processamento pendurados nela). Aqui montamos o mesmo objeto a partir do
   pacote npm three@0.128.0, para não precisar mexer em nenhum outro arquivo. Os shaders
   CopyShader e LuminosityHighPassShader vêm junto, importados pelos próprios passes. */
import * as THREE_MODULE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/* Todo material "Lambert" vira Phong de brilho quase nulo: a luz passa a ser calculada por pixel e
   recebe a rampa de desenho e a luz de recorte de render/toon.js (o Lambert calcula por vértice). */
class MeshLambertMaterial extends THREE_MODULE.MeshPhongMaterial {
  constructor(p = {}) {
    super({ shininess: 4, specular: 0x080808, ...p });
  }
}
globalThis.THREE = { ...THREE_MODULE, MeshLambertMaterial, EffectComposer, RenderPass, ShaderPass, UnrealBloomPass };
