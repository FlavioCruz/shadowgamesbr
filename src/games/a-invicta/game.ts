/** A Invicta: o motor das cidades com o Porto. */
import { boot as start } from '../../cidade/game.ts';
import { PORTO } from './cidade.ts';

export const boot = (): Promise<void> => start(PORTO);
