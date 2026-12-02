/**
 * O que toda partida tem, igual nos três jogos: pontos e vidas, escudo do caça, tiros do jogador e dos
 * inimigos (com as armas especiais e os torpedos), cápsulas de bônus, explosões, números subindo, tremor e
 * o ciclo morrer → renascer → fim de jogo. Cada jogo cria um kit no começo da partida e cuida só das
 * próprias regras.
 *
 * targets(): os alvos que os torpedos perseguem (cada jogo diz quais são).
 */
import { createParticles, createPopups, createShake, createStarfield } from './effects.js';
import { createScore, createPilotGuard } from './pilot.js';
import { createTrigger, fireVolley, updateBullets, drawBullets, hitTarget, blastArea } from './weapons.js';
import { forEachHit, overlaps, removeDead } from './entities.js';
import { t } from './i18n.js';
import { WEAPONS, POWERUPS, POWER_SECONDS, RAPID_FIRE, createCapsule, updateCapsules, drawCapsule, rollPowerup, powerupName } from './powerups.js';

const RESPAWN_DELAY = 1.8; // s entre explodir e a próxima nave (ou o fim de jogo)
const RETRY_DELAY = 0.25; // renascer bloqueado (área ocupada): tenta de novo em…

export function createRunKit(env, { lives = 3, extraLifeEvery, targets = () => [] }) {
  const { fighter, audio, banner } = env;
  const rng = Math.random;
  const particles = createParticles(),
    popups = createPopups(),
    shake = createShake(),
    stars = createStarfield(),
    guard = createPilotGuard(fighter),
    trigger = createTrigger(fighter.fireRate),
    playerShots = [],
    enemyShots = [],
    capsules = [];
  const score = createScore({
    lives,
    extraLifeEvery,
    onExtraLife: () => {
      audio.play('extraLife');
      banner(t('Vida extra!'), 'good');
    }
  });
  const power = { weapon: null, weaponLeft: 0, rapidLeft: 0 };
  let respawnIn = 0,
    gameOverIn = 0,
    over = false;

  function explode(entity, design, { big = false } = {}) {
    particles.explode(entity.x, entity.y, design, entity.r, { vx: entity.vx || 0, vy: entity.vy || 0 });
    audio.play(big ? 'bigExplosion' : 'explosion');
    shake.add(big ? 10 : 3);
  }

  /** Tiro da arma atual: a do caça ou a especial pega numa cápsula. */
  function currentShot({ speed, life }) {
    const weapon = power.weapon && WEAPONS[power.weapon],
      rapid = power.rapidLeft > 0 ? RAPID_FIRE : 1;
    if (!weapon) {
      const heavy = fighter.damage > 1;
      return { rate: fighter.fireRate * rapid, sound: heavy ? 'heavyShoot' : 'shoot', speed, life, damage: fighter.damage, pierce: fighter.pierce, radius: heavy ? 4.5 : 3 };
    }
    return {
      rate: (weapon.fixedRate || fighter.fireRate * weapon.rate) * rapid,
      sound: weapon.sound || 'shoot',
      guns: weapon.guns,
      speed: speed * (weapon.speed || 1),
      life: life * (weapon.life || 1),
      damage: weapon.damage * (weapon.fixedRate ? 1 : fighter.damage),
      pierce: weapon.pierce ?? fighter.pierce,
      radius: weapon.radius || (fighter.damage > 1 ? 4.5 : 3),
      homing: weapon.homing || 0,
      splash: weapon.splash || 0,
      color: POWERUPS[power.weapon].color
    };
  }

  function applyPowerup(capsule) {
    const kind = POWERUPS[capsule.type].kind;
    if (kind === 'weapon') [power.weapon, power.weaponLeft] = [capsule.type, POWER_SECONDS];
    if (kind === 'rapid') power.rapidLeft = POWER_SECONDS;
    if (kind === 'shield') guard.addShield();
    if (kind === 'life') score.addLife();
    audio.play(kind === 'life' ? 'extraLife' : 'pickup');
    banner(t('{name}!', { name: powerupName(capsule.type) }), 'good');
    particles.burst(capsule.x, capsule.y, { count: 18, speed: 120, colors: [POWERUPS[capsule.type].color, '#ffffff'], life: 0.5 });
  }

  function destroyWithBlast(shot, all, onDestroyed) {
    shot.dead = true;
    particles.burst(shot.x, shot.y, { count: 26, speed: shot.splash * 3, colors: ['#ff3d8b', '#ffd84a', '#ffffff'], life: 0.5, size: 3 });
    audio.play('explosion', { duration: 0.3 });
    shake.add(3);
    for (const target of blastArea(shot.x, shot.y, shot.splash, shot.damage, all)) onDestroyed(target);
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
    capsules,
    explode,

    /** Soma pontos e mostra o número subindo do lugar. */
    award(points, x, y) {
      score.add(points);
      popups.add(x, y, String(points));
    },

    /** Atira com a arma atual, se o gatilho deixar. ship = { x, y, angle, r, design, vx?, vy? }. */
    firePlayer(ship, { speed, life, inherit = 0 }) {
      const shot = currentShot({ speed, life });
      if (!trigger.pull(shot.rate)) return false;
      playerShots.push(...fireVolley(ship, { ...shot, inherit, color: shot.color || fighter.shotColor, owner: 'player' }));
      audio.play(shot.sound);
      return true;
    },

    /**
     * Tiros do jogador contra uma lista de alvos com `hp` (inclusive a explosão dos torpedos).
     * onDestroyed(alvo) para cada um destruído; onDamaged(alvo) quando só levou dano.
     */
    strike(list, onDestroyed, onDamaged = () => {}) {
      forEachHit(playerShots, list, (shot, target) => {
        if (shot.splash) destroyWithBlast(shot, list, onDestroyed);
        else if (hitTarget(shot, target)) onDestroyed(target);
        else onDamaged(target);
      });
    },

    /** Talvez solte uma cápsula de bônus em (x, y). motion = { vx, vy, life } (como ela anda e quando some). */
    dropPowerup(x, y, chance, motion = {}) {
      if (rng() < chance) capsules.push(createCapsule(rollPowerup(rng), x, y, motion));
    },

    /** O caça pega as cápsulas que tocar. */
    collectPowerups(ship) {
      for (const capsule of capsules)
        if (!capsule.dead && overlaps(capsule, ship)) {
          capsule.dead = true;
          applyPowerup(capsule);
        }
      removeDead(capsules);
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
        banner(t('Escudo!'), 'warn');
      }
      if (result !== 'destroyed') return false;
      explode(ship, ship.design, { big: true });
      Object.assign(power, { weapon: null, weaponLeft: 0, rapidLeft: 0 }); // a arma especial vai junto com a nave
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
      updateBullets(playerShots, dt, targets());
      updateBullets(enemyShots, dt);
      updateCapsules(capsules, dt);
      removeDead(capsules);
      if ((power.weaponLeft -= dt) <= 0) power.weapon = null;
      power.rapidLeft = Math.max(0, power.rapidLeft - dt);
    },
    /** Anel do escudo em volta da nave, mais grosso com mais cargas. */
    drawShield(ctx, ship, time) {
      if (guard.shields <= 0) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255, 216, 74, ${0.35 + 0.15 * Math.sin(time * 5)})`;
      ctx.lineWidth = 1 + guard.shields;
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, ship.r * 1.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },
    drawEffects(ctx, time = 0) {
      for (const capsule of capsules) drawCapsule(ctx, capsule, time);
      drawBullets(ctx, enemyShots);
      drawBullets(ctx, playerShots);
      particles.draw(ctx);
      popups.draw(ctx);
    },

    /** Placar comum (pontos, vidas, escudo, arma) mais os itens do jogo. */
    hud(items = []) {
      const special = power.weapon ? { value: WEAPONS[power.weapon].name, gauge: power.weaponLeft / POWER_SECONDS } : { value: t('Canhões'), gauge: undefined },
        value = power.rapidLeft > 0 ? t('{weapon} + rápido', { weapon: special.value }) : special.value;
      return { score: score.score, lives: score.lives, shields: guard.shields, items: [{ id: 'weapon', label: t('Arma'), value, gauge: special.gauge }, ...items] };
    }
  };
}
