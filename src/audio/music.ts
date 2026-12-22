import { Voice, clamp, hz, type Kit } from './synth';
import { SONGS, parseChords, parseMelody, type Chord, type Lead, type Note, type Section, type TrackId } from './songs';

type Bus = 'lead' | 'stab' | 'bass' | 'drum' | 'extra' | 'counter' | 'bell';
interface Ev { t: number; fn: (t: number) => void }

/** Folds a pitch class into [lo, lo+12). */
const fold = (pc: number, lo: number) => lo + (((pc - lo) % 12) + 12) % 12;

/** One playing arrangement with its own mixer strip. */
class Player {
  readonly out: GainNode;
  /** context time at which this player may be thrown away */
  dieAt = Infinity;
  sec: number;
  private bus = {} as Record<Bus, GainNode>;
  private fixed: AudioNode[] = [];
  private lfo: OscillatorNode;
  private q: Ev[] = [];
  private bar = 0;
  private next: number;
  private pass = 0;
  private tenor = 58;
  private parsed = new Map<string, { mel: Note[][]; reply: Note[][] | null; ch: Chord[][] }>();

  constructor(private kit: Kit, dest: AudioNode, wet: AudioNode, readonly id: TrackId, start: number, sec: number) {
    const { ctx } = kit;
    this.sec = sec;
    this.next = start;
    this.out = ctx.createGain();
    this.out.connect(dest);
    this.fixed.push(this.out);
    const strip = (b: Bus, gain: number, pan: number, send: number) => {
      const g = ctx.createGain(), s = ctx.createGain();
      g.gain.value = gain;
      s.gain.value = send;
      let tail: AudioNode = g;
      if (ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = pan;
        g.connect(p);
        this.fixed.push(p);
        tail = p;
      }
      tail.connect(this.out);
      tail.connect(s);
      s.connect(this.send);
      this.fixed.push(g, s);
      this.bus[b] = g;
      return g;
    };
    this.send = ctx.createGain();
    this.send.connect(wet);
    this.fixed.push(this.send);
    const eerie = id === 'menu';
    const lead = strip('lead', 1, 0.08, eerie ? 0.6 : 0.22);
    strip('stab', 1, -0.28, 0.2);
    strip('bass', 1, 0, 0.06);
    strip('drum', 1, 0.12, 0.12);
    strip('extra', 0, 0.2, 0.15);
    strip('counter', 0, -0.4, 0.25);
    strip('bell', 1, 0.38, eerie ? 0.7 : 0.35);
    // steam-organ wobble: a modulated delay on the lead strip, so no per-note LFO wiring
    const wob = ctx.createDelay(0.05), depth = ctx.createGain();
    wob.delayTime.value = 0.008;
    depth.gain.value = eerie ? 0.00042 : 0.00016;
    this.lfo = ctx.createOscillator();
    this.lfo.frequency.value = eerie ? 4.1 : 5.6;
    this.lfo.connect(depth).connect(wob.delayTime);
    this.lfo.start(start);
    wob.connect(lead);
    this.pipe = wob;
    this.fixed.push(wob, depth);
  }
  private send: GainNode;
  private pipe: AudioNode;

  dispose() {
    this.q.length = 0;
    try { this.lfo.stop(); } catch { /* not started */ }
    this.lfo.disconnect();
    for (const n of this.fixed) n.disconnect();
    this.fixed.length = 0;
  }

  pump(now: number, ahead: number, level: number) {
    if (this.next < now - 0.1 && !this.q.length) this.next = now + 0.05;
    // after a long stall drop what we missed rather than playing it all at once
    if (this.q.length && this.q[0].t < now - 0.1) {
      const late = now + 0.03 - this.q[0].t;
      for (const e of this.q) e.t += late;
      this.next += late;
    }
    while (this.next < now + ahead + 0.05) this.writeBar(level);
    while (this.q.length && this.q[0].t < now + ahead) {
      const e = this.q.shift()!;
      e.fn(Math.max(e.t, now));
    }
  }

  layers(level: number, now: number) {
    const s = this.section;
    const c = clamp((level - 0.3) / 0.4, 0, 1);
    this.bus.extra.gain.setTargetAtTime(s.quiet ? c * 0.5 : clamp((level - 0.12) / 0.5, 0, 1), now, 0.4);
    this.bus.counter.gain.setTargetAtTime(Math.max(s.counter ? 0.75 : 0, s.quiet ? c * 0.4 : c), now, 0.4);
  }

  private get section(): Section { const f = SONGS[this.id].form; return f[this.sec % f.length]; }

  private tune(name: string) {
    let p = this.parsed.get(name);
    if (!p) {
      const t = SONGS[this.id].tunes[name];
      p = { mel: parseMelody(t.mel), reply: t.reply ? parseMelody(t.reply) : null, ch: parseChords(t.chords) };
      this.parsed.set(name, p);
    }
    return p;
  }

  private writeBar(level: number) {
    const song = SONGS[this.id], s = this.section, { mel, reply, ch } = this.tune(s.tune);
    const key = song.keys[this.pass % song.keys.length];
    const unit = 60 / (song.bpm * (1 + level * 0.1)) / song.perBeat;
    const t0 = this.next, b = this.bar, bars = ch.length, last = b === bars - 1;
    const time = (u: number) => t0 + (u + (song.swing && u % 2 === 1 ? song.swing : 0)) * unit;
    const add = (u: number, fn: (t: number) => void) => { this.q.push({ t: time(u), fn }); };
    const human = () => 0.9 + Math.random() * 0.2;
    if (b === 0) this.layers(level, t0);

    // lead
    for (const n of mel[b] ?? []) {
      const m = n.m + key + (s.octave ?? 0);
      const strong = n.at % (song.perBeat * (song.style === 'vamp' ? 2 : 1)) === 0 ? 1 : 0.86;
      const len = n.len * unit * (n.len <= 2 ? 0.8 : 0.92);
      if (s.frill && n.len === 2 && song.bar === 8 && Math.random() < s.frill) {
        add(n.at, (t) => this.lead(s.lead, t, m, unit * 0.7, strong));
        add(n.at + 1, (t) => this.lead(s.lead, t, m, unit * 0.7, 0.75));
      } else add(n.at, (t) => this.lead(s.lead, t, m, len, strong * human()));
      if (s.double) {
        const d = s.double, dm = d === 'bone' ? m - 12 - (s.octave ?? 0) : d === 'glock' || d === 'piccolo' ? n.m + key + 12 : m;
        if (dm < 101) add(n.at, (t) => this.lead(d, t, dm, len, 0.55 * strong));
      }
    }
    for (const n of reply?.[b] ?? []) add(n.at, (t) => this.glock(t, n.m + key, 0.9));

    // rhythm section
    const beats = song.bar / song.perBeat;
    const chordAt = (u: number) => { const c = ch[b]; return c[Math.min(c.length - 1, Math.floor((u / song.bar) * c.length))]; };
    const root = (c: Chord) => fold(c.root + key, 31);
    const fifth = (c: Chord) => { const f = root(c) + (c.tones.find((x) => x === 7 || x === 6) ?? 7); return f > 43 ? f - 12 : f; };
    const voicing = (c: Chord) => c.tones.map((x) => fold(c.root + x + key, 55)).sort((x, y) => x - y);
    const U = unit;
    const bass = (u: number, m: number, len: number, v: number) => add(u, (t) => this.bassNote(t, m, len * U, v * human()));
    const stab = (u: number, v: number, len = 0.9) => add(u, (t) => this.stab(t, voicing(chordAt(u)), len * U, v * human()));
    const drum = (u: number, fn: (t: number, out: GainNode) => void, extra = false) => { if (!extra || level > 0.06) add(u, (t) => fn(t, extra ? this.bus.extra : this.bus.drum)); };
    const c0 = chordAt(0);

    if (song.style === 'oompah' || song.style === 'stomp') {
      const stomp = song.style === 'stomp';
      const c1 = chordAt(4);
      if (s.stop) {
        if (s.lead !== 'tuba') bass(0, root(c0), 1.6, 1);
        stab(0, 0.9);
        drum(0, (t, o) => this.kick(t, o, 0.8));
        if (last) for (let u = 4; u < 8; u++) drum(u, (t, o) => this.snare(t, o, 0.3 + u * 0.07));
      } else {
        if (stomp) {
          const f = fifth(c0), r = root(c0);
          [r, r, r + 12 > 45 ? f : r + 12, r].forEach((m, k) => bass(k * 2, m, 1.3, k % 2 ? 0.75 : 1));
        } else if (last) { bass(0, root(c0), 1.6, 1); bass(4, root(c1), 1.6, 0.9); }
        else { bass(0, root(c0), 1.8, 1); bass(4, c1 === c0 ? fifth(c0) : root(c1), 1.8, 0.9); }
        stab(2, 0.9); stab(6, 0.8);
        if (stomp && b % 2) stab(7, 0.55, 0.7);
        const soft = s.quiet ? 0.6 : 1;
        drum(0, (t, o) => this.kick(t, o, 0.9 * soft)); if (stomp) drum(4, (t, o) => this.kick(t, o, 0.8));
        drum(2, (t, o) => this.snare(t, o, 0.5 * soft)); drum(6, (t, o) => this.snare(t, o, 0.6 * soft));
        // extra percussion: galloping snare, cymbal, bass-drum doubles
        [1, 3, 5, 7].forEach((u) => drum(u, (t, o) => this.snare(t, o, u === 7 ? 0.38 : 0.24), true));
        [0, 2, 4, 6].forEach((u) => drum(u, (t, o) => this.hat(t, o, u % 4 ? 0.7 : 0.45), true));
        if (!stomp) drum(4, (t, o) => this.kick(t, o, 0.6), true);
        if (level > 0.55) [2, 6].forEach((u) => drum(u, (t, o) => this.block(t, o, u === 2 ? 1150 : 870), true));
        if (last) for (let u = 4; u < 8; u++) drum(u, (t, o) => this.snare(t, o, 0.25 + (u - 3) * 0.12));
      }
      if (b === 0 && !s.quiet && !s.stop) drum(0, (t, o) => this.crash(t, o, 0.9));
    } else if (song.style === 'waltz') {
      bass(0, b % 2 && !last ? fifth(c0) : root(c0), 3, 0.8);
      if (!s.stop) { stab(2, 0.62, 1.2); stab(4, 0.5, 1.2); }
      if (!s.quiet) { drum(2, (t, o) => this.brush(t, o, 0.6)); drum(4, (t, o) => this.brush(t, o, 0.5)); if (b % 4 === 0) drum(0, (t, o) => this.kick(t, o, 0.4)); }
      drum(0, (t, o) => this.kick(t, o, 0.5), true);
      [2, 3, 4].forEach((u) => drum(u, (t, o) => this.hat(t, o, 0.5), true));
      // a stray music-box note, off somewhere in the dark
      if (b % 4 === 3 && Math.random() < 0.6) { const v = voicing(c0); add(3, (t) => this.glock(t, v[v.length - 1] + 24, 0.3)); }
    } else {
      // walking pizzicato bass: root, colour, fifth, chromatic approach to next bar
      const nx = ch[(b + 1) % bars][0], r = root(c0), target = root(nx);
      const third = r + (c0.tones[1] === 3 ? 3 : 4);
      const walk = s.quiet || Math.random() < 0.25 ? [r, r, r + 7, target - 1] : [r, third, r + 7, target + (Math.random() < 0.5 ? 1 : -1)];
      walk.forEach((m, k) => add(k * 2, (t) => this.pizz(t, m, k ? 0.85 : 1, this.bus.bass)));
      const v = voicing(c0);
      [3, 7].forEach((u) => { if (u === 3 || b % 2 === 0) add(u, (t) => v.slice(-3).forEach((m, k) => this.pizz(t + k * 0.006, m + 12 > 74 ? m : m + 12, 0.36, this.bus.stab))); });
      [0, 4].forEach((u) => drum(u, (t, o) => this.brush(t, o, 0.35)));
      [2, 6].forEach((u) => drum(u, (t, o) => this.snap(t, o)));
      [0, 2, 3, 4, 6, 7].forEach((u) => drum(u, (t, o) => this.hat(t, o, u % 2 ? 0.35 : 0.55), true));
      [0, 5].forEach((u) => drum(u, (t, o) => this.kick(t, o, 0.5), true));
    }

    // countermelody: guide tones in the tenor with a passing step between them
    if (s.counter || level > 0.25) {
      const pick = (c: Chord) => {
        let best = this.tenor, bd = 99;
        for (const x of c.tones.slice(1)) for (const o of [48, 60]) {
          const m = fold(c.root + x + key, o), d = Math.abs(m - this.tenor) + (m < 53 || m > 69 ? 8 : 0) + (m === this.tenor ? 1.5 : 0) + Math.random();
          if (d < bd) { bd = d; best = m; }
        }
        return (this.tenor = best);
      };
      const half = beats === 3 ? 4 : song.bar / 2;
      const m1 = pick(c0), m2 = pick(chordAt(half));
      add(0, (t) => this.counter(t, m1, half * U * 0.95));
      if (m2 !== m1 || b % 2) add(half, (t) => this.counter(t, m2, (song.bar - half) * U * 0.85));
    }
    // sparkle at high intensity: glock arpeggio up top
    if (level > 0.6 && song.style !== 'vamp' && !s.quiet && s.double !== 'glock') {
      const v = voicing(c0);
      for (let u = 0; u < song.bar; u += 2) add(u, (t) => this.glock(t, v[(u / 2 + b) % v.length] + 24, 0.22, this.bus.counter));
    }

    this.q.sort((x, y) => x.t - y.t);
    this.next = t0 + song.bar * unit;
    if (++this.bar >= bars) {
      this.bar = 0;
      if (++this.sec >= song.form.length) { this.sec = 0; this.pass++; }
    }
  }

  // ---- instruments ----
  private v(t: number, gain: number, bus: AudioNode) { return new Voice(this.kit, [bus], t, gain); }

  private lead(kind: Lead, t: number, m: number, d: number, vel: number) {
    const { waves } = this.kit, f = hz(m);
    switch (kind) {
      case 'organ':
        this.v(t, 0.14 * vel, this.pipe)
          .tone({ f, d: d + 0.05, g: 0.6, w: waves.organ, attack: 0.014, hold: d, detune: -4 })
          .tone({ f, d: d + 0.05, g: 0.45, w: waves.organ, attack: 0.02, hold: d, detune: 6 })
          .hiss({ d: 0.04, g: 0.35, flt: { type: 'bandpass', f: Math.min(9000, f * 3), q: 2 } });
        break;
      case 'piccolo':
        this.v(t, 0.05 * vel, this.pipe).tone({ f, d: d * 0.8 + 0.04, g: 1, w: 'triangle', attack: 0.012, hold: d * 0.7 });
        break;
      case 'reed':
        this.v(t, 0.15 * vel, this.pipe).tone({ f: [[0, f * 0.985], [0.03, f]], d: d + 0.05, g: 0.9, w: waves.reed, attack: 0.022, hold: d, flt: { f: Math.min(5200, 1200 + f * 2.5) } });
        break;
      case 'bone':
        this.v(t, 0.2 * vel, this.bus.lead).tone({ f: [[0, f * 0.94], [0.05, f]], d: d + 0.05, g: 0.8, w: 'sawtooth', attack: 0.02, hold: d * 0.8, flt: { q: 1.2, f: [[0, 350], [0.06, 1900], [d, 800]] } });
        break;
      case 'tuba': this.bassNote(t, m - 12 < 33 ? m : m - 12, d, 1.1); break;
      case 'glock': this.glock(t, m < 79 ? m + 12 : m, vel); break;
      case 'vibes':
        this.v(t, 0.2 * vel, this.bus.lead).tone({ f, d: 1.1, g: 0.8, attack: 0.004 }).tone({ f: f * 4, d: 0.16, g: 0.2, attack: 0.002 }).tone({ f: f * 1.003, d: 0.9, g: 0.35 });
        break;
    }
  }
  private glock(t: number, m: number, vel: number, bus: AudioNode = this.bus.bell) {
    const f = hz(m);
    this.v(t, 0.12 * vel, bus).tone({ f, d: 0.75, g: 0.8, attack: 0.002 }).tone({ f: f * 2.76, d: 0.14, g: 0.25, attack: 0.001 });
  }
  private bassNote(t: number, m: number, d: number, vel: number) {
    const f = hz(m);
    this.v(t, 0.3 * vel, this.bus.bass).tone({ f: [[0, f * 0.96], [0.03, f]], d: d + 0.07, g: 0.8, w: this.kit.waves.tuba, attack: 0.016, hold: d * 0.55, flt: { f: [[0, 260], [0.04, 1000], [d, 380]], q: 0.8 } });
  }
  private stab(t: number, ms: number[], d: number, vel: number) {
    const v = this.v(t, 0.075 * vel, this.bus.stab);
    for (const m of ms) v.tone({ f: hz(m), d: d + 0.05, g: 0.6, w: this.kit.waves.squeeze, attack: 0.01, hold: d * 0.4 });
  }
  private counter(t: number, m: number, d: number) {
    const f = hz(m);
    this.v(t, 0.115, this.bus.counter).tone({ f: [[0, f * 0.98], [0.05, f]], d: d + 0.06, g: 0.8, w: this.kit.waves.squeeze, attack: 0.045, hold: d * 0.8, flt: { f: 1500 } });
  }
  private pizz(t: number, m: number, vel: number, bus: AudioNode) {
    const f = hz(m), d = m < 50 ? 0.38 : 0.2;
    this.v(t, 0.34 * vel, bus).tone({ f: [[0, f * 1.02], [0.03, f]], d, g: 0.8, w: 'triangle', attack: 0.003, flt: { f: [[0, f * 9], [d, f * 2]] } }).tone({ f: f * 2, d: d * 0.5, g: 0.22, w: 'triangle' });
  }
  private kick(t: number, o: AudioNode, vel: number) { this.v(t, 0.42 * vel, o).tone({ f: [[0, 125], [0.06, 52]], d: 0.2, g: 0.9 }).hiss({ d: 0.02, g: 0.2, flt: { f: 1500 } }); }
  private snare(t: number, o: AudioNode, vel: number) { this.v(t, 0.2 * vel * (0.9 + Math.random() * 0.2), o).hiss({ d: 0.1, g: 0.8, flt: { type: 'bandpass', f: 2900, q: 0.5 } }).tone({ f: [[0, 260], [0.03, 185]], d: 0.06, g: 0.4, w: 'triangle' }); }
  private hat(t: number, o: AudioNode, vel: number) { this.v(t, 0.07 * vel, o).hiss({ d: 0.05, g: 1, flt: { type: 'highpass', f: 7000 } }); }
  private brush(t: number, o: AudioNode, vel: number) { this.v(t, 0.09 * vel, o).hiss({ d: 0.2, g: 0.9, attack: 0.045, flt: { type: 'bandpass', f: 3600, q: 0.5 } }); }
  private snap(t: number, o: AudioNode) { this.v(t, 0.13, o).hiss({ d: 0.05, g: 1, flt: { type: 'bandpass', f: 2100, q: 2.5 } }).tone({ f: 1500, d: 0.02, g: 0.25 }); }
  private block(t: number, o: AudioNode, f: number) { this.v(t, 0.1, o).tone({ f: [[0, f * 1.2], [0.01, f]], d: 0.06, g: 0.9, attack: 0.001 }); }
  private crash(t: number, o: AudioNode, vel: number) { this.v(t, 0.07 * vel, o).hiss({ d: 1.2, g: 1, flt: { type: 'highpass', f: 4500 } }); }
}

export class Band {
  private cur: Player | null = null;
  private dying: Player[] = [];
  private place: Partial<Record<TrackId, number>> = {};
  private level = 0;
  private target = 0;
  private lastPump = -1;

  constructor(private kit: Kit, private dest: AudioNode, private wet: AudioNode) {}

  set(track: TrackId | 'none', now: number) {
    if (this.cur?.id === track || (!this.cur && track === 'none')) return;
    if (this.cur) {
      const old = this.cur, tau = track === 'none' ? 0.45 : 0.22;
      old.out.gain.cancelScheduledValues(now);
      old.out.gain.setTargetAtTime(0, now, tau);
      old.dieAt = now + tau * 7;
      // come back at the start of a phrase, not always the same opening
      if (old.id === 'show' || old.id === 'draft') this.place[old.id] = old.sec;
      this.dying.push(old);
      this.cur = null;
    }
    if (track === 'none') return;
    const p = new Player(this.kit, this.dest, this.wet, track, now + 0.12, this.place[track] ?? 0);
    p.out.gain.setValueAtTime(0, now);
    p.out.gain.setTargetAtTime(SONGS[track].gain, now + 0.05, 0.12);
    p.layers(this.level, now);
    this.cur = p;
  }

  intensity(v: number) { this.target = v; }

  pump(now: number, ahead: number) {
    if (now === this.lastPump) return; // suspended: the clock is frozen
    const dt = this.lastPump < 0 ? 0 : clamp(now - this.lastPump, 0, 1);
    this.lastPump = now;
    this.level += (this.target - this.level) * (1 - Math.exp(-dt / 1.2));
    this.cur?.layers(this.level, now);
    this.cur?.pump(now, ahead, this.level);
    this.dying = this.dying.filter((p) => {
      if (now >= p.dieAt) { p.dispose(); return false; }
      if (now < p.dieAt - 0.4) p.pump(now, ahead, this.level);
      return true;
    });
  }
}
