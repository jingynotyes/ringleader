// What goes between the computer running a show with friends (the host) and everyone else's.
// The host runs the whole sim. Guests ride only themselves, report where they went, and draw what the host sends.
import { CHARACTERS, CRITTERS, PROPS, RIBBONS } from '../content';
import type { EngineEvent, Phase, PropId, RunConfig, RunSummary } from '../types';
import type { Duck, Lamp } from './errand';
import { clamp, dist, TAU, type Pt } from './math';
import type { Beast, Host, Rider, Ribbon, Sim, Step } from './sim';

/** Things the show does to the screen and speakers, by name and whose they are, so that guests can do them too. */
export type Cue = [name: keyof Host, args: unknown[], seat: number];
export const CUES: ReadonlySet<string> = new Set<keyof Host>(['emit', 'sfx', 'ring', 'caught', 'hurt', 'cut', 'boom', 'splat', 'pop', 'text', 'dashed', 'puff', 'bossDown', 'clear', 'streak']);

export type HostMsg =
  | { t: 'start'; cfg: RunConfig; stage: [number, number]; seat: number }
  | { t: 'snap'; s: Snap }
  | { t: 'cues'; list: Cue[] }
  | { t: 'props'; seat: number; props: PropId[] }
  | { t: 'phase'; phase: Phase; boss: Sim['bossType'] }
  | { t: 'victory' }
  | { t: 'end'; summary: RunSummary };
export type GuestMsg =
  | { t: 'step'; n: number; at: number[] }
  | { t: 'pick'; id: PropId } | { t: 'reroll' } | { t: 'pause' } | { t: 'resume' };

/** How an engine reaches the others. `fast` messages may be lost, and that is fine. */
export interface Wire { seat: number; seats: number; send(m: HostMsg | GuestMsg, to?: number, fast?: boolean): void }

const r1 = (v: number) => Math.round(v * 10) / 10, r2 = (v: number) => Math.round(v * 100) / 100;

// ───────────── ribbons ─────────────
/** Every other point, as a start and then two characters for each step. */
const BASE = 80, REACH = 38;
export function packTrail(pts: Pt[]): string {
  if (!pts.length) return '';
  let x = Math.round(pts[0].x), y = Math.round(pts[0].y), out = `${x},${y};`;
  const go = (q: Pt) => {
    const dx = clamp(Math.round(q.x) - x, -REACH, REACH), dy = clamp(Math.round(q.y) - y, -REACH, REACH);
    x += dx; y += dy;
    out += String.fromCharCode(BASE + dx, BASE + dy);
  };
  for (let i = 2; i < pts.length; i += 2) go(pts[i]);
  if (pts.length > 1 && pts.length % 2 === 0) go(pts[pts.length - 1]);
  return out;
}
export function unpackTrail(s: string): Pt[] {
  const cut = s.indexOf(';');
  if (cut < 0) return [];
  let [x, y] = s.slice(0, cut).split(',').map(Number);
  const out = [{ x, y }];
  for (let i = cut + 1; i + 1 < s.length; i += 2) out.push({ x: (x += s.charCodeAt(i) - BASE), y: (y += s.charCodeAt(i + 1) - BASE) });
  return out;
}

// ───────────── snapshots ─────────────
const BEAST = ['id', 'kind', 'x', 'y', 'vx', 'vy', 'r', 't', 'seed', 'state', 'stateT', 'flash', 'squash', 'scale', 'face', 'marked', 'rattled'] as const satisfies readonly (keyof Beast)[];
const BODY = ['x', 'y', 'vx', 'vy', 'angle', 'lean', 'wheel', 'hats', 'invuln', 'dashT', 'squash', 't', 'dead'] as const satisfies readonly (keyof Rider['p'])[];
const HUD = ['hats', 'maxHats', 'dash', 'combo', 'comboT', 'tally', 'heldSpent'] as const;
const SHOW = ['spinV', 'spin', 'dark', 'excite', 'state', 'stateT', 'time', 'actT', 'overT', 'bossType'] as const satisfies readonly (keyof Sim)[];
const SHARED = ['score', 'act', 'actName', 'actScore', 'quota', 'boss', 'timeLeft', 'overtime', 'tickets', 'event', 'orders'] as const;
const DUCK = ['x', 'y', 'vx', 'vy', 't', 'seed', 'by'] as const satisfies readonly (keyof Duck)[];
const LAMP = ['x', 'y', 'lit', 't', 'out'] as const satisfies readonly (keyof Lamp)[];
type Row = unknown[];

export interface Snap {
  n: number;
  show: Row; hud: Row; beasts: Row[]; boss: number[];
  shots: Sim['shots']; waves: Sim['waves']; holes: Sim['holes']; balloons: Sim['balloons']; bananas: Sim['bananas']; darts: [number, number, number, number][];
  /** ducklings, lamps: whatever the job in this world is made of */
  job: [Row[], Row[]] | null;
  riders: { ack: number; gone: boolean; slip: number; turned: number; p: Row; hud: Row; rib: [string, number, number]; gh: [string, number, number] | null }[];
}
const take = (o: object, keys: readonly string[]): Row => keys.map((k) => { const v = (o as Record<string, unknown>)[k]; return typeof v === 'number' ? r2(v) : v; });
const give = (o: object, keys: readonly string[], row: Row, skip?: ReadonlySet<string>) => keys.forEach((k, i) => { if (!skip?.has(k)) (o as Record<string, unknown>)[k] = row[i]; });
const tidy = <T extends object>(list: T[]): T[] => list.map((o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v])) as T);
const packRibbon = (r: Ribbon): [string, number, number] => [packTrail(r.pts), Math.round(r.cut), r2(r.hot)];

export function snapshot(s: Sim, n: number, acks: number[]): Snap {
  return {
    n, show: take(s, SHOW), hud: take(s.riders[0].hud, SHARED), beasts: s.beasts.map((b) => take(b, BEAST)), boss: s.boss.map((b) => b.id),
    shots: tidy(s.shots), waves: tidy(s.waves), holes: tidy(s.holes), balloons: tidy(s.balloons), bananas: tidy(s.bananas), darts: s.darts.map((d) => [r1(d.x), r1(d.y), r2(d.a), r2(d.t)]),
    job: s.errand && [s.errand.ducks.map((d) => take(d, DUCK)), s.errand.lamps.map((l) => take(l, LAMP))],
    riders: s.riders.map((r, i) => ({
      ack: acks[i] ?? 0, gone: r.gone, slip: r2(r.slip), turned: r.turned, p: take(r.p, BODY), hud: take(r.hud, HUD),
      rib: packRibbon(r.ribbon), gh: r.lv.understudy ? packRibbon(r.ghost) : null,
    })),
  };
}

/** Critters and other riders are drawn a little off where they really are, and the gap closes quickly. */
interface Gap { x: number; y: number }
const HELD_BACK = new Set(['x', 'y', 'vx', 'vy', 'angle', 'lean', 'wheel', 'dashT']);

/** A guest's copy of the show. */
export class Mirror {
  private seen = 0;
  private n = 0;
  private dashes = 0;
  private dashAt = 0;
  private turned = 0;
  private path: { n: number; x: number; y: number }[] = [];
  private gaps = new Map<object, Gap>();
  constructor(private s: Sim) {}

  /** Our own dash happens at once. The host confirms it, and charges for it, a moment later. */
  dash(): boolean {
    const s = this.s, p = s.p;
    if (s.state !== 'act' || p.dead || s.hud.dash < 1) return false;
    if (s.want !== null) p.angle += clamp(((s.want - p.angle + Math.PI) % TAU + TAU) % TAU - Math.PI, -1, 1);
    p.dashT = 0.26; p.invuln = Math.max(p.invuln, 0.4); p.squash = -0.35;
    s.hud.dash = 0;
    this.dashes++; this.dashAt = this.n + 1;
    return true;
  }

  /** Move everything on by a frame, and return where we are now for the host. */
  tick(dt: number): GuestMsg {
    const s = this.s, me = s.me;
    if (s.state === 'act' || s.state === 'clearing') s.rideAlong(dt);
    for (const b of s.beasts) { b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt; b.stateT += dt; b.flash = Math.max(0, b.flash - dt * 4); this.close(b, dt); }
    for (const r of s.riders) {
      r.p.t += dt; r.p.squash *= Math.exp(-dt * 9); r.p.invuln = Math.max(0, r.p.invuln - dt);
      if (r === me || r.p.dead) continue;
      r.p.x += r.p.vx * dt; r.p.y += r.p.vy * dt; r.p.wheel += (Math.hypot(r.p.vx, r.p.vy) * dt) / 14;
      this.close(r.p, dt);
    }
    if (s.errand) { for (const d of s.errand.ducks) { d.x += d.vx * dt; d.y += d.vy * dt; d.t += dt; } for (const l of s.errand.lamps) l.t += dt; }
    for (const o of s.shots) o.t = Math.min(o.dur, o.t + dt);
    for (const w of s.waves) w.r += 340 * dt;
    for (const o of s.holes) o.t += dt;
    for (const b of s.balloons) { b.t += dt; b.y += b.vy * dt; }
    for (const b of s.bananas) b.t += dt;
    for (const d of s.darts) { d.x += Math.cos(d.a) * 560 * dt; d.y += Math.sin(d.a) * 560 * dt; }
    s.stateT += dt; s.time += dt; s.actT += dt;
    s.spin += s.spinV * dt;
    const p = me.p;
    this.n++;
    const end = this.path[this.path.length - 1];
    if (!p.dead && (!end || dist(end.x, end.y, p.x, p.y) > 5)) this.path.push({ n: this.n, x: p.x, y: p.y });
    if (this.path.length > 240) this.path.shift();
    return { t: 'step', n: this.n, at: [r1(p.x), r1(p.y), r2(p.angle), r2(p.lean), this.dashes] };
  }
  private close(o: Pt, dt: number) {
    const g = this.gaps.get(o);
    if (!g) return;
    const k = 1 - Math.exp(-dt * 12), x = g.x * k, y = g.y * k;
    o.x += x; o.y += y; g.x -= x; g.y -= y;
  }
  /** Leave `o` where it is drawn, and remember how far off that is. */
  private ease(o: Pt, x: number, y: number) {
    const far = dist(o.x, o.y, x, y) > 160;
    if (far) { o.x = x; o.y = y; }
    this.gaps.set(o, far ? { x: 0, y: 0 } : { x: x - o.x, y: y - o.y });
  }

  apply(m: Snap) {
    const s = this.s;
    if (m.n <= this.seen) return; // overtaken on the way
    this.seen = m.n;
    give(s, SHOW, m.show);
    for (const r of new Set([s.riders[0], s.me])) give(r.hud, SHARED, m.hud);
    const old = new Map(s.beasts.map((b) => [b.id, b]));
    this.gaps.clear();
    s.beasts = m.beasts.map((row) => {
      const was = old.get(row[0] as number);
      const b = was ?? ({ march: null, near: 0, hold: 0 } as unknown as Beast), x = row[2] as number, y = row[3] as number;
      give(b, BEAST, row, was && new Set(['x', 'y']));
      if (was) this.ease(b, x, y);
      return b;
    });
    s.boss = s.beasts.filter((b) => m.boss.includes(b.id));
    s.shots = m.shots; s.waves = m.waves; s.holes = m.holes; s.balloons = m.balloons; s.bananas = m.bananas;
    s.darts = m.darts.map(([x, y, a, t]) => ({ x, y, a, t, target: null, by: s.me }));
    if (s.errand && m.job) {
      const read = <T extends object>(rows: Row[], keys: readonly string[]) => rows.map((row) => { const o = {} as T; give(o, keys, row); return o; });
      s.errand.ducks = read<Duck>(m.job[0], DUCK); s.errand.lamps = read<Lamp>(m.job[1], LAMP);
    }
    m.riders.forEach((q, i) => {
      const r = s.riders[i];
      if (!r) return;
      const mine = r === s.me, dead = q.p[BODY.indexOf('dead')] as boolean, was = r.p.dead;
      // where we are is ours to say, except while we are down
      const x = r.p.x, y = r.p.y, unpaid = mine && q.ack < this.dashAt;
      give(r.p, BODY, q.p, mine && !dead && !was ? new Set([...HELD_BACK, ...(unpaid ? ['invuln'] : [])]) : undefined);
      if (!mine && !dead && !was) { const tx = r.p.x, ty = r.p.y; r.p.x = x; r.p.y = y; this.ease(r.p, tx, ty); }
      const tally = r.hud.tally;
      give(r.hud, HUD, q.hud, unpaid ? new Set(['dash']) : undefined);
      if (JSON.stringify(tally) === JSON.stringify(r.hud.tally)) r.hud.tally = tally; // the HUD redraws when this is a new object
      r.gone = q.gone;
      if (mine) {
        r.slip = Math.max(r.slip, q.slip > 0.7 ? q.slip : 0);
        if (!dead) r.p.angle += q.turned - this.turned;
        this.turned = q.turned;
        this.path = dead || was ? [] : this.path.filter((o) => o.n > q.ack);
      }
      const fill = (rb: Ribbon, [t, cut, hot]: [string, number, number], flip: number) => {
        rb.pts = unpackTrail(t); rb.cut = cut; rb.hot = hot;
        // the host has not seen our last few steps yet
        if (mine && rb.pts.length) for (const o of this.path) rb.pts.push({ x: o.x * flip, y: o.y * flip });
      };
      fill(r.ribbon, q.rib, 1);
      if (q.gh) fill(r.ghost, q.gh, -1); else r.ghost.pts = [];
    });
  }
  /** Our newest steps, for the end of the ribbon between two snapshots. */
  tail(): Pt[] {
    const p = this.s.p, pts = this.s.ribbon.pts, end = pts[pts.length - 1];
    if (end && !p.dead && dist(end.x, end.y, p.x, p.y) > 8) pts.push({ x: p.x, y: p.y });
    return pts;
  }
}

// ───────────── reading what guests send ─────────────
const known = (o: object, k: unknown) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
/** Null for anything a rider could not have done. */
export function readStep(m: { at?: unknown }): Step | null {
  const a = m.at;
  if (!Array.isArray(a) || a.length !== 5 || !a.every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  const [x, y, angle, lean, dash] = a as number[];
  return Math.abs(x) > 2000 || Math.abs(y) > 2000 ? null : { x, y, angle, lean: clamp(lean, -1, 1), dash };
}
export const isProp = (k: unknown): k is PropId => known(PROPS, k);
export const isChar = (k: unknown) => known(CHARACTERS, k);
export const isRibbon = (k: unknown) => known(RIBBONS, k);

/** Critters shrunk to what the artist needs, everything else rounded. */
const slim = (v: unknown): unknown => {
  if (typeof v === 'number') return r2(v);
  if (Array.isArray(v)) return v.map(slim);
  if (v && typeof v === 'object') {
    if ('kind' in v && known(CRITTERS, v.kind)) return Object.fromEntries(BEAST.map((k) => [k, slim((v as Beast)[k])]));
    return Object.fromEntries(Object.entries(v).map(([k, q]) => [k, slim(q)]));
  }
  return v;
};
/** Only the rider it happened to needs these. */
const PRIVATE_SFX = new Set(['comboUp', 'comboLost', 'gasp']);
const isPrivate = (name: string, arg: unknown) => name === 'sfx' ? PRIVATE_SFX.has(arg as string)
  : name === 'emit' && ['hand', 'hatLost', 'coach', 'draft'].includes((arg as EngineEvent).type);

/** Wraps the host's own effects so that every cue also goes to the riders it concerns. */
export function broadcast(own: Host, sim: () => Sim, pass: (cue: Cue, seat: number) => void): Host {
  return new Proxy(own, {
    get: (t, k: keyof Host) => {
      const fn = t[k] as (...a: unknown[]) => unknown;
      if (!CUES.has(k)) return fn;
      return (...args: unknown[]) => {
        const s = sim(), at = s ? s.me.seat : 0, only = isPrivate(k, args[0]);
        const cue: Cue = [k, slim(args) as unknown[], at];
        if (s) for (const r of s.riders) if (r.seat && !r.gone && (!only || r.seat === at)) pass(cue, r.seat);
        if (!only || at === 0) return fn.apply(t, args);
      };
    },
  });
}
