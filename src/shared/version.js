/**
 * Versões. APP_VERSION é a do site (o "version" do package.json, injetado pelo Vite; fora dele, "dev").
 * Cada jogo tem a sua própria versão, registrada em games.config.js: use gameVersion('<slug>').
 */
/* global __APP_VERSION__ */
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
export { gameVersion } from '../../games.config.js';
