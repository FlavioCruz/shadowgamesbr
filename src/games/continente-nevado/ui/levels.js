/**
 * Interface dos modos: escolha Infinito/Níveis na tela inicial, a lista de níveis, o painel do nível
 * no HUD e a comemoração quando o nível fica limpo.
 */
import { $ } from '../core/dom.js';
import { money, volume, durationLabel } from '../core/format.js';
import { mode, isLevels, isMulti, switchMode } from '../config/mode.js';
import { net } from '../net/session.js';
import { LEVELS, LEVEL_MULT } from '../config/levels.js';
import { lvl } from '../world/level.js';
import { state } from '../game/state.js';
import { progress, levelMult, allLevelsDone } from '../game/levelProgress.js';
import { sfx } from './sound.js';
import { burst, centerOf } from './juice.js';
import { t, lang } from '../i18n.js';

/** A tela inicial está fechada (jogando)? */
const startHidden = () => {
  const s = document.getElementById('start');
  return !s || s.hidden;
};
const pct = f => (Math.floor(f * 1000) / 10).toLocaleString(lang, { minimumFractionDigits: 1 }) + '%';
const mult = m => '×' + (m < 100 ? m.toLocaleString(lang, { maximumFractionDigits: 2 }) : Math.round(m).toLocaleString(lang));
const players = n => (n > 1 ? t('{n} jogadores', { n }) : t('1 jogador'));

/** Tela inicial: botões de modo, texto do modo e, no modo Níveis, a lista de níveis. */
export function initModeMenu() {
  document.querySelectorAll('#start .mode').forEach(b => {
    const on = b.dataset.mode === mode.id;
    b.setAttribute('aria-pressed', on);
    b.addEventListener('click', () => {
      if (!on) switchMode(b.dataset.mode);
    });
  });
  refreshStartMenu();
}
/** Atualiza o conteúdo da tela inicial (ao abrir o jogo e ao voltar pelo Menu principal). */
export function refreshStartMenu() {
  $('introInf').hidden = isLevels() || isMulti();
  $('introLv').hidden = !isLevels();
  document.querySelectorAll('#start .infOnly').forEach(e => (e.hidden = isLevels() || isMulti()));
  if (!isLevels()) return;
  document.body.classList.add('levels');
  const done = state.lvTimes || [],
    list = $('lvlList');
  list.innerHTML = LEVELS.map((L, i) => {
    const n = i + 1,
      st = n < state.lv ? 'done' : n === state.lv ? 'cur' : 'lock',
      time = st === 'done' && done[i] ? ` · ${durationLabel(done[i])}` : '';
    return `<li class="${st}"><b>${n}</b><span>${L.n}<small>${L.W} × ${L.L} m${time}</small></span><i>${st === 'done' ? '✓' : st === 'cur' ? '▶' : '🔒'}</i></li>`;
  }).join('');
  $('lvlSum').innerHTML = allLevelsDone()
    ? t('<b>Você limpou os {n} níveis!</b> Continue no último nível com dinheiro {mult}, ou recomece pela loja.', { n: LEVELS.length, mult: mult(levelMult()) })
    : t('Nível <b>{n}</b> de {total}: <b>{name}</b> · dinheiro <b>{mult}</b>', { n: state.lv, total: LEVELS.length, name: LEVELS[state.lv - 1].n, mult: mult(levelMult()) }) +
      (state.lvT > 5 ? ' · ' + t('<b>{pct}</b> limpo', { pct: pct(progress.frac) }) : '');
  if (!state.started || state.lvT < 1) $('play').textContent = allLevelsDone() ? t('Continuar') : t('Jogar nível {n}', { n: state.lv });
}

/** Painel do nível no topo (modo Níveis): nome, barra de limpeza e multiplicador. */
export function levelHud() {
  if (!lvl.on) return;
  if (pending && !startHidden()) return;
  if (pending) levelComplete();
  const box = $('lvlBox');
  box.hidden = false;
  if (isMulti()) {
    $('lvlName').textContent = net.code ? t('Sala {code} · {name} · {players}', { code: net.code, name: lvl.def.n, players: players(net.players.size) }) : lvl.def.n;
    box.querySelector('.bar i').style.width = progress.frac * 100 + '%';
    $('lvlInfo').textContent = levelInfo();
    return;
  }
  $('lvlName').textContent = t('Nível {n} · {name}', { n: Math.min(state.lv, LEVELS.length), name: lvl.def.n });
  box.querySelector('.bar i').style.width = progress.frac * 100 + '%';
  $('lvlInfo').textContent = levelInfo();
}

const levelInfo = () => t('{pct} limpo · faltam {rest} · dinheiro {mult}', { pct: pct(progress.frac), rest: volume(progress.rem), mult: mult(levelMult()) });

/** O nível ficou limpo: comemoração e botão para o próximo (espera a tela inicial sair). */
let pending = false;
export function levelComplete() {
  if (!startHidden()) {
    pending = true;
    return;
  }
  pending = false;
  if (isMulti()) return multiDone();
  sfx.prestige();
  const [x, y] = centerOf(document.body);
  burst(x, y, { n: 40, color: '#ffd166', spread: 280 });
  burst(x, y, { n: 24, color: '#9fd3ff', spread: 200 });
  const last = state.lv >= LEVELS.length,
    next = levelMult(state.lv + 1);
  document.getElementById('lvlDone')?.remove();
  const w = document.createElement('div');
  w.className = 'ui';
  w.id = 'lvlDone';
  w.setAttribute('role', 'dialog');
  w.innerHTML = `<div class="box">
    <h3>${t('Nível {n} limpo! 🎉', { n: state.lv })}</h3>
    <p>${t('<b>{name}</b> sem nenhum floco de neve, em <b>{time}</b>. Você ganhou <b>{money}</b> neste nível.', { name: lvl.def.n, time: durationLabel(state.lvT), money: money(state.earned) })}</p>
    ${
      last
        ? `<p>${t('Esse era o último nível. <b>Você limpou todos!</b> Mais níveis em breve.')}</p>`
        : `<p>${t('O próximo nível, <b>{name}</b> ({w} × {l} m), começa do zero, com as mãos, mas todo o dinheiro vale <b>{mult}</b> (era {before}).', {
            name: LEVELS[state.lv].n,
            w: LEVELS[state.lv].W,
            l: LEVELS[state.lv].L,
            mult: mult(next),
            before: mult(levelMult())
          })}</p>`
    }
    <div class="actions">
      <button class="btn" id="nextLvl">${last ? t('Ver os níveis') : t('Ir para o nível {n}', { n: state.lv + 1 })}</button>
      ${last ? `<button class="btn blue" id="goInf">${t('Jogar o Infinito')}</button>` : `<button class="ghost" id="stayLvl">${t('Ficar mais um pouco')}</button>`}
    </div>
  </div>`;
  document.body.appendChild(w);
  document.exitPointerLock?.();
  // o próximo nível monta um mapa novo: a ação fica em game/actions.js (importada sob demanda para não criar ciclo)
  $('nextLvl').addEventListener('click', () => import('../game/actions.js').then(a => a.advanceLevel()));
  $('goInf')?.addEventListener('click', () =>
    import('../game/actions.js').then(a => {
      a.advanceLevel(false);
      switchMode('infinito');
    })
  );
  $('stayLvl')?.addEventListener('click', () => {
    w.remove();
    levelReminder();
  });
  $('nextLvl').focus();
}
/** Multijogador: a sala limpou a Geleira inteira. */
function multiDone() {
  sfx.prestige();
  const [x, y] = centerOf(document.body);
  burst(x, y, { n: 50, color: '#ffd166', spread: 300 });
  document.getElementById('lvlDone')?.remove();
  const w = document.createElement('div');
  w.className = 'ui';
  w.id = 'lvlDone';
  w.setAttribute('role', 'dialog');
  w.innerHTML = `<div class="box"><h3>${t('Geleira limpa! 🎉')}</h3><p>${t('A sala tirou toda a neve da Geleira eterna em <b>{time}</b>, com {players}.', {
    time: durationLabel(state.lvT),
    players: players(net.players.size)
  })}</p><div class="actions"><button class="btn" id="mpOk">${t('Continuar')}</button></div></div>`;
  document.body.appendChild(w);
  document.exitPointerLock?.();
  $('mpOk').addEventListener('click', () => w.remove());
}
/** Quem ficou no nível limpo ganha um botão fixo para seguir quando quiser. */
function levelReminder() {
  if (document.getElementById('lvlNext')) return;
  const b = document.createElement('button');
  b.className = 'ui btn';
  b.id = 'lvlNext';
  b.textContent = t('Ir para o nível {n}', { n: state.lv + 1 }) + ' →';
  b.addEventListener('click', () => import('../game/actions.js').then(a => a.advanceLevel()));
  document.body.appendChild(b);
}
/** Aviso único de dinheiro devolvido na atualização (Exportação e Motor acima da velocidade máxima). */
export function refundNotice() {
  const box = $('start').querySelector('.box'),
    show = html => {
      const d = document.createElement('div');
      d.className = 'offline refund'; // (mesmo visual do resumo offline)
      d.innerHTML = html;
      box.insertBefore(d, box.querySelector('.actions'));
    };
  if (state.refund)
    show(
      `<h3>${t('Novidades da versão {v}', { v: '2.0' })}</h3><p>${t('A Exportação de neve virou o botão <b>Vender funil</b> e os veículos agora têm velocidade máxima. O que você tinha gasto nisso voltou para o seu dinheiro:')}</p><div class="gain">+${money(state.refund)}</div>`
    );
  if (state.refundHelp)
    show(
      `<h3>${t('Novidades da versão {v}', { v: '2.6' })}</h3><p>${t('Os ajudantes agora andam pelo terreno de verdade: cavam até encher a bolsa e levam a neve até a fábrica. Cada tipo vai até 5 (as estruturas da base, 1) e melhora com <b>Velocidade</b>. O que você tinha pago pelos que passaram do limite voltou para o seu dinheiro:')}</p><div class="gain">+${money(state.refundHelp)}</div>`
    );
  delete state.refund;
  delete state.refundHelp;
}
export { LEVEL_MULT };
