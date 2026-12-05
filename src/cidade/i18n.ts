/**
 * Os textos do motor das cidades (os mesmos em todos os jogos de cidade). Escrito em português de Portugal,
 * como A Invicta: cada entrada traz [en, es, fr, it] e BRASIL só o que muda no Brasil (um jogo escrito em
 * português do Brasil também vê estes, já adaptados). Cada jogo importa este dicionário antes do seu.
 */
import { addTranslations } from '../shared/i18n.js';

export { t, lang } from '../shared/i18n.js';

export const ENTRIES: Record<string, [string, string, string, string]> = {
  'um sítio no mapa': ['a spot on the map', 'un punto del mapa', 'un endroit sur la carte', 'un punto della mappa'],
  'A caminho: {lugar}': ['On the way: {lugar}', 'De camino: {lugar}', 'En route : {lugar}', 'In viaggio: {lugar}'],
  '{n} de {total} blocos de 500 m': ['{n} of {total} 500 m blocks', '{n} de {total} bloques de 500 m', '{n} sur {total} blocs de 500 m', '{n} di {total} blocchi da 500 m'],
  'Relógio: {h}': ['Clock: {h}', 'Reloj: {h}', 'Horloge : {h}', 'Orologio: {h}'],
  'F — sair do carro': ['F — get out of the car', 'F — bajar del coche', 'F — descendre de la voiture', 'F — scendi dall’auto'],
  'F — conduzir': ['F — drive', 'F — conducir', 'F — conduire', 'F — guida']
};

/** O que muda no português do Brasil. */
export const BRASIL: Record<string, string> = {
  'um sítio no mapa': 'um ponto no mapa',
  'F — conduzir': 'F — dirigir'
};

addTranslations(ENTRIES, {}, BRASIL);
