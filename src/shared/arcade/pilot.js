/**
 * Regras comuns do jogador nos três jogos: pontos, vidas (com vida extra a cada tantos pontos),
 * escudo do caça e o tempo invulnerável depois de renascer.
 */

/** Pontos e vidas. onExtraLife é chamado a cada vida ganha. */
export function createScore({ lives = 3, extraLifeEvery, onExtraLife = () => {} }) {
  let score = 0,
    nextExtraLife = extraLifeEvery;
  return {
    get score() {
      return score;
    },
    get lives() {
      return lives;
    },
    add(points) {
      score += points;
      while (score >= nextExtraLife) {
        lives++;
        nextExtraLife += extraLifeEvery;
        onExtraLife();
      }
    },
    /** Vida extra de bônus (cápsula). */
    addLife() {
      lives++;
    },
    /** Tira uma vida; devolve se ainda sobrou alguma. */
    loseLife() {
      lives = Math.max(0, lives - 1);
      return lives > 0;
    }
  };
}

const BLINK_RATE = 12; // piscadas por segundo enquanto invulnerável
export const MAX_SHIELDS = 3;

/** Escudo e invulnerabilidade de uma vida do jogador. */
export function createPilotGuard(fighter) {
  let shields = fighter.shields,
    invulnerable = 0;
  return {
    /** Começo de cada vida: escudo cheio e um tempo sem levar dano. */
    respawn(protectedSeconds) {
      shields = fighter.shields;
      invulnerable = protectedSeconds;
    },
    protect(seconds) {
      invulnerable = Math.max(invulnerable, seconds);
    },
    /** Carga extra de escudo (cápsula), até MAX_SHIELDS. */
    addShield() {
      shields = Math.min(MAX_SHIELDS, shields + 1);
    },
    update(dt) {
      invulnerable = Math.max(0, invulnerable - dt);
    },
    get invulnerable() {
      return invulnerable > 0;
    },
    get shields() {
      return shields;
    },
    /**
     * A nave levou um golpe: 'ignored' (invulnerável), 'absorbed' (o escudo segurou)
     * ou 'destroyed'. Golpes fatais de verdade (bater na parede) usam force.
     */
    takeHit({ force = false } = {}) {
      if (invulnerable > 0 && !force) return 'ignored';
      if (shields > 0 && !force) {
        shields--;
        invulnerable = 0.8;
        return 'absorbed';
      }
      return 'destroyed';
    },
    /** Enquanto invulnerável a nave pisca. */
    visibleAt: time => invulnerable <= 0 || Math.floor(time * BLINK_RATE) % 2 === 0
  };
}
