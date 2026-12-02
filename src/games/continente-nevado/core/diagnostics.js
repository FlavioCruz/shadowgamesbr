/**
 * Falhas de shader: quando a placa de vídeo recusa um shader, o terreno volta para um material mais
 * simples (main.js). Os erros não aparecem mais na tela: vão para o Sentry (src/shared/telemetry.js),
 * com a pilha e os últimos passos do jogador.
 */
export const diag = { shaderFail: false };

const originalError = console.error.bind(console);
console.error = (...args) => {
  originalError(...args);
  if (/Shader Error|WebGLProgram|shader/i.test(args.map(String).join(' '))) diag.shaderFail = true;
};
