/** Cidade Maravilhosa: o motor das cidades com o Rio de Janeiro. */
import { boot as start } from '../../cidade/game.ts';
import { RIO } from './cidade.ts';

export const boot = (): Promise<void> => start(RIO);
