// The jobs in worlds other than the Big Top. The sim still runs the riders, critters, rings and clock;
// this decides what a ring gets done, and `actScore` counts jobs instead of points.
import { SPECIES } from '../content';
import type { PlaceId, Species } from '../types';
import { clamp, dist, inPoly, TAU, type Pt } from './math';
import type { Beast, Sim } from './sim';

/** `by`: the seat it is following, or -1. The order of the list is the order they walk in. */
export interface Duck { x: number; y: number; vx: number; vy: number; t: number; seed: number; by: number; /** seconds before it can be picked up or bumped again */ calm: number }
export interface Lamp { x: number; y: number; lit: boolean; /** seconds since it changed */ t: number; /** 0..1 how nearly it has been blown out */ out: number }

/** The nest is always in the middle of the ice. */
export const NEST: Pt = { x: 0, y: 0 };
const GAP = 30, REACH = 48, SNUFF = 1.5, ALOFT = 26;
const NEEDS: Record<PlaceId, number[]> = { harbour: [2, 3, 4, 5, 6], lake: [5, 8, 11, 14, 18], garden: [3, 4, 5, 6, 7] };
const CROWD: Record<PlaceId, number> = { harbour: 0.95, lake: 0.5, garden: 0.6 };

export class Errand {
  ducks: Duck[] = [];
  lamps: Lamp[] = [];
  private more = 0;
  constructor(private s: Sim, readonly id: PlaceId) {}

  /** How full the stage gets next to the Big Top's. The first nights are quiet. */
  get crowd() { return CROWD[this.id] * Math.min(1.1, 0.6 + 0.12 * this.s.hud.act); }
  quota(night: number, riders: number) {
    if (this.id === 'garden' && this.lamps.length && this.s.state === 'act') return this.lamps.length; // someone left: the lamps did not
    const list = NEEDS[this.id], extra = Math.max(0, night - list.length), n = list[Math.min(night, list.length) - 1] + extra * (this.id === 'lake' ? 3 : 1);
    return this.id === 'garden' ? Math.min(12, n + riders - 1) : Math.round(n * (1 + 0.5 * (riders - 1)));
  }

  begin(night: number) {
    const s = this.s, r = s.rs;
    this.ducks = []; this.lamps = [];
    if (this.id === 'harbour') { const first = this.order(); s.hud.orders = [first, this.order(first)]; }
    if (this.id === 'lake') { for (let i = 0; i < 4 + night; i++) this.hatch(); this.more = 2; }
    if (this.id === 'garden') {
      const n = s.hud.quota, mid = n >= 5 ? 1 : 0, turn = r() * TAU;
      for (let i = 0; i < n; i++) {
        const a = turn + (i / (n - mid)) * TAU, k = i >= n - mid ? 0 : n > 8 && i % 2 ? 0.42 : 0.68;
        this.lamps.push({ x: Math.cos(a) * s.rx * k, y: Math.sin(a) * s.ry * k, lit: false, t: 9, out: 0 });
      }
      this.more = 7;
    }
  }
  end() { this.ducks = []; if (this.id === 'harbour') this.s.hud.orders = []; }

  // ───────────── the ferry's orders ─────────────
  /** A new order, not the same as the one beside it. */
  private order(beside?: Species[]): Species[] {
    let o = this.draw();
    for (let i = 0; i < 8 && beside && o.join() === beside.join(); i++) o = this.draw();
    return o;
  }
  private draw(): Species[] {
    const s = this.s, r = s.rs, pool = s.speciesPool(), night = s.hud.act, one = () => pool[Math.floor(r() * pool.length)];
    const size = Math.min(4, 2 + Math.floor((night - 1) * 0.4 + r() * 0.5)), first = one(), out = [first];
    while (out.length < size) out.push(r() < 0.45 ? first : one());
    return out.sort((a, b) => SPECIES.indexOf(a) - SPECIES.indexOf(b));
  }
  /** Someone an order needs and the stage is short of, so that no order is ever impossible for long. */
  wanted(): Species | null {
    const s = this.s;
    if (this.id !== 'harbour' || s.rs() < 0.35) return null;
    const short = s.hud.orders.flatMap((o) => [...new Set(o)].filter((k) => s.beasts.filter((b) => b.kind === k).length < o.filter((q) => q === k).length + 1));
    return short.length ? short[Math.floor(s.rs() * short.length)] : null;
  }
  private fill(list: Beast[], cx: number, cy: number): number {
    const s = this.s, h = s.hud, wild = list.filter((b) => b.kind === 'wild').length;
    const lacks = (o: Species[]) => SPECIES.reduce((n, k) => n + Math.max(0, o.filter((q) => q === k).length - list.filter((b) => b.kind === k).length), 0);
    // the bigger one, when a ring would do for both
    const best = h.orders.filter((o) => lacks(o) <= wild).sort((a, b) => b.length - a.length)[0];
    if (!best) return 0;
    const exact = list.length === best.length, pay = 150 * best.length * (exact ? 2 : 1);
    const beside = h.orders.find((o) => o !== best);
    h.orders = h.orders.map((o) => (o === best ? this.order(beside) : o));
    h.actScore++; h.score += pay; h.tickets++;
    if (exact && !h.overtime) h.timeLeft += 4;
    s.host.text(cx, cy - 74, exact ? (h.overtime ? 'Exactly right!' : 'Exactly right! +4 seconds') : 'Order filled!', true);
    s.host.sfx('unlock'); s.host.sfx('ticket');
    return pay;
  }

  // ───────────── ducklings ─────────────
  private hatch() {
    const q = this.s.spot(150);
    this.ducks.push({ ...q, vx: 0, vy: 0, t: 0, seed: this.s.rs(), by: -1, calm: 0.4 });
  }
  private follow(d: Duck, seat: number) {
    d.by = seat; d.calm = 0.5; d.t = 0;
    this.ducks.splice(this.ducks.indexOf(d), 1); this.ducks.push(d); // to the back of the line
  }
  /** Everyone from this duck back runs off. */
  private scatter(from: Duck) {
    const line = this.ducks.filter((d) => d.by === from.by), run = line.slice(line.indexOf(from));
    for (const d of run) { const a = this.s.rs() * TAU; d.by = -1; d.calm = 1.1; d.vx = Math.cos(a) * 260; d.vy = Math.sin(a) * 260; }
    this.s.host.text(from.x, from.y - 50, run.length > 1 ? `${run.length} scattered!` : 'Quack!');
    this.s.host.sfx('squeak');
  }
  /** This rider lost a hat. */
  dropped(seat: number) { const d = this.ducks.find((q) => q.by === seat); if (d) this.scatter(d); }
  private herd(poly: Pt[], cx: number, cy: number): number {
    const s = this.s, h = s.hud, seat = s.me.seat;
    const inside = this.ducks.filter((d) => d.by < 0 && inPoly(d.x, d.y, poly));
    for (const d of inside) this.follow(d, seat);
    if (!inPoly(NEST.x, NEST.y, poly)) { if (inside.length) s.host.sfx('catch', inside.length); return inside.length * 10; }
    const home = this.ducks.filter((d) => d.by === seat || inPoly(d.x, d.y, poly)), n = home.length;
    if (!n) return 0;
    this.ducks = this.ducks.filter((d) => !home.includes(d));
    const pay = 40 * n * n;
    h.actScore += n; h.score += pay; h.tickets += Math.floor(n / 3);
    for (const d of home) s.host.puff(d.x, d.y);
    s.host.text(cx, cy - 74, n > 1 ? `${n} home!` : 'Home!', true);
    s.host.sfx('unlock'); if (n >= 5) s.host.sfx('cheer', 0.6);
    return pay;
  }
  private walk(dt: number) {
    const s = this.s;
    for (const r of s.riders) {
      const seat = r.seat, line = this.ducks.filter((d) => d.by === seat);
      if (r.p.dead) { if (line.length) this.scatter(line[0]); continue; }
      let ahead: Pt = r.p;
      for (const d of line) {
        const gone = dist(ahead.x, ahead.y, d.x, d.y), step = clamp(gone - GAP, 0, s.as(r, () => s.speed) * 1.7 * dt);
        if (gone > 0.01) { d.vx = ((ahead.x - d.x) / gone) * step / dt; d.vy = ((ahead.y - d.y) / gone) * step / dt; }
        ahead = d;
      }
    }
    for (const d of this.ducks) {
      d.t += dt; d.calm = Math.max(0, d.calm - dt);
      if (d.by < 0) {
        const a = d.seed * TAU + d.t * (0.5 + d.seed), k = Math.min(1, dt * 3);
        d.vx += (Math.cos(a) * 34 - d.vx) * k; d.vy += (Math.sin(a) * 34 - d.vy) * k;
      }
      d.x += d.vx * dt; d.y += d.vy * dt;
      Object.assign(d, s.inside(d.x, d.y, 34));
    }
    for (const d of [...this.ducks]) {
      if (d.calm > 0) continue;
      if (d.by < 0) {
        const r = s.riders.find((q) => !q.p.dead && dist(q.p.x, q.p.y, d.x, d.y) < REACH);
        if (r) { this.follow(d, r.seat); s.host.sfx('catch', this.ducks.filter((q) => q.by === r.seat).length); }
      } else if (s.beasts.some((b) => b.state !== 'enter' && b.state !== 'stun' && b.kind !== 'goose' && dist(b.x, b.y, d.x, d.y) < b.r * 0.55 + 9)) this.scatter(d);
    }
    this.more -= dt;
    const loose = this.ducks.filter((d) => d.by < 0).length;
    if (this.more <= 0) { this.more = 1.6; if (loose < 4 + s.hud.act && this.ducks.length < 34) this.hatch(); }
  }

  // ───────────── lamps ─────────────
  private kindle(poly: Pt[]): number {
    const s = this.s, h = s.hud, lit = this.lamps.filter((l) => !l.lit && inPoly(l.x, l.y, poly));
    for (const l of lit) {
      l.lit = true; l.t = 0; l.out = 0;
      s.host.puff(l.x, l.y); s.host.text(l.x, l.y - 120, 'Lit!');
      for (const b of s.beasts) if (dist(b.x, b.y, l.x, l.y) < 170) { b.state = 'stun'; b.stateT = 0; b.march = null; }
    }
    if (!lit.length) return 0;
    const pay = 120 * h.act * lit.length;
    h.actScore = this.lamps.filter((l) => l.lit).length; h.score += pay;
    s.host.sfx('unlock');
    return pay;
  }
  /** The lamp a wisp is after. */
  prey(b: Pt): Lamp | null {
    let best: Lamp | null = null, bd = Infinity;
    for (const l of this.lamps) { const d = dist(l.x, l.y, b.x, b.y); if (l.lit && d < bd) { bd = d; best = l; } }
    return best;
  }
  private tend(dt: number) {
    const s = this.s, h = s.hud, wisps = s.beasts.filter((b) => b.kind === 'wisp');
    for (const l of this.lamps) {
      l.t += dt;
      if (!l.lit) continue;
      const near = wisps.some((b) => b.state === 'roam' && dist(b.x, b.y, l.x, l.y) < ALOFT + 8);
      l.out = clamp(l.out + (near ? dt / SNUFF : -dt), 0, 1);
      if (l.out < 1) continue;
      l.lit = false; l.t = 0; l.out = 0;
      s.host.puff(l.x, l.y - 70); s.host.text(l.x, l.y - 120, 'Out!'); s.host.sfx('gasp', 0.7);
      h.actScore = this.lamps.filter((q) => q.lit).length;
    }
    this.more -= dt;
    if (this.more > 0 || !this.lamps.some((l) => l.lit)) return;
    this.more = Math.max(3.2, 7.5 - h.act * 0.7);
    if (wisps.length < 1 + Math.floor(h.act / 2) + (s.crew.length - 1)) { const q = s.spot(240); s.beasts.push(s.make('wisp', q.x, q.y)); }
  }

  // ───────────── called by the sim ─────────────
  /** A ring has closed around `list`. Returns the points it earned here, or 0 if it got nothing done. */
  ring(poly: Pt[], list: Beast[], cx: number, cy: number): number {
    if (this.s.state !== 'act') return 0;
    const pay = this.id === 'harbour' ? this.fill(list, cx, cy) : this.id === 'lake' ? this.herd(poly, cx, cy) : this.kindle(poly);
    if (pay && this.s.hud.act === 1) this.s.host.emit({ type: 'coach', text: null });
    return pay;
  }
  update(dt: number) {
    const h = this.s.hud;
    if (this.id === 'lake') this.walk(dt); else if (this.id === 'garden') this.tend(dt);
    // checked here rather than when the ring closes, so the ring is scored before the stage is cleared
    if (h.actScore >= h.quota) this.s.finishAct();
  }
}
