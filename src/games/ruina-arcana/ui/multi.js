/**
 * Tela do multijogador: criar sala ou entrar com o código de 4 números, a lista de quem está na sala e,
 * para o anfitrião, as escolhas da partida: Batalha (mapa, modo, bots, dificuldade, tempo) ou
 * Cooperativo (uma missão da história, já liberada para o anfitrião, e a dificuldade).
 */
import { net, onNet, createRoom, joinRoomCode, leave, setSettings, MAX_PLAYERS } from '../net/session.js';
import { arenaById } from '../config/maps.js';
import { MODES } from '../core/match.js';
import { DIFFICULTY } from '../config/creatures.js';
import { MISSIONS, missionById, missionOpen, campaignOf } from '../config/story.js';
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
    .map(p => `<li><b>${escapeHtml(p.name)}</b>${p.host ? ` <small class="badge">${t('anfitrião')}</small>` : ''}${teams && net.settings?.type !== 'coop' ? ` · <small>${p.team === 0 ? t('Azul') : t('Vermelho')}</small>` : ''}</li>`)
    .join('');
  const host = net.role === 'host';
  const s = net.settings;
  const coop = s?.type === 'coop';
  if (host) {
    const change = ch => setSettings({ ...net.settings, ...ch }) || render();
    const type = ctx.select('mpType', t('Tipo de partida'), [['battle', t('Batalha (uns contra os outros)')], ['coop', t('Cooperativo (missões, contra a IA)')]], coop ? 'coop' : 'battle', v => change({ type: v, mission: s.mission || 'missao' }));
    if (coop) {
      // só a campanha do aprendiz (a do vilão é de um jogador só)
      const open = MISSIONS.filter(m => campaignOf(m) === 'heroi' && missionOpen(m.id, ctx.profile.story.done));
      const id = open.some(m => m.id === s.mission) ? s.mission : open[open.length - 1].id;
      if (id !== s.mission) setSettings({ ...s, mission: id });
      $('mpForm').replaceChildren(
        type,
        ctx.select('mpMission', t('Missão'), open.map(m => [m.id, `${m.id} · ${m.n}`]), id, v => change({ mission: v })),
        ctx.select('mpDiff', t('Dificuldade'), ['facil', 'normal', 'dificil'].map(d => [d, DIFFICULTY[d].n]), ['facil', 'normal', 'dificil'].includes(s.difficulty) ? s.difficulty : 'normal', v => change({ difficulty: v }))
      );
    } else {
      ctx.arenaFields($('mpForm'), MODES[s.mode]?.armies ? { ...s, mode: 'ffa' } : s, change, true, true);
      $('mpForm').prepend(type);
    }
  } else if (s) {
    $('mpForm').innerHTML = coop
      ? `<p class="small">${t('Cooperativo')} · ${escapeHtml(missionById(s.mission)?.n || '')} · ${escapeHtml(DIFFICULTY[s.difficulty]?.n || '')}</p>`
      : `<p class="small">${escapeHtml(arenaById(s.map).n)} · ${escapeHtml(MODES[s.mode].n)} · ${t('{n} bots', { n: s.bots })} · ${escapeHtml(DIFFICULTY[s.difficulty].n)} · ${t('{n} minutos', { n: s.minutes })}</p>`;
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
      await createRoom(me(), { ...ctx.profile.arena, type: 'battle' });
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
