/**
 * O placar: a ordem de serviço do nível (peças pedidas e o minério que falta minerar), os créditos, a
 * mochila (kg e o que tem dentro) e a fila da refinaria, a potência do laser, o medidor de carga da rocha
 * (com a faixa certa em verde, a sobrecarga em vermelho e a fratura enchendo), o scanner da rocha na mira,
 * a bússola de veios, avisos e os números que sobem do centro da tela.
 */
import { el } from '../../../shared/dom.js';
import { ORES } from '../config.js';
import { kgLabel, percent } from '../units.js';
import { durationLabel, formatNumber } from '../../../shared/format.js';
import { t } from '../i18n.js';

const $ = id => document.getElementById(id);
const FLOAT_LIFE_MS = 1100;
const TOAST_MS = 4200;
const TOASTS_MAX = 3;
const ZONE_TEXT = { low: t('Carga baixa: mais potência'), ok: t('Na faixa! Segure o laser'), over: t('Sobrecarga! O minério está queimando') };
/** Créditos: "1.250 cr". */
export const creditsLabel = n => `${formatNumber(n)} cr`;

/** Uma bolinha com a cor do minério, o nome e um valor. */
export const oreChip = (ore, text, extra = '') => el('span', `chip ${extra}`, {}, el('i', '', { style: `background:#${ORES[ore].color.toString(16).padStart(6, '0')}` }), `${ORES[ore].n} ${text}`);

export function createHud() {
  const nodes = Object.fromEntries(
    [
      'orderLevel',
      'orderClient',
      'orderLines',
      'orderMissing',
      'credits',
      'refineryRow',
      'refineryText',
      'bagText',
      'bagBar',
      'bagOres',
      'powerText',
      'powerBar',
      'gauge',
      'meterWindow',
      'meterMark',
      'gaugeZone',
      'fractureBar',
      'scan',
      'scanName',
      'scanBody',
      'compass',
      'compassArrow',
      'compassText',
      'prompt',
      'floats',
      'toasts',
      'cross'
    ].map(id => [id, $(id)])
  );
  const shown = {};
  function text(id, value) {
    if (shown[id] === value) return;
    shown[id] = value;
    nodes[id].textContent = value;
  }
  /** Só refaz uma parte quando a assinatura dela muda. */
  function once(id, signature, build) {
    if (shown[id] === signature) return;
    shown[id] = signature;
    build();
  }

  return {
    update(view) {
      text('bagText', `${kgLabel(view.bagKg)} / ${kgLabel(view.bagCap)}`);
      nodes.bagBar.style.setProperty('--fill', Math.min(1, view.bagKg / view.bagCap).toFixed(3));
      nodes.bagBar.classList.toggle('full', view.bagKg >= view.bagCap - 0.05);
      once('bagOres', JSON.stringify(view.bagOres), () =>
        nodes.bagOres.replaceChildren(...Object.entries(view.bagOres).map(([ore, kg]) => oreChip(ore, kgLabel(kg))))
      );
      this.order(view.order);
      text('credits', creditsLabel(view.credits));
      nodes.refineryRow.hidden = !view.refinery;
      if (view.refinery) text('refineryText', t('{kg} na fila · {time}', { kg: kgLabel(view.refinery.kg), time: durationLabel(view.refinery.eta) }));
      text('powerText', percent(view.power));
      nodes.powerBar.style.setProperty('--fill', view.power.toFixed(3));
      this.gauge(view.gauge);
      this.scan(view.scan);
      this.compass(view.compass);
      text('prompt', view.prompt || '');
    },
    /** A ordem de serviço: nível, cliente, as peças (prontas / pedidas) e o minério que falta. */
    order(o) {
      text('orderLevel', t('Nível {n} · Ordem de serviço', { n: o.level }));
      text('orderClient', o.client);
      once('orderLines', JSON.stringify(o.lines), () =>
        nodes.orderLines.replaceChildren(...o.lines.map(line => el('span', `line${line.have >= line.need ? ' done' : ''}`, {}, el('span', '', {}, line.name), el('b', '', {}, `${Math.min(line.have, line.need)}/${line.need}`))))
      );
      once('orderMissing', JSON.stringify(o.missing), () => {
        const entries = Object.entries(o.missing);
        nodes.orderMissing.replaceChildren(...(entries.length ? [el('small', 'label', {}, t('Falta minerar (refinado):')), ...entries.map(([ore, kg]) => oreChip(ore, kgLabel(kg)))] : []));
      });
    },
    /** O medidor de carga (só com o laser numa rocha). */
    gauge(g) {
      nodes.gauge.hidden = !g;
      if (!g) return;
      const [low, high] = g.window;
      nodes.meterWindow.style.bottom = `${low * 100}%`;
      nodes.meterWindow.style.height = `${(high - low) * 100}%`;
      nodes.meterMark.style.bottom = `${g.charge * 100}%`;
      nodes.gauge.dataset.zone = g.zone;
      nodes.gauge.style.setProperty('--over', `${high * 100}%`);
      text('gaugeZone', ZONE_TEXT[g.zone]);
      nodes.fractureBar.style.setProperty('--fill', Math.min(1, g.fracture).toFixed(3));
    },
    /** O que se sabe da rocha na mira (tudo, com o scanner). */
    scan(s) {
      nodes.scan.hidden = !s;
      if (!s) return;
      text('scanName', s.name);
      once('scanBody', JSON.stringify(s.lines), () =>
        nodes.scanBody.replaceChildren(
          ...s.lines.map(line => (line.ore ? oreChip(line.ore, line.text) : el('small', line.tone || '', {}, line.text)))
        )
      );
    },
    /** A seta para a rocha rica mais perto (com a Bússola de veios). */
    compass(c) {
      nodes.compass.hidden = !c;
      if (!c) return;
      nodes.compassArrow.style.transform = `rotate(${c.angle}rad)`;
      text('compassText', c.text);
    },
    /** A mira pisca (o laser ou o trator pegaram em algo). */
    aimAt(kind) {
      nodes.cross.dataset.aim = kind || '';
    },
    float(label, tone = '') {
      const node = el('span', `float ${tone}`, {}, label);
      node.style.left = `${50 + (Math.random() - 0.5) * 8}%`;
      nodes.floats.append(node);
      setTimeout(() => node.remove(), FLOAT_LIFE_MS);
    },
    toast(title, detail = '', tone = '') {
      const node = el('div', `toast ${tone}`, {}, el('b', '', {}, title), ...(detail ? [el('span', '', {}, detail)] : []));
      nodes.toasts.append(node);
      while (nodes.toasts.children.length > TOASTS_MAX) nodes.toasts.firstChild.remove();
      setTimeout(() => node.remove(), TOAST_MS);
    }
  };
}
