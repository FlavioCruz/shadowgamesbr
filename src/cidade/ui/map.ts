/**
 * O minimapa (canto inferior esquerdo, roda com a câmara) e o mapa grande (M), os dois pintados a partir do
 * raster da escala (`map.bin`). No mapa grande: arrastar move, a roda aproxima, clicar num sítio ou num
 * lugar da lista faz a viagem rápida.
 */
import { MAP_KIND, type Manifest, type Overview } from '../data/format.ts';
import { t } from '../i18n.ts';

/** As cores e os nomes dos tipos de ponto de interesse (os de pipeline/cidade/osm.ts, poiKind). */
const POI_STYLE: Record<string, [string, string]> = {
  transport: ['#3b8fe8', 'Transportes'],
  shopping: ['#e14fa8', 'Compras'],
  culture: ['#9a63e8', 'Cultura e lazer'],
  sport: ['#3cc46a', 'Desporto'],
  health: ['#e8453b', 'Saúde'],
  education: ['#f0902e', 'Ensino'],
  park: ['#2e9a52', 'Parques e miradouros'],
  religion: ['#b58a5a', 'Igrejas'],
  civic: ['#9aa3ad', 'Serviços públicos'],
  monument: ['#e8c23b', 'Monumentos']
};
/** Os que aparecem já com pouco zoom (os maiores marcos); os outros só de perto. */
const POI_EARLY = new Set(['transport', 'shopping', 'sport', 'monument']);

const COLORS: Record<number, [number, number, number]> = {
  [MAP_KIND.land]: [44, 46, 50],
  [MAP_KIND.water]: [30, 66, 98],
  [MAP_KIND.green]: [46, 72, 46],
  [MAP_KIND.sand]: [100, 92, 70],
  [MAP_KIND.building]: [74, 77, 86],
  [MAP_KIND.path]: [88, 90, 96],
  [MAP_KIND.minor]: [150, 152, 158],
  [MAP_KIND.major]: [222, 178, 86],
  [MAP_KIND.rail]: [150, 104, 92]
};

/** A imagem do mapa: um pixel por célula do raster. */
export function paintOverview(o: Overview): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = o.w;
  cv.height = o.h;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(o.w, o.h);
  const d = img.data;
  for (let i = 0; i < o.cells.length; i++) {
    const c = COLORS[o.cells[i]] ?? COLORS[MAP_KIND.land];
    d[i * 4] = c[0];
    d[i * 4 + 1] = c[1];
    d[i * 4 + 2] = c[2];
    d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

export interface MapMarker {
  x: number;
  z: number;
  yaw: number;
  driving: boolean;
}

export class Minimap {
  private ctx: CanvasRenderingContext2D;
  private img: HTMLCanvasElement;
  private o: Overview;
  private size: number;
  constructor(canvas: HTMLCanvasElement, img: HTMLCanvasElement, o: Overview) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.size = canvas.clientWidth || 190;
    canvas.width = this.size * dpr;
    canvas.height = this.size * dpr;
    this.ctx = canvas.getContext('2d')!;
    this.ctx.scale(dpr, dpr);
    this.img = img;
    this.o = o;
  }
  draw(me: MapMarker, camYaw: number, speed: number): void {
    const { ctx, o, size } = this;
    const half = size / 2;
    const pxPerM = Math.max(0.35, 1.1 - speed * 0.012);
    ctx.save();
    ctx.clearRect(0, 0, size, size);
    ctx.beginPath();
    ctx.arc(half, half, half - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgb(30,66,98)';
    ctx.fillRect(0, 0, size, size);
    ctx.translate(half, half);
    ctx.rotate(camYaw);
    ctx.scale(pxPerM * o.step, pxPerM * o.step);
    ctx.translate(-(me.x - o.x0) / o.step, -(me.z - o.z0) / o.step);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.img, 0, 0);
    ctx.restore();
    // o jogador: seta no centro, a apontar para onde vai (relativo à câmara)
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(camYaw - me.yaw);
    ctx.fillStyle = me.driving ? '#ffcf2e' : '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
    // norte
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(camYaw);
    ctx.fillStyle = '#ff6a5a';
    ctx.font = '700 12px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.translate(0, -half + 11);
    ctx.rotate(-camYaw);
    ctx.fillText('N', 0, 0);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(half, half, half - 1, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export class BigMap {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private img: HTMLCanvasElement;
  private o: Overview;
  private manifest: Manifest;
  private cx = 0;
  private cz = 0;
  private scale = 0.5; // px por metro
  private me: MapMarker = { x: 0, z: 0, yaw: 0, driving: false };
  private drag: { x: number; y: number; moved: boolean } | null = null;
  onTravel: (x: number, z: number) => void = () => {};
  constructor(canvas: HTMLCanvasElement, img: HTMLCanvasElement, o: Overview, manifest: Manifest) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.img = img;
    this.o = o;
    this.manifest = manifest;
    canvas.addEventListener('pointerdown', e => {
      this.drag = { x: e.clientX, y: e.clientY, moved: false };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (!this.drag) return;
      const dx = e.clientX - this.drag.x,
        dy = e.clientY - this.drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) this.drag.moved = true;
      if (!this.drag.moved) return;
      this.cx -= dx / this.scale;
      this.cz -= dy / this.scale;
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
      this.draw();
    });
    canvas.addEventListener('pointerup', e => {
      const d = this.drag;
      this.drag = null;
      if (!d || d.moved) return;
      const [x, z] = this.toWorld(e.clientX, e.clientY);
      this.onTravel(x, z);
    });
    canvas.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        const [wx, wz] = this.toWorld(e.clientX, e.clientY);
        const k = e.deltaY < 0 ? 1.25 : 0.8;
        this.scale = Math.max(0.08, Math.min(4, this.scale * k));
        // mantém o ponto debaixo do rato no sítio
        const [nx, nz] = this.toWorld(e.clientX, e.clientY);
        this.cx += wx - nx;
        this.cz += wz - nz;
        this.draw();
      },
      { passive: false }
    );
  }
  private toWorld(clientX: number, clientY: number): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return [this.cx + (clientX - r.left - r.width / 2) / this.scale, this.cz + (clientY - r.top - r.height / 2) / this.scale];
  }
  open(me: MapMarker): void {
    this.me = me;
    this.cx = me.x;
    this.cz = me.z;
    this.resize();
  }
  resize(): void {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.round(r.width * dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw();
  }
  draw(): void {
    const { ctx, o } = this;
    const r = this.canvas.getBoundingClientRect();
    const w = r.width,
      h = r.height;
    ctx.fillStyle = 'rgb(30,66,98)';
    ctx.fillRect(0, 0, w, h);
    const sx = (x: number) => w / 2 + (x - this.cx) * this.scale,
      sz = (z: number) => h / 2 + (z - this.cz) * this.scale;
    ctx.imageSmoothingEnabled = this.scale * o.step < 2;
    ctx.drawImage(this.img, sx(o.x0), sz(o.z0), o.w * o.step * this.scale, o.h * o.step * this.scale);
    // os nomes não se atropelam: cada rótulo ocupa um retângulo e os seguintes que o cruzem ficam de fora
    const taken: [number, number, number, number][] = [];
    const free = (x: number, y: number, w2: number, h2: number) => {
      if (x + w2 < 0 || x - w2 > w || y + h2 < 0 || y - h2 > h) return false;
      if (taken.some(([a, b, c, d]) => x - w2 < c && x + w2 > a && y - h2 < d && y + h2 > b)) return false;
      taken.push([x - w2, y - h2, x + w2, y + h2]);
      return true;
    };
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // a legenda (os tipos que este mapa tem), no canto: o sítio dela fica reservado
    const kinds = Object.keys(POI_STYLE).filter(k => (this.manifest.pois ?? []).some(p => p.kind === k));
    ctx.font = '700 12px Nunito, sans-serif';
    const lw = Math.max(...kinds.map(k => ctx.measureText(t(POI_STYLE[k][1])).width), 0) + 34;
    const lh = kinds.length * 18 + 12;
    if (kinds.length) taken.push([w - lw - 12, h - lh - 12, w, h]);
    // lugares da viagem rápida primeiro (ocupam o seu sítio), depois bairros e pontos de interesse
    ctx.font = '700 13px Nunito, sans-serif';
    for (const p of this.manifest.places) free(sx(p.x), sz(p.z) - 13, ctx.measureText(p.name).width / 2 + 4, 9);
    // bairros
    ctx.font = `800 ${this.scale > 0.6 ? 14 : 12}px Nunito, sans-serif`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    if (this.scale > 0.1)
      for (const a of this.manifest.areas) {
        const name = a.name.toUpperCase();
        const x = sx(a.x),
          y = sz(a.z);
        if (!free(x, y, ctx.measureText(name).width / 2 + 3, 9)) continue;
        ctx.strokeText(name, x, y);
        ctx.fillText(name, x, y);
      }
    // pontos de interesse: um ponto da cor do tipo e o nome (de perto)
    ctx.font = '700 11px Nunito, sans-serif';
    for (const p of this.manifest.pois ?? []) {
      const st = POI_STYLE[p.kind];
      if (!st || (this.scale < 0.35 && !POI_EARLY.has(p.kind)) || this.scale < 0.15) continue;
      const x = sx(p.x),
        y = sz(p.z);
      if (x < -20 || x > w + 20 || y < -20 || y > h + 20) continue;
      ctx.fillStyle = st[0];
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (this.scale < 0.6 && !POI_EARLY.has(p.kind)) continue;
      const tw = ctx.measureText(p.name).width;
      if (!free(x, y + 12, tw / 2 + 3, 7)) continue;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      ctx.strokeText(p.name, x, y + 12);
      ctx.fillStyle = '#fff';
      ctx.fillText(p.name, x, y + 12);
    }
    // a legenda
    if (kinds.length) {
      ctx.font = '700 12px Nunito, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(15,18,24,0.72)';
      ctx.fillRect(w - lw - 12, h - lh - 12, lw, lh);
      kinds.forEach((k, i) => {
        const y = h - lh - 12 + 15 + i * 18;
        ctx.fillStyle = POI_STYLE[k][0];
        ctx.beginPath();
        ctx.arc(w - lw - 12 + 14, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e8eaee';
        ctx.fillText(t(POI_STYLE[k][1]), w - lw - 12 + 26, y + 1);
      });
      ctx.textAlign = 'center';
    }
    // lugares
    ctx.font = '700 13px Nunito, sans-serif';
    for (const p of this.manifest.places) {
      const x = sx(p.x),
        y = sz(p.z);
      ctx.fillStyle = '#ffcf2e';
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1b1d22';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 3;
      ctx.strokeText(p.name, x, y - 13);
      ctx.fillText(p.name, x, y - 13);
    }
    // o jogador
    ctx.save();
    ctx.translate(sx(this.me.x), sz(this.me.z));
    ctx.rotate(-this.me.yaw);
    ctx.fillStyle = this.me.driving ? '#ffcf2e' : '#fff';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
}
