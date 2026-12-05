/**
 * Perfilador da placa de vídeo (só para os testes de desempenho): mede o tempo de cada passe com as consultas
 * de tempo do WebGL 2 (EXT_disjoint_timer_query_webgl2). Desligado por omissão; os resultados chegam uns
 * quadros depois e ficam numa média móvel (ms).
 */
import type * as THREE from 'three';

interface Ext {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}

export class GpuProfiler {
  enabled = false;
  readonly ms: Record<string, number> = {};
  private gl: WebGL2RenderingContext;
  private ext: Ext | null;
  private pending: { name: string; q: WebGLQuery }[] = [];
  private active: string | null = null;
  constructor(renderer: THREE.WebGLRenderer) {
    this.gl = renderer.getContext() as WebGL2RenderingContext;
    this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2') as Ext | null;
  }
  begin(name: string): void {
    if (!this.enabled || !this.ext || this.active) return;
    const q = this.gl.createQuery()!;
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q);
    this.active = name;
    this.pending.push({ name, q });
  }
  end(): void {
    if (!this.active || !this.ext) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.active = null;
  }
  /** Lê as consultas que já terminaram. */
  poll(): void {
    if (!this.ext) return;
    const gl = this.gl;
    const disjoint = gl.getParameter(this.ext.GPU_DISJOINT_EXT);
    this.pending = this.pending.filter(({ name, q }) => {
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return true;
      if (!disjoint) {
        const t = (gl.getQueryParameter(q, gl.QUERY_RESULT) as number) / 1e6;
        this.ms[name] = this.ms[name] === undefined ? t : this.ms[name] + (t - this.ms[name]) * 0.1;
      }
      gl.deleteQuery(q);
      return false;
    });
  }
}
