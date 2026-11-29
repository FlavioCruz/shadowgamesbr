/* O código do jogo foi escrito para o three.js r128 carregado por <script> (variável global THREE,
   com os efeitos de pós-processamento pendurados nela). Aqui montamos o mesmo objeto a partir do
   pacote npm three@0.128.0, para não precisar mexer em nenhum outro arquivo. Os shaders
   CopyShader e LuminosityHighPassShader vêm junto, importados pelos próprios passes. */
import * as THREE_MODULE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

globalThis.THREE = { ...THREE_MODULE, EffectComposer, RenderPass, ShaderPass, UnrealBloomPass };
