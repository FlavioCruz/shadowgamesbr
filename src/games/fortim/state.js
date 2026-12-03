/**
 * O que fica salvo no navegador: nome e cor, configurações, estatísticas, as últimas escolhas de cada
 * modo e o recorde do modo sem fim por mapa. A campanha em andamento fica numa chave à parte (é grande:
 * leva o que mudou no mundo), gravada a cada amanhecer.
 */
import { createStore } from '../../shared/arcade/storage.js';
import { MAPS } from './config/maps.js';
import { DIFFICULTY_IDS } from './config/enemies.js';

export const SAVE_KEY = 'fortim';
export const SAVE_VERSION = 1;
export const CAMPAIGN_KEY = 'fortim.campanha';

export const freshProfile = () => ({
  name: '',
  color: 0,
  campaign: { map: 'clareira', difficulty: 'normal' },
  endless: { map: 'clareira', difficulty: 'normal' },
  free: { map: 'clareira' },
  coop: { map: 'clareira', difficulty: 'normal', mode: 'campanha' },
  settings: { volume: 0.8, muted: false, quality: '', sens: 1, invert: false, fov: 75, firstPerson: false, shake: true, numbers: true },
  stats: { nights: 0, kills: 0, built: 0, wins: 0, playSeconds: 0 },
  best: {},
  seenHelp: false
});

const mapOk = id => (MAPS.some(m => m.id === id) ? id : 'clareira');
const diffOk = id => (DIFFICULTY_IDS.includes(id) ? id : 'normal');
const store = createStore(SAVE_KEY, SAVE_VERSION, freshProfile());
export const profile = sanitize(store.get());

export function sanitize(saved) {
  const base = freshProfile(),
    out = { ...base, ...saved };
  out.name = String(saved.name || '').slice(0, 16);
  out.color = Math.max(0, Math.min(3, Math.floor(+saved.color || 0)));
  out.campaign = { map: mapOk(saved.campaign?.map), difficulty: diffOk(saved.campaign?.difficulty) };
  out.endless = { map: mapOk(saved.endless?.map), difficulty: diffOk(saved.endless?.difficulty) };
  out.free = { map: mapOk(saved.free?.map) };
  out.coop = { map: mapOk(saved.coop?.map), difficulty: diffOk(saved.coop?.difficulty), mode: saved.coop?.mode === 'semfim' ? 'semfim' : 'campanha' };
  out.settings = { ...base.settings, ...(saved.settings || {}) };
  out.stats = { ...base.stats, ...(saved.stats || {}) };
  out.best = Object.fromEntries(Object.entries(saved.best || {}).filter(([k, v]) => MAPS.some(m => m.id === k) && Number.isFinite(v)));
  return out;
}
export function save() {
  store.update(profile);
}
export const settingsStore = {
  get: () => profile.settings,
  update(changes) {
    Object.assign(profile.settings, changes);
    save();
    return profile.settings;
  }
};

/* ---------------- campanha ---------------- */
export function loadCampaign() {
  try {
    const raw = JSON.parse(localStorage.getItem(CAMPAIGN_KEY) || 'null');
    if (!raw || raw.v !== 1 || !MAPS.some(m => m.id === raw.map)) return null;
    return raw;
  } catch {
    return null;
  }
}
/** Grava a campanha. Devolve false se não coube (o navegador recusou). */
export function storeCampaign(data) {
  try {
    localStorage.setItem(CAMPAIGN_KEY, JSON.stringify({ v: 1, ...data }));
    return true;
  } catch {
    return false;
  }
}
export function clearCampaign() {
  try {
    localStorage.removeItem(CAMPAIGN_KEY);
  } catch {
    /* sem acesso: nada a apagar */
  }
}
