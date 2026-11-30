/**
 * Versão do site/jogo, vinda do "version" do package.json (injetada pelo Vite no build).
 * Fora do Vite (ex.: testes em Node) vale "dev".
 */
/* global __APP_VERSION__ */
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
