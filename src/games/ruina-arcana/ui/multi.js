/**
 * Tela do multijogador: criar sala ou entrar com o código de 4 números, a lista de quem está na sala e,
 * para o anfitrião, as escolhas da partida (mapa, modo, bots, dificuldade, tempo).
 */
import { net, onNet, createRoom, joinRoomCode, leave, setSettings, MAX_PLAYERS } from '../net/session.js';
import { arenaById } from '../config/maps.js';
import { MODES } from '../core/match.js';
import { DIFFICULTY } from '../config/creatures.js';
import { t } from '../i18n.js';
import { escapeHtml } from './hud.js';

const $ = id => document.getElementById(id);
let ctx = null,
  bound = false;

export function openMultiScreen(c) {
  ctx = c;
  if (!bound) bind();
  $('mpName').value = ctx.profile.name || '';
  render();
  ctx.show('multi');
}

const me = () => ({ name: ctx.profile.name || t('Bruxo'), robe: ctx.profile.robe });
function setName(v) {
  const name = String(v || '').trim().slice(0, 16);
  if (name) {
    ctx.profile.name = name;
    ctx.save();
  }
}

export function render() {
  if (!ctx) return;
  const inRoom = !!net.role;
  $('multiJoin').hidden = inRoom;
  $('multiLobby').hidden = !inRoom;
  if (!inRoom) return;
  $('mpRoom').textContent = net.code;
  const teams = MODES[net.settings?.mode]?.teams;
  $('mpPlayers').innerHTML = [...net.players.values()]
    .map(p => `<li><b>${escapeHtml(p.name)}</b>${p.host ? ` <small class="badge">${t('anfitrião')}</small>` : ''}${teams ? ` · <small>${p.team === 0 ? t('Azul') : t('Vermelho')}</small>` : ''}</li>`)
    .join('');
  const host = net.role === 'host';
  if (host) ctx.arenaFields($('mpForm'), net.settings, ch => setSettings({ ...net.settings, ...ch }) || render());
  else if (net.settings) {
    const s = net.settings;
    $('mpForm').innerHTML = `<p class="small">${escapeHtml(arenaById(s.map).n)} · ${escapeHtml(MODES[s.mode].n)} · ${t('{n} bots', { n: s.bots })} · ${escapeHtml(DIFFICULTY[s.difficulty].n)} · ${t('{n} minutos', { n: s.minutes })}</p>`;
  }
  $('mpStart').hidden = !host;
  $('mpWait').textContent = host ? t('Até {n} pessoas por sala.', { n: MAX_PLAYERS }) : net.inMatch ? t('Partida em andamento: entrando…') : t('Esperando o anfitrião começar a partida.');
}

function bind() {
  bound = true;
  $('mpCreate').addEventListener('click', async () => {
    ctx.sound('clique');
    setName($('mpName').value);
    $('mpStatus').textContent = t('Criando a sala…');
    try {
      await createRoom(me(), { ...ctx.profile.arena });
      $('mpStatus').textContent = '';
      render();
    } catch (e) {
      $('mpStatus').textContent = t('Não deu para criar a sala: {why}', { why: e.message });
    }
  });
  $('mpJoin').addEventListener('click', async () => {
    ctx.sound('clique');
    const code = $('mpCode').value.trim();
    if (!/^\d{4}$/.test(code)) return void ($('mpStatus').textContent = t('O código tem 4 números.'));
    setName($('mpName').value);
    $('mpStatus').textContent = t('Entrando na sala {code}…', { code });
    try {
      await joinRoomCode(code, me());
      $('mpStatus').textContent = '';
      render();
    } catch (e) {
      $('mpStatus').textContent = t('Não deu para entrar: {why}', { why: e.message });
    }
  });
  $('mpCode').addEventListener('keydown', e => e.key === 'Enter' && $('mpJoin').click());
  $('multiBack').addEventListener('click', () => {
    leave();
    $('mpStatus').textContent = '';
    ctx.show('menu');
  });
  $('mpStart').addEventListener('click', () => {
    if (net.role !== 'host') return;
    ctx.sound('clique');
    ctx.startNet({ host: true });
  });
  onNet(ev => {
    if (ev.type === 'lobby' && ctx && document.getElementById('multi').hidden === false) render();
    if (ev.type === 'hostLeft' && !document.getElementById('multi').hidden) {
      $('mpStatus').textContent = t('O anfitrião saiu do jogo. Crie uma sala nova ou entre em outra.');
      render();
    }
  });
}
