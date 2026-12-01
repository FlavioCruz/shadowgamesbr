/**
 * O que toda partida tem, igual nos três jogos: pontos e vidas, escudo do caça, tiros do jogador e dos
 * inimigos, explosões, números subindo, tremor e o ciclo morrer → renascer → fim de jogo.
 * Cada jogo cria um kit no começo da partida e cuida só das próprias regras.
 */
import { createParticles, createPopups, createShake, createStarfield } from './effects.js';
import { createScore, createPilotGuard } from './pilot.js';
import { createTrigger, fireVolley, updateBullets, drawBullets } from './weapons.js';

const RESPAWN_DELAY = 1.8; // s entre explodir e a próxima nave (ou o fim de jogo)
const RETRY_DELAY = 0.25; // renascer bloqueado (área ocupada): tenta de novo em…

export function createRunKit(env, { lives = 3, extraLifeEvery }) {
  const { fighter, audio, banner } = env;
  const particles = createParticles(),
    popups = createPopups(),
    shake = createShake(),
    stars = createStarfield(),
    guard = createPilotGuard(fighter),
    trigger = createTrigger(fighter.fireRate),
    playerShots = [],
    enemyShots = [];
  const score = createScore({
    lives,
    extraLifeEvery,
    onExtraLife: () => {
      audio.play('extraLife');
      banner('Vida extra!', 'good');
    }
  });
  let respawnIn = 0,
    gameOverIn = 0,
    over = false;

  function explode(entity, design, { big = false } = {}) {
    particles.explode(entity.x, entity.y, design, entity.r, { vx: entity.vx || 0, vy: entity.vy || 0 });
    audio.play(big ? 'bigExplosion' : 'explosion');
    shake.add(big ? 10 : 3);
  }

  return {
    particles,
    popups,
    shake,
    stars,
    score,
    guard,
    playerShots,
    enemyShots,
    explode,

    /** Soma pontos e mostra o número subindo do lugar. */
    award(points, x, y) {
      score.add(points);
      popups.add(x, y, String(points));
    },

    /** Atira com o caça do jogador, se o gatilho deixar. ship = { x, y, angle, r, design, vx?, vy? }. */
    firePlayer(ship, { speed, life, inherit = 0 }) {
      if (!trigger.pull()) return false;
      const heavy = fighter.damage > 1;
      playerShots.push(
        ...fireVolley(ship, { speed, life, inherit, damage: fighter.damage, pierce: fighter.pierce, radius: heavy ? 4.5 : 3, color: fighter.shotColor, owner: 'player' })
      );
      audio.play(heavy ? 'heavyShoot' : 'shoot');
      return true;
    },

    /**
     * O jogador levou um golpe. Devolve true se a nave foi destruída (aí o kit já explodiu a nave e
     * começou a contar para renascer ou para o fim de jogo). force: golpe que o escudo não segura.
     */
    hitPlayer(ship, { force = false } = {}) {
      const result = guard.takeHit({ force });
      if (result === 'absorbed') {
        audio.play('shieldHit');
        particles.burst(ship.x, ship.y, { count: 22, speed: 140, colors: ['#9fe8ff', '#ffffff'], life: 0.5 });
        banner('Escudo!', 'warn');
      }
      if (result !== 'destroyed') return false;
      explode(ship, ship.design, { big: true });
      if (score.loseLife()) respawnIn = RESPAWN_DELAY;
      else gameOverIn = RESPAWN_DELAY;
      return true;
    },

    /** Fim de jogo na hora (ex.: a invasão chegou ao chão), depois da pausa da explosão. */
    endGame() {
      if (!over && gameOverIn <= 0) gameOverIn = RESPAWN_DELAY;
    },

    /** Conta o tempo até renascer; onRespawn() pode devolver false para tentar de novo logo depois. */
    updateLifecycle(dt, onRespawn) {
      if (respawnIn > 0 && (respawnIn -= dt) <= 0 && onRespawn() === false) respawnIn = RETRY_DELAY;
      if (gameOverIn > 0 && (gameOverIn -= dt) <= 0) over = true;
    },
    get waitingRespawn() {
      return respawnIn > 0 || gameOverIn > 0;
    },
    get over() {
      return over;
    },

    updateEffects(dt) {
      trigger.update(dt);
      guard.update(dt);
      particles.update(dt);
      popups.update(dt);
      shake.update(dt);
      updateBullets(playerShots, dt);
      updateBullets(enemyShots, dt);
    },
    /** Anel do escudo em volta da nave, enquanto ele tiver carga. */
    drawShield(ctx, ship, time) {
      if (guard.shields <= 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255, 216, 74, ${0.35 + 0.15 * Math.sin(time * 5)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, ship.r * 1.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },
    drawEffects(ctx) {
      drawBullets(ctx, enemyShots);
      drawBullets(ctx, playerShots);
      particles.draw(ctx);
      popups.draw(ctx);
    },

    /** Placar comum (pontos, vidas, escudo) mais os itens do jogo. */
    hud: (items = []) => ({ score: score.score, lives: score.lives, shields: guard.shields, items })
  };
}
