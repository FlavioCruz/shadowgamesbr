/**
 * Multijogador na interface: na tela inicial, o nome, "Criar sala" (gera o código de 4 dígitos) e
 * "Entrar" (com o código de um amigo), com a lista de quem está na sala; no jogo, os avisos de quem entra
 * e sai, as compras pedidas pelos outros (o anfitrião confere o caixa) e o fim da sala.
 */
import { $ } from '../core/dom.js';
import { money } from '../core/format.js';
import { MULTI } from '../config/levels.js';
import { state, player, view, ride } from '../game/state.js';
import { lvl } from '../world/level.js';
import { surfaceAt } from '../world/snowField.js';
import { pay, addIncome } from '../game/economy.js';
import { sellAction, sellHopperAction } from '../game/actions.js';
import { net, onNet, createRoom, joinRoomCode, isHost, PLAYER_COLORS, setMyName } from '../net/session.js';
import { syncFleet } from '../render/fleet.js';
import { buildPostos } from '../render/postos.js';
import { buildTool } from '../render/viewmodel.js';
import { spawnVehicle } from '../game/vehicleControl.js';
import { buy, grantBuy, renderShop } from './shop.js';
import { toast } from './toast.js';
import { ui, hudSnap } from './hud.js';
import { sfx } from './sound.js';
import { t } from '../i18n.js';
import { log } from '../../../shared/telemetry.js';

const hex = c => '#' + c.toString(16).padStart(6, '0');
function renderPlayers() {
  const list = $('mpPlayers');
  if (!list) return;
  list.innerHTML = [...net.players.values()]
    .map(p => `<li><i style="background:${hex(PLAYER_COLORS[p.color % 4])}"></i>${escapeHtml(p.name)}${p.host ? ` <small>${t('(anfitrião)')}</small>` : ''}${p.pid === net.me.pid ? ` <small>${t('(você)')}</small>` : ''}</li>`)
    .join('');
  $('mpCount').textContent = `${net.players.size}/${MULTI.maxPlayers}`;
}
const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function setStatus(msg, bad) {
  const s = $('mpStatus');
  s.textContent = msg;
  s.classList.toggle('bad', !!bad);
}
function inRoom() {
  $('mpSetup').hidden = true;
  $('mpRoom').hidden = false;
  $('mpCode').textContent = net.code;
  $('play').disabled = false;
  $('play').textContent = isHost() ? t('Jogar') : t('Entrar no jogo');
  renderPlayers();
}

/** Monta o painel da sala na tela inicial (só no modo Multijogador). */
export function initMultiMenu() {
  document.body.classList.add('levels', 'multi');
  $('introMp').hidden = false;
  $('mpName').value = net.me.name;
  $('play').disabled = true;
  $('play').textContent = t('Crie ou entre numa sala');
  $('mpName').addEventListener('change', () => setMyName($('mpName').value));
  $('mpCreate').addEventListener('click', async () => {
    setStatus(t('Criando a sala…'));
    $('mpCreate').disabled = $('mpJoin').disabled = true;
    try {
      await createRoom($('mpName').value);
      setStatus('');
      inRoom();
    } catch (e) {
      setStatus(t('Não deu para criar a sala: {reason}. Tente de novo.', { reason: e.message }), true);
      log('warn', 'multijogador: não deu para criar a sala', { motivo: String(e.message) });
      $('mpCreate').disabled = $('mpJoin').disabled = false;
    }
  });
  const join = async () => {
    const code = $('mpCodeIn').value.replace(/\D/g, '');
    if (code.length !== 4) return setStatus(t('O código tem 4 dígitos.'), true);
    setStatus(t('Entrando na sala {code}…', { code }));
    $('mpCreate').disabled = $('mpJoin').disabled = true;
    try {
      await joinRoomCode(code, $('mpName').value);
      setStatus('');
      inRoom();
      // cada jogador nasce ao lado dos outros na porta da fábrica (a vaga define o lugar)
      const dx = (net.color - 1.5) * 3;
      Object.assign(player, { x: lvl.spawn.x + dx, z: lvl.spawn.z, vy: 0 });
      player.y = surfaceAt(player.x, player.z);
      Object.assign(view, { yaw: lvl.spawn.yaw, pitch: -0.4 }); // olhando para a neve à frente
      Object.assign(ride, { x: player.x + 4, z: lvl.z1 + 2, yaw: 0, speed: 0 });
      state.inV = false;
      // o mundo e o equipamento vieram do anfitrião: redesenha tudo
      buildTool();
      spawnVehicle();
      syncFleet(false);
      buildPostos();
      renderShop();
      ui();
      hudSnap();
    } catch (e) {
      setStatus(t('Não deu para entrar: {reason}.', { reason: e.message }), true);
      log('warn', 'multijogador: não deu para entrar na sala', { motivo: String(e.message) });
      $('mpCreate').disabled = $('mpJoin').disabled = false;
    }
  };
  $('mpJoin').addEventListener('click', join);
  $('mpCodeIn').addEventListener('keydown', e => e.key === 'Enter' && join());
}

/* ---------- eventos da sala durante o jogo ---------- */
onNet(ev => {
  if (ev.type === 'players') renderPlayers();
  else if (ev.type === 'joined') {
    toast(t('{name} entrou na sala', { name: ev.name }), 'gold');
    sfx.unlock();
  } else if (ev.type === 'left') toast(t('{name} saiu da sala', { name: ev.name }));
  else if (ev.type === 'fleet') syncFleet(true);
  else if (ev.type === 'postos') buildPostos();
  else if (ev.type === 'buy') {
    // (anfitrião) pedido de compra de outro jogador: pessoal = desconta e libera; da sala = compra aqui
    const who = net.players.get(ev.from)?.name || t('Alguém'),
      personal = ['tool', 'sled', 'boots', 'veh', 'fup', 'vup'].includes(String(ev.k).split(':')[0]);
    if (personal) {
      if (pay(ev.cost)) {
        ev.reply({ t: 'grant', k: ev.k });
        toast(t('{name} gastou {money} do caixa', { name: who, money: money(ev.cost) }), '');
      } else ev.reply({ t: 'deny', k: ev.k });
    } else {
      const m0 = state.money;
      buy(ev.k, null, ev.at);
      if (state.money < m0) toast(t('{name} comprou para a sala ({money})', { name: who, money: money(m0 - state.money) }), 'gold');
    }
    ui();
  } else if (ev.type === 'act') {
    if (ev.a === 'sell') sellAction();
    else if (ev.a === 'bonus') addIncome(Math.max(0, Math.min(+ev.v || 0, 1e30)));
    else if (ev.a === 'sellHop') sellHopperAction();
  } else if (ev.type === 'grant') {
    grantBuy(ev.k);
    renderShop();
  } else if (ev.type === 'deny') {
    toast(t('O caixa da sala não tem dinheiro para isso agora.'), 'warn');
    sfx.nope();
  } else if (ev.type === 'hostLeft') hostLeft();
});
/** O anfitrião fechou a sala: aviso e volta ao menu. */
function hostLeft() {
  document.getElementById('mpGone')?.remove();
  const w = document.createElement('div');
  w.className = 'ui';
  w.id = 'mpGone';
  w.setAttribute('role', 'dialog');
  w.innerHTML = `<div class="box"><h3>${t('A sala fechou')}</h3><p>${t('O anfitrião saiu do jogo. Crie uma sala nova ou entre em outra.')}</p><button class="btn" id="mpBack">${t('Voltar ao menu')}</button></div>`;
  document.body.appendChild(w);
  document.exitPointerLock?.();
  $('mpBack').addEventListener('click', () => location.reload());
}
