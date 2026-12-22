// Tiny synth kit shared by the sound effects and the band.

export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

export interface Kit {
  ctx: BaseAudioContext;
  noise: AudioBuffer;
  room: AudioBuffer;
  waves: { organ: PeriodicWave; reed: PeriodicWave; tuba: PeriodicWave; squeeze: PeriodicWave };
}

function wave(ctx: BaseAudioContext, amps: number[]): PeriodicWave {
  const im = new Float32Array(amps.length + 1);
  amps.forEach((a, i) => { im[i + 1] = a; });
  return ctx.createPeriodicWave(new Float32Array(im.length), im);
}

export function makeKit(ctx: BaseAudioContext): Kit {
  const rate = ctx.sampleRate;
  const noise = ctx.createBuffer(1, rate * 2, rate);
  const n = noise.getChannelData(0);
  for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  // canvas-tent room: short, dark, slightly diffuse
  const room = ctx.createBuffer(2, Math.floor(rate * 1.1), rate);
  for (let c = 0; c < 2; c++) {
    const d = room.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / d.length;
      lp += (Math.random() * 2 - 1 - lp) * (0.55 - 0.4 * t);
      d[i] = lp * (1 - t) ** 3.2 * Math.min(1, i / (rate * 0.008));
    }
  }
  return {
    ctx, noise, room,
    waves: {
      organ: wave(ctx, [1, 0.42, 0.12, 0.2, 0.03, 0.04, 0, 0.05]),
      reed: wave(ctx, [1, 0.05, 0.5, 0.04, 0.28, 0.03, 0.12, 0.02, 0.06]),
      tuba: wave(ctx, [0.8, 0.75, 0.5, 0.3, 0.18, 0.1, 0.05, 0.03]),
      squeeze: wave(ctx, [0.7, 0.45, 0.4, 0.25, 0.22, 0.12, 0.1, 0.06]),
    },
  };
}

export interface ToneOpts {
  /** start offset, seconds */
  t?: number;
  /** frequency, or [offset, freq] breakpoints glided exponentially */
  f: number | [number, number][];
  /** total length */
  d: number;
  /** peak gain */
  g: number;
  w?: OscillatorType | PeriodicWave;
  attack?: number;
  /** time (from start) the peak is held before decaying */
  hold?: number;
  detune?: number;
  vib?: [rate: number, cents: number];
  fm?: [ratio: number, index: number];
  /** filter: type defaults to lowpass; f may be breakpoints */
  flt?: FilterOpts;
}
export interface FilterOpts { type?: BiquadFilterType; f: number | [number, number][]; q?: number }
export interface NoiseOpts { t?: number; d: number; g: number; attack?: number; hold?: number; flt: FilterOpts; flt2?: FilterOpts }

/** One sounding event: owns its nodes and tears them all down when the last source ends. */
export class Voice {
  readonly out: GainNode;
  end = 0;
  dead = false;
  private nodes: AudioNode[] = [];
  private live = new Set<AudioScheduledSourceNode>();

  constructor(private kit: Kit, dests: AudioNode[], readonly at: number, gain = 1, pan = 0) {
    const { ctx } = kit;
    this.out = ctx.createGain();
    this.out.gain.value = gain;
    this.nodes.push(this.out);
    let tail: AudioNode = this.out;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      this.out.connect(p);
      this.nodes.push(p);
      tail = p;
    }
    for (const d of dests) tail.connect(d);
  }

  private track(s: AudioScheduledSourceNode, start: number, stop: number, offset?: number) {
    this.live.add(s);
    this.nodes.push(s);
    this.end = Math.max(this.end, stop);
    s.onended = () => {
      s.onended = null;
      this.live.delete(s);
      if (!this.live.size) this.free();
    };
    if (offset !== undefined) (s as AudioBufferSourceNode).start(start, offset);
    else s.start(start);
    s.stop(stop);
  }

  private free() {
    if (this.dead) return;
    this.dead = true;
    for (const n of this.nodes) n.disconnect();
    this.nodes.length = 0;
  }

  /** fast fade so a newer sound can have the slot */
  cut(now: number) {
    if (this.dead) return;
    this.out.gain.setTargetAtTime(0, now, 0.008);
    for (const s of this.live) try { s.stop(now + 0.05); } catch { /* already stopped */ }
    this.end = now + 0.05;
  }

  private sweep(p: AudioParam, f: number | [number, number][], t0: number) {
    if (typeof f === 'number') { p.setValueAtTime(f, t0); return; }
    p.setValueAtTime(f[0][1], t0 + f[0][0]);
    for (let i = 1; i < f.length; i++) p.exponentialRampToValueAtTime(Math.max(1, f[i][1]), t0 + f[i][0]);
  }

  private env(t0: number, d: number, peak: number, attack: number, hold: number): GainNode {
    const g = this.kit.ctx.createGain();
    const a = Math.min(attack, d * 0.8);
    const h = clamp(hold, a, d * 0.95);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    if (h > a) g.gain.setValueAtTime(peak, t0 + h);
    g.gain.exponentialRampToValueAtTime(Math.max(1e-5, peak * 0.002), t0 + d);
    g.gain.linearRampToValueAtTime(0, t0 + d + 0.01);
    this.nodes.push(g);
    g.connect(this.out);
    return g;
  }

  private filter(o: FilterOpts, t0: number, dest: AudioNode): BiquadFilterNode {
    const f = this.kit.ctx.createBiquadFilter();
    f.type = o.type ?? 'lowpass';
    f.Q.value = o.q ?? 0.7;
    this.sweep(f.frequency, o.f, t0);
    f.connect(dest);
    this.nodes.push(f);
    return f;
  }

  tone(o: ToneOpts): this {
    const { ctx } = this.kit;
    const t0 = this.at + (o.t ?? 0);
    const stop = t0 + o.d + 0.02;
    const osc = ctx.createOscillator();
    if (o.w instanceof PeriodicWave) osc.setPeriodicWave(o.w);
    else osc.type = o.w ?? 'sine';
    this.sweep(osc.frequency, o.f, t0);
    if (o.detune) osc.detune.value = o.detune;
    let dest: AudioNode = this.env(t0, o.d, o.g, o.attack ?? 0.004, o.hold ?? 0);
    if (o.flt) dest = this.filter(o.flt, t0, dest);
    osc.connect(dest);
    if (o.vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = o.vib[0];
      lg.gain.value = o.vib[1];
      l.connect(lg).connect(osc.detune);
      this.nodes.push(lg);
      this.track(l, t0, stop);
    }
    if (o.fm) {
      const f0 = typeof o.f === 'number' ? o.f : o.f[0][1];
      const m = ctx.createOscillator(), mg = ctx.createGain();
      m.frequency.value = f0 * o.fm[0];
      mg.gain.setValueAtTime(f0 * o.fm[1], t0);
      mg.gain.exponentialRampToValueAtTime(Math.max(0.01, f0 * o.fm[1] * 0.02), t0 + o.d);
      m.connect(mg).connect(osc.frequency);
      this.nodes.push(mg);
      this.track(m, t0, stop);
    }
    this.track(osc, t0, stop);
    return this;
  }

  hiss(o: NoiseOpts): this {
    const s = this.kit.ctx.createBufferSource();
    const t0 = this.at + (o.t ?? 0);
    s.buffer = this.kit.noise;
    s.loop = true;
    let dest: AudioNode = this.env(t0, o.d, o.g, o.attack ?? 0.002, o.hold ?? 0);
    if (o.flt2) dest = this.filter(o.flt2, t0, dest);
    s.connect(this.filter(o.flt, t0, dest));
    this.track(s, t0, t0 + o.d + 0.02, Math.random() * 1.9);
    return this;
  }
}
