/**
 * O som, todo sintetizado (nada para baixar): o motor (duas ondas em dente de serra com filtro, o tom
 * segue a velocidade e o acelerador), a buzina, os choques e o vento a alta velocidade. Começa no primeiro
 * clique (os navegadores só deixam tocar depois de um gesto).
 */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private engineGain!: GainNode;
  private oscA!: OscillatorNode;
  private oscB!: OscillatorNode;
  private filter!: BiquadFilterNode;
  private windGain!: GainNode;
  private hornGain!: GainNode;
  private rainGain!: GainNode;
  private mallGain!: GainNode;
  volume = 0.7;
  start(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(ctx.destination);
    // motor
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 600;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.oscA = ctx.createOscillator();
    this.oscB = ctx.createOscillator();
    this.oscA.type = 'sawtooth';
    this.oscB.type = 'square';
    const bGain = ctx.createGain();
    bGain.gain.value = 0.35;
    this.oscA.connect(this.filter);
    this.oscB.connect(bGain).connect(this.filter);
    this.filter.connect(this.engineGain).connect(this.master);
    this.oscA.start();
    this.oscB.start();
    // vento: ruído filtrado
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const wf = ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.value = 700;
    wf.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    src.connect(wf).connect(this.windGain).connect(this.master);
    src.start();
    // chuva: o mesmo ruído, mais agudo e chiado (gotas no chão), com o rumor grave por baixo
    const rs = ctx.createBufferSource();
    rs.buffer = noise;
    rs.loop = true;
    rs.playbackRate.value = 0.83;
    const rh = ctx.createBiquadFilter();
    rh.type = 'highpass';
    rh.frequency.value = 900;
    const rl = ctx.createBiquadFilter();
    rl.type = 'lowpass';
    rl.frequency.value = 7000;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rs.connect(rh).connect(rl).connect(this.rainGain).connect(this.master);
    rs.start();
    // o burburinho de dentro do shopping: ruído na banda das vozes, com o volume a ondular devagar (duas ondas lentas)
    const ms = ctx.createBufferSource();
    ms.buffer = noise;
    ms.loop = true;
    ms.playbackRate.value = 0.61;
    const mb = ctx.createBiquadFilter();
    mb.type = 'bandpass';
    mb.frequency.value = 620;
    mb.Q.value = 0.9;
    const mod = ctx.createGain();
    mod.gain.value = 0.6;
    for (const [f, g] of [
      [0.37, 0.25],
      [1.7, 0.12]
    ]) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = f;
      const lg = ctx.createGain();
      lg.gain.value = g;
      lfo.connect(lg).connect(mod.gain);
      lfo.start();
    }
    this.mallGain = ctx.createGain();
    this.mallGain.gain.value = 0;
    ms.connect(mb).connect(mod).connect(this.mallGain).connect(this.master);
    ms.start();
    // buzina: duas notas (como as dos carros europeus, fá e lá)
    this.hornGain = ctx.createGain();
    this.hornGain.gain.value = 0;
    const hf = ctx.createBiquadFilter();
    hf.type = 'lowpass';
    hf.frequency.value = 2200;
    for (const f of [349, 440]) {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = f;
      o.connect(hf);
      o.start();
    }
    hf.connect(this.hornGain).connect(this.master);
  }
  setVolume(v: number): void {
    this.volume = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }
  /** driving: no carro? speed m/s, throttle 0..1. */
  engine(driving: boolean, speed: number, throttle: number): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // caixa de 5 velocidades: o regime sobe e cai a cada mudança
    const kmh = Math.abs(speed) * 3.6;
    const gears = [0, 22, 45, 75, 110, 150];
    let g = 0;
    while (g < gears.length - 1 && kmh > gears[g + 1]) g++;
    const lo = gears[g],
      hi = gears[g + 1] ?? 200;
    const rpm = 900 + ((kmh - lo) / (hi - lo)) * 4200 + throttle * 600;
    const f = rpm / 60;
    this.oscA.frequency.setTargetAtTime(f, t, 0.05);
    this.oscB.frequency.setTargetAtTime(f * 0.5, t, 0.05);
    this.filter.frequency.setTargetAtTime(300 + throttle * 900 + rpm * 0.15, t, 0.08);
    this.engineGain.gain.setTargetAtTime(driving ? 0.1 + throttle * 0.08 : 0, t, 0.1);
    this.windGain.gain.setTargetAtTime(Math.min(0.25, Math.max(0, kmh - 40) / 500), t, 0.2);
  }
  /** A chuva (0-1); dentro do carro ouve-se mais abafada e mais forte (no tejadilho). */
  rain(level: number, inCar: boolean): void {
    if (!this.ctx) return;
    this.rainGain.gain.setTargetAtTime(level * (inCar ? 0.16 : 0.1), this.ctx.currentTime, 0.4);
  }
  /** O burburinho de dentro do shopping (0 fora, 1 lá dentro). */
  mall(level: number): void {
    if (!this.ctx) return;
    this.mallGain.gain.setTargetAtTime(level * 0.09, this.ctx.currentTime, 0.8);
  }
  horn(on: boolean): void {
    if (!this.ctx) return;
    this.hornGain.gain.setTargetAtTime(on ? 0.12 : 0, this.ctx.currentTime, 0.015);
  }
  /** Pancada (choque do carro, aterragem): ruído curto com o volume da força. */
  hit(force: number): void {
    if (!this.ctx || force < 0.08) return;
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500 + force * 1500;
    const g = ctx.createGain();
    g.gain.value = Math.min(0.8, force);
    src.connect(f).connect(g).connect(this.master);
    src.start();
  }
  /** Um passo (a pé). */
  step(run: boolean): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * 0.05);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = run ? 900 : 700;
    const g = ctx.createGain();
    g.gain.value = run ? 0.09 : 0.05;
    src.connect(f).connect(g).connect(this.master);
    src.start();
  }
  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }
}
