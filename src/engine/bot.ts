import type { Sim } from './sim';
import { clamp, dist, TAU, wrap } from './math';

/** What the bot goes after. The balance test uses these to play each kind of build the way a player would. */
export type Style = 'any' | 'specialist' | 'variety' | 'daredevil' | 'small';

/** Plays the menu's demo show and the headless balance tests. Orbits the juiciest cluster. */
export class Bot {
  private tx = 0; private ty = 0; private hold = 0; private dir = 1;
  constructor(private skill = 1, private style: Style = 'any') {}
  step(s: Sim, dt: number) {
    const p = s.p;
    this.hold -= dt;
    const catchable = s.beasts.filter((b) => b.state !== 'enter');
    if (s.boss.length && s.boss[0].state !== 'enter') {
      const n = s.boss.length;
      this.tx = s.boss.reduce((a, b) => a + b.x, 0) / n; this.ty = s.boss.reduce((a, b) => a + b.y, 0) / n;
    } else if (this.hold <= 0 && catchable.length) {
      let best = -1e9;
      for (const b of catchable) {
        let v = -dist(b.x, b.y, p.x, p.y) / 260;
        const seen = new Set([b.kind]);
        for (const o of catchable) if (dist(o.x, o.y, b.x, b.y) < 105) { v += this.worth(o.kind === b.kind, seen.has(o.kind)); seen.add(o.kind); }
        if (v > best) { best = v; this.tx = b.x; this.ty = b.y; }
      }
      this.hold = this.style === 'small' ? 1.3 : 1.6;
      const a = Math.atan2(this.ty - p.y, this.tx - p.x);
      this.dir = wrap(a - p.angle) > 0 ? 1 : -1;
    }
    const boss = s.boss.length > 0;
    const R = boss ? Math.min(150, (s.ribbonMax * 0.85) / TAU) : this.style === 'small' ? 78 : 118; // a short ribbon needs a tighter circle
    const dx = p.x - this.tx, dy = p.y - this.ty, d = Math.hypot(dx, dy) || 1;
    const out = Math.atan2(dy, dx);
    let want = d > R * 1.9 ? out + Math.PI - this.dir * 0.55 : out + this.dir * (Math.PI / 2 + clamp((d - R) / 70, -1, 1) * 0.9);
    // dodge whatever is right ahead
    let danger = 0;
    for (const b of s.beasts) {
      if (b.kind === 'goose' || b.state === 'stun') continue;
      const ax = b.x + b.vx * 0.2 - p.x, ay = b.y + b.vy * 0.2 - p.y, q = Math.hypot(ax, ay) - b.r;
      const rel = wrap(Math.atan2(ay, ax) - want);
      if (q < 62 && Math.abs(rel) < 1.15) { want -= Math.sign(rel || 1) * (1.25 - q / 80) * this.skill; danger = Math.max(danger, 1 - q / 62); }
    }
    for (const t of s.shots) if (t.dur - t.t < 0.45 && dist(t.x, t.y, p.x + p.vx * 0.3, p.y + p.vy * 0.3) < t.r + 20) danger = 1;
    for (const w of s.waves) { const g = dist(p.x, p.y, w.x, w.y) - w.r; if (g > 0 && g < 45) danger = 1; }
    if (this.style === 'daredevil' && s.hud.dash >= 1 && catchable.some((b) => b.state !== 'stun' && !s.boss.includes(b)
      && dist(b.x, b.y, p.x, p.y) < 150 && Math.abs(wrap(Math.atan2(b.y - p.y, b.x - p.x) - p.angle)) < 0.3)) danger = 9; // aim for them
    if (danger > 0.72 * (2 - this.skill)) s.dash();
    s.want = want;
  }
  /** How much a neighbour adds to a cluster. */
  private worth(same: boolean, seen: boolean) {
    switch (this.style) {
      case 'specialist': return same ? 1.8 : 0.3;
      case 'variety': return seen ? 0.7 : 1.8;
      case 'small': return 0.15;
      default: return same ? 1.5 : 1;
    }
  }
}
