/**
 * Transporte do multijogador do Continente: as salas comuns do site (src/shared/net/rooms.js), com o
 * prefixo próprio do jogo (ids `shadowgames-cn-<código>`).
 */
import { createRooms } from '../../../shared/net/rooms.js';

export const { hostRoom, joinRoom } = createRooms('shadowgames-cn-');
