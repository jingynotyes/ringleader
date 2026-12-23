import {
  drawArena, drawBalloon, drawBanana, drawBlackTent, drawCannonball, drawCritter, drawDuck, drawInk, drawLamp, drawLate, drawNest, drawPlace, drawPlayer, drawRibbon, drawSplat, drawTicket, drawTomato, drawWeather, resetArt,
} from '../art';
import { audio } from '../audio/audio';
import { CRITTERS, HANDS, PAL, RIBBONS } from '../content';
import { buzz, insets } from '../platform';
import type { EngineApi, EngineEvent, HudState, Phase, PropId, RunConfig, RunSave, Settings, Sfx } from '../types';
import { Bot } from './bot';
import { NEST } from './errand';
import { Fx } from './fx';
import { Input } from './input';
import { clamp, dist, lerp, TAU } from './math';
import { FUSE, LIGHT_R, Sim, type Host, type Rider } from './sim';
import { broadcast, CUES, isProp, Mirror, readStep, snapshot, type Cue, type GuestMsg, type HostMsg, type Wire } from './wire';

const BALLOON = [PAL.tomato, PAL.mustard, PAL.mint, PAL.pink, PAL.sky];
const HOOK_TIME = 2.2;
/** what the crowd shouts at a combo of 5, 10, 15 and 20 */
const STREAK = ['On a roll!', 'Showstopper!', 'Unstoppable!', 'Greatest show on earth!'];
/** seconds between pictures of the show sent to guests */
const SNAP_EVERY = 0.04;

export class Engine implements EngineApi {
  phase: Phase = 'attract';
  private ctx: CanvasRenderingContext2D;
  private sim!: Sim;
  private fx = new Fx();
  private bot = new Bot();
  private input: Input;
  private sticky = new Map<string, EngineEvent>();
  private hudRef: HudState | null = null;
  private subs = new Set<(e: EngineEvent) => void>();
  private raf = 0;
  private last = 0;
  private time = 0;
  private W = 0; private H = 0; private dpr = 1;
  private zoom = 1; private camX = 0; private camY = 0; private sc = 1; private oy = 0;
  private shake = 0; private punch = 0;
  private stop = 0;       // hit-stop seconds
  private slow = 0;       // slow-mo seconds
  private flash = 0; private flashC: string = PAL.cream;
  private victory = false;
  private ended = false;
  private hookFrom = 1;
  private vis: number[] = [];
  private trailT = 0;
  private faults = 0;
  private quality = (navigator.hardwareConcurrency || 8) <= 4 ? 0.8 : 1;    // adaptive resolution, 0.4..1
  private slowN = 0; private okN = 0;
  /** set while playing with friends. A mirror means someone else is running the show. */
  private wire: Wire | null = null;
  private mirror: Mirror | null = null;
  private snapT = 0; private snapN = 0;
  private acks: number[] = [];
  private cues: Cue[][] = [];
  private bags: string[] = [];

  constructor(private canvas: HTMLCanvasElement, private settings: Settings) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.input = new Input(canvas, () => this.dash(), () => (this.phase === 'playing' ? this.pause() : undefined), () => { if (!this.wire || document.hidden) this.pause(); });
    this.applySettings(settings);
    this.fx.onPop = (n) => { if (this.phase !== 'attract') audio.play('catch', n); };
    this.fx.onBurst = () => { if (this.phase !== 'attract') audio.play('firework'); };
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.hush);
    canvas.addEventListener('contextlost', this.lost);
    canvas.addEventListener('contextrestored', this.restored);
    this.resize();
    this.attract();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  get hud(): HudState { return this.sim.hud; }
  on(fn: (e: EngineEvent) => void) {
    this.subs.add(fn);
    // a HUD that mounts a beat after the run starts still gets the title card and coaching
    if (this.phase === 'playing' && this.sim.actT < 1.5) for (const e of this.sticky.values()) fn(e);
    return () => { this.subs.delete(fn); };
  }
  private emit(e: EngineEvent) {
    if (e.type === 'actStart' || e.type === 'coach') this.sticky.set(e.type, e);
    for (const f of [...this.subs]) f(e); }
  private setPhase(p: Phase) {
    if (this.phase === p) return;
    this.phase = p;
    this.input.active = p === 'playing';
    if (p !== 'playing') this.input.reset();
    this.canvas.style.cursor = p === 'playing' ? 'none' : 'default';
    this.emit({ type: 'phase', phase: p });
    if (this.wire && !this.mirror && p !== 'attract') { this.flush(); this.wire.send({ t: 'phase', phase: p, boss: this.sim.bossType }); }
  }

  // ───────────── EngineApi ─────────────
  startRun(cfg: RunConfig, wire: Wire | null = null) {
    this.unwire();
    this.wire = wire;
    this.newSim(cfg);
    if (wire) {
      this.sim.riders.forEach((r) => { if (r.seat) { r.steps = []; wire.send({ t: 'start', cfg, stage: [this.sim.rx, this.sim.ry], seat: r.seat }, r.seat); } });
      this.acks = this.sim.riders.map(() => 0); this.cues = this.sim.riders.map(() => []); this.bags = [];
      this.snapT = 0; this.snapN = 0;
    }
    this.victory = false; this.ended = false;
    this.fx.clear();
    this.sim.startAct(1);
    audio.duck(false);
    audio.music('show');
    this.setPhase('playing');
  }
  /** Take a seat in a show that another computer is running. */
  joinRun(m: Extract<HostMsg, { t: 'start' }>, wire: Wire) {
    this.unwire();
    this.wire = wire;
    this.newSim(m.cfg, m.stage, m.seat);
    this.mirror = new Mirror(this.sim);
    this.victory = false; this.ended = false;
    this.fx.clear();
    audio.duck(false);
    audio.music('show');
    this.phase = 'over'; // so that a rematch announces itself
    this.setPhase('playing');
  }
  /** Something arrived from another computer. `from` is the seat it came from. */
  receive(from: number, m: HostMsg | GuestMsg) {
    if (!this.wire) return;
    if (this.mirror) this.hear(m as HostMsg); else this.obey(from, m as GuestMsg);
  }
  /** A friend has gone. The show goes on without them. */
  seatLeft(seat: number) {
    if (!this.wire || this.mirror) return;
    this.sim.leave(seat);
    if (this.phase === 'draft' && this.sim.state === 'act') this.curtainUp();
  }
  resumeRun(run: RunSave) {
    this.unwire();
    this.newSim(run.cfg);
    this.victory = false; this.ended = false;
    this.fx.clear();
    this.sim.restore(run);
    audio.duck(false);
    if (run.stage === 'act') {
      this.sim.startAct(run.act);
      audio.music(this.sim.bossType ? 'boss' : 'show');
      this.setPhase('playing');
    } else { this.setPhase('draft'); this.sim.rollDraft(); }
  }
  pause() {
    if (this.phase !== 'playing' || this.sim.state === 'dead') return;
    if (this.mirror) this.wire!.send({ t: 'pause' });
    audio.duck(true);
    this.setPhase('paused');
  }
  resume() {
    if (this.phase !== 'paused') return;
    if (this.mirror) this.wire!.send({ t: 'resume' });
    audio.duck(false);
    for (const { p } of this.sim.riders) p.invuln = Math.max(p.invuln, 0.8);
    this.setPhase('playing');
  }
  quit() { this.unwire(); audio.duck(false); this.fx.clear(); this.attract(); this.setPhase('attract'); }
  pickProp(id: PropId) {
    if (this.phase !== 'draft') return;
    if (this.mirror) { this.wire!.send({ t: 'pick', id }); return; }
    if (this.sim.take(id) && this.sim.state === 'act') this.curtainUp();
  }
  /** Everyone has picked, and the next act is on. */
  private curtainUp() {
    audio.music(this.sim.bossType ? 'boss' : 'show');
    this.fx.clear();
    this.setPhase('playing');
    if (!this.wire) this.emit({ type: 'checkpoint', run: this.sim.checkpoint('act') });
  }
  reroll() {
    if (this.phase !== 'draft' || this.sim.rerolls <= 0 || !this.sim.options.length) return;
    if (this.mirror) { this.wire!.send({ t: 'reroll' }); return; }
    this.sim.rerolls--;
    this.sim.rollDraft();
  }
  dash() {
    if (this.phase !== 'playing') return;
    if (!this.mirror) this.sim.dash();
    else if (this.mirror.dash()) { audio.play('dash'); this.fx.puffs(this.sim.p.x, this.sim.p.y, 8); }
  }
  encore(go: boolean) {
    if (!this.victory || this.mirror) return;
    this.victory = false;
    if (go) { if (!this.wire) this.emit({ type: 'checkpoint', run: this.sim.checkpoint('draft') }); this.sim.rollDrafts(); }
    else this.finish();
  }
  applySettings(s: Settings) {
    this.settings = s;
    this.input.bindings = s.bindings;
    this.fx.reduced = s.reducedFx;
    if (!s.shake) this.shake = this.punch = 0;
  }
  destroy() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.hush);
    this.canvas.removeEventListener('contextlost', this.lost);
    this.canvas.removeEventListener('contextrestored', this.restored);
    this.input.destroy();
    this.subs.clear();
  }

  // ───────────── plumbing ─────────────
  private finish() {
    if (this.ended) return;
    this.ended = true;
    this.setPhase('over');
    if (this.wire) for (const r of this.sim.crew) if (r.seat) this.wire.send({ t: 'end', summary: this.sim.as(r, () => ({ ...this.sim.summary(), char: r.who.char })) }, r.seat);
    this.emit({ type: 'runEnd', summary: this.sim.summary() });
  }
  private newSim(cfg: RunConfig, stage?: [number, number], seat = 0) {
    // the stage is shaped to the screen so every ring stays readable, phones included
    const portrait = this.H > this.W * 1.05, small = Math.min(this.W, this.H) < 520;
    // friends share one stage, so it takes the host's shape
    const [rx, ry] = stage ?? (portrait ? (small ? [345, 560] : [430, 640]) : small ? [620, 320] : [690, 392]);
    const own = this.host();
    this.sim = new Sim(cfg, rx, ry, this.wire && !seat ? broadcast(own, () => this.sim, (cue, to) => this.cues[to]?.push(cue)) : own);
    this.sim.seat = seat; this.sim.me = this.sim.riders[seat];
    // one stable HUD object across runs, so the UI can hold on to it
    this.hudRef = this.sim.hud = this.hudRef ? Object.assign(this.hudRef, this.sim.hud) : this.sim.hud;
    this.sticky.clear();
    this.vis = [];
    this.fit();
  }
  private attract() {
    this.newSim({ char: 'barnaby', ribbon: 'classic', billing: 0, pool: ['longRibbon'], seed: (Math.random() * 1e9) | 0, daily: null, mutators: [], startProps: ['longRibbon'], tutorial: false });
    this.sim.god = true;
    this.sim.startAct(2);
    this.sim.hud.quota = Infinity; this.sim.hud.timeLeft = Infinity;
  }
  private host(): Host {
    // the menu's demo show must be silent and must not leak events into the UI
    const live = () => this.phase !== 'attract';
    const shake = (v: number) => { if (this.settings.shake) this.shake = Math.min(1, Math.max(this.shake, v)); };
    // the quick zoom on a ring or a dash jolts the picture too, so it answers to the same setting
    const punch = (v: number) => { if (this.settings.shake) this.punch = Math.max(this.punch, v); };
    const colors = () => RIBBONS[this.sim.me.who.ribbon].colors;
    const mine = () => this.sim.me.seat === this.sim.seat;
    // holding the picture still for one player would leave the others behind
    const solo = () => live() && !this.wire;
    return {
      touch: () => matchMedia('(pointer: coarse)').matches,
      emit: (e) => { if (!this.sim.god) this.emit(e); },
      sfx: (id: Sfx, i?: number) => { if (!this.sim.god) audio.play(id, i); },
      ring: (poly, cx, cy, r, _c, tag) => {
        this.fx.ring(poly, cx, cy, r, colors(), tag);
        if (!r.total) return;
        const big = clamp(r.mult / 14, 0, 1);
        shake(0.12 + big * 0.5 + (r.hitBoss ? 0.25 : 0));
        punch(0.012 + big * 0.045);
        if (live() && mine() && this.settings.shake && (r.perfect || r.mult >= 7)) buzz('light');
        if (solo()) { this.stop = Math.max(this.stop, 0.03 + big * 0.07); if (r.mult >= 7 || r.count >= 6) this.slow = Math.max(this.slow, 0.18 + big * 0.35); }
        // the bigger the hand itself, the bigger the thank you
        const worth = HANDS[r.hand].mult, { rx, ry } = this.sim;
        if (worth >= 7) this.fx.roses(6 + worth, rx, ry, cx, cy);
        if (worth >= 14) this.fx.salute(worth >= 20 ? 8 : 4, rx, ry);
        if (r.mult >= 14 && !this.settings.reducedFx) { this.flash = 0.45; this.flashC = PAL.cream; }
      },
      caught: (b, cx, cy) => this.fx.caught(b, cx, cy),
      hurt: (x, y) => {
        this.fx.lostHat(x, y - 95, this.sim.p.look?.hat);
        this.fx.stars(x, y - 40, 10, PAL.tomato); this.fx.puffs(x, y, 10);
        if (!mine()) return;
        shake(0.7); if (solo()) this.stop = 0.13; this.flash = this.settings.reducedFx ? 0.12 : 0.4; this.flashC = PAL.tomato;
        if (this.settings.shake) buzz('hard');
      },
      cut: (pts) => this.fx.cut(pts, colors()),
      boom: (x, y, r, good) => {
        this.fx.shock(x, y, r, good ? PAL.mustard : PAL.tomato, 0.4, 30); this.fx.shock(x, y, r * 0.7, PAL.cream, 0.3, 20);
        this.fx.puffs(x, y, 14, good ? PAL.butter : PAL.tomato, r * 3); this.fx.stars(x, y, 7); shake(0.45);
      },
      splat: (x, y, type) => {
        if (type === 'cannon') { this.fx.shock(x, y, 85, PAL.cream, 0.35, 18); this.fx.puffs(x, y, 12, PAL.cream, 240); shake(0.28); }
        else if (type === 'rocket') { this.fx.burst(x, y, undefined, 0.9); this.fx.stars(x, y, 5, PAL.butter, 260); shake(0.16); }
        else if (type === 'tomato' && this.sim.cfg.place) this.fx.puffs(x, y, 12, this.sim.cfg.place === 'harbour' ? PAL.sky : PAL.cream, 260);
        else { this.fx.splat(x, y, type); this.fx.puffs(x, y, 6, type === 'ink' ? PAL.ink : PAL.tomato, 200); }
      },
      pop: (x, y, n) => {
        this.fx.puffs(x, y, 5, PAL.pink, 200);
        for (let i = 0; i < Math.min(18, n); i++) this.fx.add('ticket', x, y, 420, 1, 1, '', 700, -Math.PI / 2 + (Math.random() - 0.5) * 2);
        this.fx.label(x, y - 20, `+${n} ticket${n > 1 ? 's' : ''}`, 26, PAL.butter);
      },
      text: (x, y, s, big) => this.fx.label(x, y, s, big ? 38 : 24, big ? PAL.mustard : PAL.cream, big ? 1.3 : 0.7),
      dashed: (x, y) => { this.fx.puffs(x, y, 8); if (mine()) punch(0.008); },
      puff: (x, y) => this.fx.puffs(x, y, 12),
      bossDown: (bs) => {
        for (const b of bs) { this.fx.caught([b], b.x, b.y - 10); this.fx.confetti(b.x, b.y, 110, 900); this.fx.stars(b.x, b.y, 24, PAL.mustard, 700); this.fx.shock(b.x, b.y, 420, PAL.mustard, 0.8, 50); }
        this.fx.salute(12, this.sim.rx, this.sim.ry, 1.2); this.fx.roses(26, this.sim.rx, this.sim.ry, 0, 0);
        shake(1); if (solo()) { this.slow = 1.1; this.stop = 0.2; } this.flash = this.settings.reducedFx ? 0.15 : 0.7; this.flashC = PAL.cream;
      },
      clear: (bs) => {
        for (const b of bs) { this.fx.puffs(b.x, b.y, 4); this.fx.confetti(b.x, b.y, 5, 260); }
        this.fx.confetti(this.sim.p.x, this.sim.p.y, 50, 700); this.fx.shock(this.sim.p.x, this.sim.p.y, 700, PAL.butter, 0.7, 24);
        if (solo()) this.slow = Math.max(this.slow, 0.45);
      },
      streak: (x, y, n) => {
        const i = n / 5 - 1;
        this.fx.label(x, y - 150, STREAK[i], 44 + i * 8, i ? PAL.tomato : PAL.mustard, 1.5);
        this.fx.shock(x, y, 260 + i * 90, PAL.mustard, 0.55, 30); this.fx.confetti(x, y, 24 + i * 14, 620);
        if (mine()) { if (live()) audio.play('fanfare', i); shake(0.25 + i * 0.1); punch(0.03); }
        if (i) this.fx.salute(i * 3, this.sim.rx, this.sim.ry);
      },
    };
  }

  // ───────────── friends ─────────────
  private unwire() { this.wire = null; this.mirror = null; }
  /** Guest: do what the host says has happened. */
  private hear(m: HostMsg) {
    const s = this.sim;
    if (m.t === 'snap') this.mirror!.apply(m.s);
    else if (m.t === 'cues') {
      const own = this.host() as unknown as Record<string, (...a: unknown[]) => void>;
      for (const [name, args, seat] of m.list) {
        // our own dash has already been seen and heard
        if (!CUES.has(name) || !s.riders[seat] || (seat === s.seat && (name === 'dashed' || (name === 'sfx' && args[0] === 'dash')))) continue;
        s.as(s.riders[seat], () => own[name](...args));
      }
    } else if (m.t === 'props') {
      const r = s.riders[m.seat];
      if (!r) return;
      r.hud.props = m.props; r.lv = {};
      for (const id of m.props) r.lv[id] = (r.lv[id] ?? 0) + 1;
    } else if (m.t === 'phase') {
      if (m.phase === 'playing' && this.phase === 'draft') { audio.music(m.boss ? 'boss' : 'show'); this.fx.clear(); }
      if (m.phase === 'paused' || m.phase === 'playing') audio.duck(m.phase === 'paused');
      if (m.phase === 'dying') { audio.music('none'); this.hookFrom = s.p.x > 0 ? 1 : -1; this.hooked = false; }
      this.setPhase(m.phase);
    } else if (m.t === 'victory') { audio.play('victory'); this.emit({ type: 'victory' }); }
    else if (m.t === 'end') { this.setPhase('over'); this.emit({ type: 'runEnd', summary: m.summary }); }
  }
  /** Host: do what a guest asks, if it makes sense. */
  private obey(from: number, m: GuestMsg) {
    const s = this.sim, r = s.riders[from];
    if (!r || !from || r.gone) return;
    if (m.t === 'step') {
      const st = readStep(m);
      if (!st || !(m.n > this.acks[from])) return;
      this.acks[from] = m.n;
      if (this.phase === 'playing') s.report(from, st);
    } else if (m.t === 'pick') {
      if (this.phase === 'draft' && isProp(m.id) && s.as(r, () => s.take(m.id)) && s.state === 'act') this.curtainUp();
    } else if (m.t === 'reroll') {
      if (this.phase === 'draft' && r.rerolls > 0 && r.options.length) { r.rerolls--; s.as(r, () => s.rollDraft()); }
    } else if (m.t === 'pause') this.pause();
    else if (m.t === 'resume') this.resume();
  }
  /** Host: send everything that has happened since the last frame. */
  private flush() {
    const w = this.wire!, s = this.sim;
    for (const r of s.riders) {
      const bag = r.hud.props.join();
      if (this.bags[r.seat] !== bag) { this.bags[r.seat] = bag; w.send({ t: 'props', seat: r.seat, props: r.hud.props }); }
      if (r.seat && this.cues[r.seat].length) w.send({ t: 'cues', list: this.cues[r.seat].splice(0) }, r.seat);
    }
  }
  private report(real: number) {
    this.flush();
    this.snapT -= real;
    if (this.snapT > 0 || (this.phase !== 'playing' && this.phase !== 'dying')) return;
    this.snapT = SNAP_EVERY;
    this.wire!.send({ t: 'snap', s: snapshot(this.sim, ++this.snapN, this.acks) }, undefined, true);
  }

  /** The graphics driver gave up (sleep, low memory, too many tabs). Pause, then repaint every cached picture. */
  private lost = (e: Event) => { e.preventDefault(); this.pause(); };
  private restored = () => { resetArt(); this.setSize(); };

  private hush = () => audio.duck(document.hidden || this.phase === 'paused');

  private resize = () => {
    // a hidden or collapsed window reports zero, which nothing can be drawn into
    this.W = Math.max(1, window.innerWidth); this.H = Math.max(1, window.innerHeight);
    this.setSize();
    if (this.phase === 'attract' && this.sim) this.attract();
    if (this.sim) this.fit();
  };
  private setSize() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    // very large canvases get a lower ratio to hold 60fps
    if (this.W * this.H * this.dpr * this.dpr > 3.8e6) this.dpr = Math.max(1, Math.sqrt(3.8e6 / (this.W * this.H)));
    this.dpr *= this.quality;
    this.canvas.width = Math.round(this.W * this.dpr); this.canvas.height = Math.round(this.H * this.dpr);
    this.canvas.style.width = `${this.W}px`; this.canvas.style.height = `${this.H}px`;
  }
  private fit() {
    const portrait = this.H > this.W;
    const short = this.H < 480;
    // the HUD already keeps these margins, so only a deeper notch or home bar takes more room
    const safe = insets(), more = (inset: number, had: number) => Math.max(0, inset - had);
    const top = (portrait ? 112 : short ? 40 : 66) + more(safe.top, 14), bot = (portrait ? 84 : short ? 14 : 50) + more(safe.bottom, 14);
    const wide = this.W - 2 * more(Math.max(safe.left, safe.right), 18);
    const { rx, ry } = this.sim;
    this.sc = Math.max(0.05, Math.min(wide / (rx * 2 + (portrait ? 36 : 130)), (this.H - top - bot) / (ry * 2 + 70)));
    this.oy = (top - bot) / 2;
  }

  // ───────────── loop ─────────────
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const real = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.adapt(real);
    try {
      this.tick(real);
      this.render();
      this.faults = 0;
    } catch (e) {
      // one bad frame must never end the show: reset the canvas and ride on
      if (!this.faults) console.error(e);
      this.canvas.width = this.canvas.width;
      if (++this.faults === 45 && this.phase !== 'attract') this.quit(); // stuck: back to the menu, where Continue is waiting
    }
  };

  /** Slow machine? Trade resolution for frame rate, one notch at a time. */
  private adapt(real: number) {
    if (document.hidden) return;
    if (real > 0.0225) { this.slowN++; this.okN = 0; } else if (++this.okN > 20) this.slowN = 0;
    if (this.slowN > 45 && this.quality > 0.4) {
      this.quality = Math.max(0.4, this.quality - 0.15); this.slowN = 0;
      this.setSize();
    }
  }

  private tick(real: number) {
    this.shake = Math.max(0, this.shake - real * 2.4);
    this.punch *= Math.exp(-real * 7);
    this.flash = Math.max(0, this.flash - real * 2.6);
    if (this.wire && !this.mirror) this.report(real);
    if (this.phase === 'paused') return;
    const s = this.sim;
    this.time += real;
    let dt = real;
    if (this.stop > 0) { this.stop -= real; dt *= 0.04; }
    else if (this.slow > 0) { this.slow -= real; dt *= 0.32; }

    const simming = this.phase === 'playing' || this.phase === 'attract' || this.phase === 'dying';
    if (simming) {
      if (this.phase === 'attract') { this.bot.step(s, dt); s.hud.actScore = 0; s.hud.event = s.hud.event === 'lightsOut' ? null : s.hud.event; }
      else if (this.phase === 'playing') { const q = this.toScreen(s.p.x, s.p.y); s.want = this.input.heading(q.x, q.y); }
      const n = Math.max(1, Math.ceil(dt / (1 / 120)));
      if (this.mirror) this.wire!.send(this.mirror.tick(dt), 0, true);
      else for (let i = 0; i < n; i++) s.update(dt / n);
      this.trailT -= dt;
      if (s.p.dashT > 0 && this.trailT <= 0) { this.trailT = 0.016; this.fx.add('streak', s.p.x + (Math.random() - 0.5) * 30, s.p.y - Math.random() * 60, 60, 0.3, 14, PAL.cream, 0, s.p.angle + Math.PI); }
      this.sparkle(dt);
      if (s.slip > 0 && Math.random() < 0.3) this.fx.puffs(s.p.x, s.p.y, 1);
    }
    this.fx.update(this.stop > 0 ? real * 0.3 : dt);

    if (this.phase === 'playing') {
      const h = s.hud, place = s.cfg.place;
      audio.setIntensity(clamp(h.combo / 9 + (h.overtime ? 0.5 : 0) + (h.timeLeft < 10 ? 0.25 : 0) + (h.act - 1) * 0.04, 0, 1));
      if (this.mirror) return; // the host says when an act is over
      if (s.state === 'dead') {
        this.setPhase('dying'); audio.music('none'); this.slow = 0.5;
        this.hookFrom = s.p.x > 0 ? 1 : -1; this.hooked = false;
      } else if (s.state === 'clearing' && s.stateT > 1.25) {
        s.state = 'wait';
        if (s.hud.act === s.finale) {
          s.won = true; s.sum.won = true; s.hud.tickets += place ? 25 : 50; this.victory = true;
          for (let i = 0; i < 6; i++) this.fx.confetti((i / 5 - 0.5) * s.rx * 1.6, -s.ry * 0.5, 50, 700);
          audio.play('victory');
          this.setPhase('draft'); this.emit({ type: 'victory' }); this.wire?.send({ t: 'victory' });
        } else { this.setPhase('draft'); if (!this.wire) this.emit({ type: 'checkpoint', run: s.checkpoint('draft') }); s.rollDrafts(); }
      }
    } else if (this.phase === 'dying') {
      if (!this.hooked && s.stateT > 0.95) { this.hooked = true; audio.play('hook'); }
      if (s.stateT > HOOK_TIME && !this.mirror) this.finish();
    }
  }
  private hooked = false;
  private glow = 0;
  private light = { x: 0, y: 0 };

  /** A long combo sets the ribbon alight, and dancers bring their own music. */
  private sparkle(dt: number) {
    if (this.settings.reducedFx) return;
    const s = this.sim;
    for (const r of s.riders) {
      const heat = clamp((r.hud.combo - 4) / 8, 0, 1), pts = r.ribbon.pts;
      if (!heat || r.gone || r.p.dead) continue;
      // `heat` flames for every bit of time, wherever along the ribbon they land
      for (let n = dt * (30 + heat * 80); n > Math.random(); n--) {
        const q = pts.length > 2 && Math.random() < 0.75 ? pts[Math.floor(Math.random() * pts.length)] : r.p;
        this.fx.add('flame', q.x + (Math.random() - 0.5) * 10, q.y, 60, 0.55, 11 + heat * 8, [PAL.mustard, PAL.tomato, PAL.butter][Math.floor(Math.random() * 3)], -170, -Math.PI / 2);
      }
    }
    if (s.hud.event === 'dance' && s.beasts.length && Math.random() < dt * 7) {
      const b = s.beasts[Math.floor(Math.random() * s.beasts.length)];
      this.fx.add('note', b.x, b.y - b.r * 1.8, 60, 1.1, 1, [PAL.mint, PAL.pink, PAL.butter, PAL.sky][b.id % 4], -40, -Math.PI / 2 + (Math.random() - 0.5));
    }
  }
  /** The follow spot: a beam from the rig, and a dimmer house around it. */
  private limelight(ctx: CanvasRenderingContext2D, vw: number, vh: number, t: number) {
    const s = this.sim, l = s.limelight, k = this.glow;
    if (l) this.light = l;
    if (k < 0.02) return;
    const { x, y } = this.light, r = LIGHT_R * (0.7 + k * 0.3);
    ctx.globalAlpha = k * 0.42; ctx.fillStyle = PAL.ink;
    ctx.beginPath(); ctx.rect(-vw, -vh, vw * 2, vh * 2); ctx.ellipse(x, y, r, r, 0, 0, TAU, true); ctx.fill();
    ctx.globalAlpha = k * 0.13; ctx.fillStyle = PAL.butter;
    ctx.beginPath(); ctx.moveTo(x * 0.3 - 16, -vh); ctx.lineTo(x * 0.3 + 16, -vh); ctx.lineTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = k * 0.2; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.globalAlpha = k; ctx.strokeStyle = PAL.mustard; ctx.lineWidth = 6; ctx.setLineDash([18, 14]); ctx.lineDashOffset = -t * 50;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  }

  private toScreen(x: number, y: number) {
    const k = this.sc * this.zoom;
    return { x: this.W / 2 + (x - this.camX) * k, y: this.H / 2 + this.oy + (y - this.camY) * k };
  }

  // ───────────── drawing ─────────────
  private render() {
    const { ctx, sim: s, fx } = this, p = s.p, t = this.time;
    // the camera breathes toward the action without ever hiding the stage
    const tz = 1 + this.punch + (p.dead && this.phase === 'dying' ? 0.22 : 0);
    this.zoom = lerp(this.zoom, tz, p.dead ? 0.06 : 0.3);
    const f = p.dead && this.phase === 'dying' ? 0.35 : 0.05;
    this.camX = lerp(this.camX, p.x * f, 0.07); this.camY = lerp(this.camY, p.y * f, 0.07);
    const q = this.shake * this.shake * 26, sx = Math.sin(t * 71) * q, sy = Math.cos(t * 83) * q;
    const k = this.sc * this.zoom * this.dpr;
    ctx.setTransform(k, 0, 0, k, (this.W / 2 + sx) * this.dpr - this.camX * k, (this.H / 2 + this.oy + sy) * this.dpr - this.camY * k);
    const vw = this.W / this.sc, vh = this.H / this.sc;

    const view = { rx: s.rx, ry: s.ry, time: t, excite: s.excite, spin: s.spin, viewW: vw + 220, viewH: vh + 260 }, place = s.cfg.place;
    if (place) drawPlace(ctx, place, view); else drawArena(ctx, view);
    if (place === 'lake') drawNest(ctx, NEST.x, NEST.y, t, !!s.errand?.ducks.some((d) => d.by === s.seat));

    for (const e of fx.splats) {
      const a = clamp((6 - e.t) / 1.5, 0, 1) * 0.9, z = Math.min(1, 0.5 + e.t * 6);
      if (e.type === 'tomato') drawSplat(ctx, e.x, e.y, e.seed, z, a);
      else { ctx.globalAlpha = a; ctx.fillStyle = PAL.ink; ctx.beginPath(); ctx.ellipse(e.x, e.y, 40 * z, 28 * z, 0, 0, TAU); for (let i = 0; i < 6; i++) { const g = e.seed + i * 1.05, d = 42 + ((e.seed * (i + 3)) % 14); ctx.moveTo(e.x + Math.cos(g) * d + 7, e.y + Math.sin(g) * d * 0.7); ctx.arc(e.x + Math.cos(g) * d, e.y + Math.sin(g) * d * 0.7, 7, 0, TAU); } ctx.fill(); ctx.globalAlpha = 1; }
    }
    for (const o of s.holes) { const g = Math.min(1, o.t * 5, (o.dur - o.t) * 3); drawBlackTent(ctx, o.x, o.y, 70 * g, t); }
    for (const b of s.bananas) if (b.t > 0) drawBanana(ctx, b.x, b.y - Math.max(0, 0.4 - b.t) * 500, b.rot, 1);
    this.glow = lerp(this.glow, s.limelight ? 1 : 0, 0.09);
    this.limelight(ctx, vw, vh, t);
    this.telegraphs(ctx, t);
    fx.under(ctx, t);

    if (this.mirror && this.phase === 'playing') this.mirror.tail();
    for (const { p, ribbon, ghost, who, gone } of s.riders) {
      if (gone) continue;
      if (ghost.pts.length > 1) drawRibbon(ctx, [...ghost.pts, { x: -p.x, y: -p.y }], [PAL.plum, PAL.mint], { width: 14, time: t, hot: ghost.hot, alpha: 0.9, phase: ghost.cut });
      if (ribbon.pts.length > 1 && !(p.dead && this.hooked)) drawRibbon(ctx, [...ribbon.pts, { x: p.x, y: p.y }], RIBBONS[who.ribbon].colors, { width: p.char === 'marcel' ? 19 : 15, time: t, hot: ribbon.hot, phase: ribbon.cut });
    }

    if (s.waves.length) { ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, s.rx, s.ry, 0, 0, TAU); ctx.clip(); }
    for (const w of s.waves) if (w.r > 0) {
      const a = clamp((w.max - w.r) / 120, 0, 1);
      ctx.globalAlpha = a; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 26; ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, TAU); ctx.stroke();
      ctx.strokeStyle = PAL.mustard; ctx.lineWidth = 15; ctx.stroke(); ctx.strokeStyle = PAL.cream; ctx.lineWidth = 4; ctx.stroke(); ctx.globalAlpha = 1;
    }

    if (s.waves.length) ctx.restore();

    // cast, back to front
    const vis = this.vis; const list = s.beasts;
    vis.length = 0; for (let i = 0; i < list.length; i++) vis.push(i);
    vis.sort((a, b) => list[a].y - list[b].y);
    const queue = s.riders.filter((r) => !r.gone).sort((a, b) => a.p.y - b.p.y);
    // whatever the job in this world is made of
    const props = [...(s.errand?.ducks ?? []).map((d) => ({ y: d.y, draw: () => drawDuck(ctx, d, t) })), ...(s.errand?.lamps ?? []).map((l) => ({ y: l.y, draw: () => drawLamp(ctx, l, t) }))].sort((a, b) => a.y - b.y);
    let next = 0, laid = 0;
    const lay = (y: number) => { while (laid < props.length && props[laid].y < y) props[laid++].draw(); };
    const rider = ({ p, lv, seat }: Rider) => { lay(p.y); if (p.dead) { if (seat !== s.seat || this.phase === 'playing') this.fallen(ctx, p, t); } else { drawPlayer(ctx, p, t); if (lv.understudy) { ctx.globalAlpha = 0.6; drawPlayer(ctx, { ...p, x: -p.x, y: -p.y, vx: -p.vx, vy: -p.vy, angle: p.angle + Math.PI, invuln: 0, hats: 1, lean: -p.lean }, t); ctx.globalAlpha = 1; } } };
    for (const i of vis) {
      const b = list[i];
      while (next < queue.length && b.y > queue[next].p.y) rider(queue[next++]);
      lay(b.y);
      drawCritter(ctx, b, t);
      if (b.rattled) drawTicket(ctx, b.x + b.r * 0.8, b.y - b.r * 1.9 + Math.sin(t * 5 + b.seed * 6) * 3, 0.2, 0.8);
      if (b.marked) { ctx.strokeStyle = PAL.pink; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, b.y - b.r, b.r * 1.3, t * 5, t * 5 + 4.4); ctx.stroke(); }
    }
    while (next < queue.length) rider(queue[next++]);
    lay(Infinity);
    fx.flying(ctx, t);

    for (const b of s.balloons) if (b.t >= 0) drawBalloon(ctx, b.x, b.y, t + b.c, BALLOON[b.c % 5]);
    for (const d of s.darts) { ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a); ctx.fillStyle = PAL.pink; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-10, -8); ctx.lineTo(-5, 0); ctx.lineTo(-10, 8); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore(); if (Math.random() < 0.4) fx.add('conf', d.x, d.y, 40, 0.4, 7, BALLOON[(d.t * 20 | 0) % 5]); }
    for (const o of s.shots) {
      const u = o.t / o.dur, x = lerp(o.fx, o.x, u), y = lerp(o.fy, o.y, u), hgt = Math.sin(u * Math.PI) * 190 + (1 - u) * 60;
      if (o.type === 'cannon') drawCannonball(ctx, x, y, hgt, 1.1);
      else if (o.type === 'rocket') {
        ctx.save(); ctx.translate(x, y - hgt); ctx.rotate(Math.atan2(o.y - o.fy - Math.cos(u * Math.PI) * 600, o.x - o.fx)); ctx.lineJoin = 'round';
        ctx.fillStyle = PAL.mint; ctx.strokeStyle = PAL.ink; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(8, -8); ctx.lineTo(-13, -8); ctx.lineTo(-13, 8); ctx.lineTo(8, 8); ctx.closePath(); ctx.stroke(); ctx.fill();
        ctx.fillStyle = PAL.tomato; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(8, -8); ctx.lineTo(8, 8); ctx.closePath(); ctx.fill(); ctx.restore();
        if (!this.fx.reduced && this.phase !== 'paused') this.fx.add('flame', x, y - hgt, 50, 0.3, 8, PAL.mustard);
      }
      else if (o.type === 'tomato' && place) drawLate(ctx, place, x, y - hgt, t * 9 + o.x, 1.15);
      else if (o.type === 'tomato') drawTomato(ctx, x, y - hgt, t * 9 + o.x, 1.15);
      else drawInk(ctx, x, y - hgt, Math.atan2(o.y - o.fy, o.x - o.fx), 1.1);
    }
    fx.over(ctx);
    if (place) drawWeather(ctx, place, view);

    if (s.dark > 0.02 && s.riding.length) this.darkness(ctx, vw, vh, t);
    if (p.dead && s.state === 'dead') this.hook(ctx, vw, t);
    if (queue.length > 1) this.tags(ctx);
    fx.text(ctx, clamp(0.72 / this.sc, 1, 1.7));

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.flash > 0.01) { ctx.globalAlpha = Math.min(0.6, this.flash); ctx.fillStyle = this.flashC; ctx.fillRect(0, 0, this.W, this.H); ctx.globalAlpha = 1; }
    if (this.phase === 'playing') this.cursor(ctx);
  }

  /** Down, not out: a rider waiting for a friend to ring them. */
  private fallen(ctx: CanvasRenderingContext2D, p: Rider['p'], t: number) {
    drawPlayer(ctx, { ...p, lean: Math.sin(t * 3) * 0.9, invuln: 0 }, t);
    if (this.phase !== 'playing') return;
    ctx.strokeStyle = PAL.mint; ctx.lineWidth = 5; ctx.setLineDash([14, 11]); ctx.lineDashOffset = -t * 45;
    ctx.beginPath(); ctx.arc(p.x, p.y - 34, 74 + Math.sin(t * 5) * 5, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  }
  /** Says who is who. */
  private tags(ctx: CanvasRenderingContext2D) {
    const s = this.sim, z = clamp(0.72 / this.sc, 1, 1.7);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${19 * z}px "Barlow Condensed", sans-serif`;
    for (const { p, seat, who, gone } of s.riders) {
      if (gone || (p.dead && this.phase !== 'playing')) continue;
      const word = seat === s.seat ? 'You' : `P${seat + 1}`, w = ctx.measureText(word).width + 14 * z, y = p.y + 24 * z, h = 23 * z;
      ctx.fillStyle = PAL.ink; ctx.fillRect(p.x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6);
      ctx.fillStyle = RIBBONS[who.ribbon].colors[0]; ctx.fillRect(p.x - w / 2, y - h / 2, w, h);
      ctx.fillStyle = who.ribbon === 'licorice' ? PAL.cream : PAL.ink; ctx.fillText(word, p.x, y + z);
    }
  }

  private telegraphs(ctx: CanvasRenderingContext2D, t: number) {
    const s = this.sim;
    for (const o of s.shots) {
      const u = o.t / o.dur, c = o.type === 'ink' ? PAL.ink : o.type === 'rocket' ? PAL.mint : PAL.tomato;
      ctx.globalAlpha = 0.28 + u * 0.3; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(o.x, o.y, o.r * u, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = PAL.cream; ctx.lineWidth = 4; ctx.setLineDash([13, 9]); ctx.lineDashOffset = -t * 40;
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    for (const b of s.beasts) {
      if (b.kind === 'bear' && b.state === 'tell') {
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.face); ctx.globalAlpha = 0.22 + 0.2 * Math.sin(t * 30); ctx.fillStyle = PAL.tomato;
        ctx.beginPath(); ctx.moveTo(20, -15); ctx.lineTo(250, -15); ctx.lineTo(250, -30); ctx.lineTo(290, 0); ctx.lineTo(250, 30); ctx.lineTo(250, 15); ctx.lineTo(20, 15); ctx.fill(); ctx.restore();
      } else if (b.kind === 'bomb' && b.t > FUSE - 2.5) {
        ctx.globalAlpha = 0.16 + 0.12 * Math.sin(t * 22); ctx.fillStyle = PAL.tomato; ctx.beginPath(); ctx.arc(b.x, b.y, 135, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.9; ctx.strokeStyle = PAL.tomato; ctx.lineWidth = 3; ctx.stroke();
      }
    }
    if (s.boss.length === 2 && s.boss[0].state !== 'enter') {
      const [a, b] = s.boss, near = dist(a.x, a.y, b.x, b.y) < 190;
      ctx.strokeStyle = near ? PAL.mustard : PAL.cream; ctx.lineWidth = near ? 7 : 3; ctx.globalAlpha = near ? 0.9 : 0.35; ctx.setLineDash([16, 12]); ctx.lineDashOffset = -t * 60;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
  }

  /** Hard-edged spotlights: posters don't do gradients. */
  private darkness(ctx: CanvasRenderingContext2D, vw: number, vh: number, t: number) {
    const s = this.sim, hole = (x: number, y: number, r: number) => { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU, true); };
    const spots: [number, number, number][] = s.riders.filter((r) => !r.gone).map(({ p }) => [p.x, p.y - 20, 205]);
    for (let i = 0; i < 2; i++) spots.push([Math.sin(t * 0.55 + i * 3.1) * s.rx * 0.68, Math.cos(t * 0.42 + i * 2.2) * s.ry * 0.62, 125]);
    const garden = s.cfg.place === 'garden';
    if (garden) for (const l of s.errand!.lamps) if (l.lit) spots.push([l.x, l.y - 20, 165 * Math.min(1, 0.4 + l.t * 3) * (1 - l.out * 0.3)]);
    for (const [grow, a] of garden ? [[1.18, 0.4], [1, 0.62]] as const : [[1.18, 0.5], [1, 0.86]] as const) {
      ctx.globalAlpha = a * s.dark; ctx.fillStyle = PAL.ink;
      // overlapping holes are drawn as separate evenodd-safe passes via clip
      ctx.save();
      for (const [x, y, r] of spots) { ctx.beginPath(); ctx.rect(-vw, -vh, vw * 2, vh * 2); hole(x, y, r * grow); ctx.clip(); }
      ctx.fillRect(-vw, -vh, vw * 2, vh * 2); ctx.restore();
    }
    // eyes shine in the dark, so it's scary rather than unfair
    ctx.globalAlpha = s.dark;
    for (const b of s.beasts) {
      if (spots.some(([x, y, r]) => dist(b.x, b.y, x, y) < r)) continue;
      ctx.fillStyle = CRITTERS[b.kind].color === PAL.night ? PAL.tomato : CRITTERS[b.kind].color;
      ctx.beginPath(); ctx.arc(b.x - 7, b.y - b.r, 5, 0, TAU); ctx.arc(b.x + 7, b.y - b.r, 5, 0, TAU); ctx.fill();
    }
    // and unlit lamps show where they are
    if (garden) for (const l of s.errand!.lamps) if (!l.lit && !spots.some(([x, y, r]) => dist(l.x, l.y, x, y) < r)) { ctx.globalAlpha = s.dark * (0.45 + 0.2 * Math.sin(t * 3 + l.x)); ctx.strokeStyle = PAL.butter; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(l.x, l.y + 2, 44, 28, 0, 0, TAU); ctx.stroke(); drawLamp(ctx, l, t); }
    ctx.globalAlpha = 1;
  }

  /** The vaudeville hook: how every failed show ends. */
  private hook(ctx: CanvasRenderingContext2D, vw: number, t: number) {
    const s = this.sim, p = s.p, dir = this.hookFrom, u = s.stateT;
    const edge = this.camX + dir * (vw / 2 + 120);
    const reach = clamp((u - 0.35) / 0.55, 0, 1), pull = clamp((u - 1.05) / 0.75, 0, 1);
    const e = 1 - Math.pow(1 - reach, 3), y = p.y - 46;
    const tip = lerp(lerp(edge + dir * 80, p.x, e), edge + dir * 260, pull * pull * pull);
    const px = pull > 0 ? tip : p.x;
    if (this.phase !== 'over') drawPlayer(ctx, { ...p, x: px, y: p.y - Math.sin(pull * Math.PI) * 30, lean: pull ? -dir : Math.sin(t * 14) * 0.5, invuln: 0 }, t);
    if (reach > 0 && this.phase !== 'over') {
      ctx.save(); ctx.translate(tip, y); ctx.scale(dir, 1); ctx.lineCap = 'round';
      for (const [c, w] of [[PAL.ink, 22], [PAL.mustard, 13]] as const) {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(vw + 300, -34); ctx.lineTo(0, -34); ctx.arc(0, 0, 34, -Math.PI / 2, -Math.PI * 1.45, true); ctx.stroke();
      }
      ctx.restore();
    }
  }

  private cursor(ctx: CanvasRenderingContext2D) {
    const i = this.input, s = this.sim;
    if (i.mode === 'mouse' && i.moved) {
      ctx.save(); ctx.translate(i.mx, i.my); ctx.rotate(this.time * 1.5); ctx.lineCap = 'round';
      for (const [c, w] of [[PAL.ink, 7], [PAL.cream, 3]] as const) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); for (let a = 0; a < 3; a++) { const g = (a / 3) * TAU; ctx.moveTo(Math.cos(g) * 11, Math.sin(g) * 11); ctx.arc(0, 0, 11, g, g + 1.3); } ctx.stroke(); }
      if (s.hud.dash >= 1) { ctx.fillStyle = PAL.mustard; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, TAU); ctx.fill(); }
      ctx.restore();
    } else if (i.mode === 'touch' && i.stick) {
      const k = i.stick; ctx.globalAlpha = 0.5; ctx.strokeStyle = PAL.cream; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(k.ax, k.ay, 44, 0, TAU); ctx.stroke();
      ctx.fillStyle = PAL.cream; ctx.beginPath(); ctx.arc(k.x, k.y, 20, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    }
  }
}
