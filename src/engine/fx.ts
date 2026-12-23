import { PAL } from '../content';
import { drawCritter, drawHat, drawRibbon, drawTicket } from '../art';
import type { HandResult, HatId } from '../types';
import type { Beast } from './sim';
import { clamp, polyInfo, TAU, type Pt } from './math';

type Kind = 'spark' | 'flame' | 'note' | 'rose' | 'conf' | 'puff' | 'star' | 'streak' | 'hat' | 'ticket';
interface Part { k: Kind; x: number; y: number; vx: number; vy: number; rot: number; vr: number; t: number; life: number; s: number; c: string; g: number; hat?: HatId }
interface Label { x: number; y: number; s: string; t: number; life: number; size: number; c: string }
interface Shock { x: number; y: number; r: number; t: number; life: number; c: string; w: number }
interface Cinch { pts: Pt[]; cx: number; cy: number; t: number; life: number; spin: number; colors: string[]; big: number; perfect: boolean }
interface Fly { b: Beast; x: number; y: number; cx: number; cy: number; t: number; delay: number; n: number; popped: boolean }
interface Splat { x: number; y: number; type: string; t: number; seed: number }
interface Rocket { x: number; y: number; from: number; t: number; c: string; size: number }
interface Scrap { pts: Pt[]; t: number; colors: string[] }

const CONF = [PAL.tomato, PAL.mustard, PAL.cream, PAL.mint, PAL.sky, PAL.pink];
const MAX = 520, RISE = 0.42;

/** Every purely visual transient lives here, separate from the sim. */
export class Fx {
  parts: Part[] = []; labels: Label[] = []; shocks: Shock[] = []; cinches: Cinch[] = []; flies: Fly[] = []; splats: Splat[] = []; scraps: Scrap[] = []; rockets: Rocket[] = [];
  reduced = false;
  /** how much bigger labels are drawn on small screens */
  private zoom = 1;
  onPop: (n: number) => void = () => {};
  onBurst: () => void = () => {};

  clear() { this.parts = []; this.labels = []; this.shocks = []; this.cinches = []; this.flies = []; this.splats = []; this.scraps = []; this.rockets = []; }
  private n(v: number) { return Math.ceil(v * (this.reduced ? 0.25 : 1)); }
  add(k: Kind, x: number, y: number, sp: number, life: number, s: number, c: string, g = 0, a = Math.random() * TAU) {
    if (this.parts.length >= MAX) this.parts.shift();
    const v = sp * (0.35 + Math.random() * 0.65);
    this.parts.push({ k, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 14, t: 0, life: life * (0.7 + Math.random() * 0.6), s, c, g });
  }
  lostHat(x: number, y: number, hat?: HatId) {
    this.add('hat', x, y, 460, 1.7, 1, '', 900, -Math.PI / 2 + (Math.random() - 0.5) * 1.4);
    this.parts[this.parts.length - 1].hat = hat;
  }
  confetti(x: number, y: number, n: number, sp = 420) { for (let i = 0; i < this.n(n); i++) this.add('conf', x, y, sp, 1.1, 7 + Math.random() * 6, CONF[i % 6], 240); }
  puffs(x: number, y: number, n: number, c: string = PAL.cream, sp = 150) { for (let i = 0; i < this.n(n); i++) this.add('puff', x, y, sp, 0.5, 9 + Math.random() * 9, c); }
  stars(x: number, y: number, n: number, c: string = PAL.mustard, sp = 380) { for (let i = 0; i < this.n(n); i++) this.add('star', x, y, sp, 0.7, 12 + Math.random() * 9, c); }
  /** One firework going off. */
  burst(x: number, y: number, c: string = CONF[Math.floor(Math.random() * 6)], size = 1) {
    const n = this.n(30 * size), turn = Math.random();
    for (let i = 0; i < n; i++) {
      this.add('spark', x, y, 0, 1.05, 7, i % 3 ? c : PAL.cream, 130);
      const p = this.parts[this.parts.length - 1], a = ((i + turn) / n) * TAU, v = (i % 2 ? 860 : 540) * size;
      p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v;
    }
    this.shock(x, y, 95 * size, c, 0.35, 12);
  }
  /** Fireworks go up over the stage, one after another. */
  salute(n: number, rx: number, ry: number, size = 1) {
    for (let i = 0; i < (this.reduced ? Math.min(2, n) : n); i++) {
      const y = -ry * (0.15 + Math.random() * 0.75);
      this.rockets.push({ x: ((i + 0.5) / n - 0.5) * rx * 1.7 + (Math.random() - 0.5) * 90, y, from: ry * 0.9, t: -i * 0.17 - Math.random() * 0.1, c: CONF[(i * 5 + 1) % 6], size: size * (0.85 + Math.random() * 0.4) });
    }
  }
  /** The front rows throw flowers. */
  roses(n: number, rx: number, ry: number, x: number, y: number) {
    for (let i = 0; i < this.n(n); i++) {
      const a = Math.random() * TAU, fx = Math.cos(a) * rx * 1.12, fy = Math.sin(a) * ry * 1.12;
      this.add('rose', fx, fy, 0, 1.5, 1, i % 3 ? PAL.tomato : PAL.pink, 520);
      const p = this.parts[this.parts.length - 1];
      p.life = 1.3 + Math.random() * 0.4; p.vx = (x + (Math.random() - 0.5) * 260 - fx) * 1.3; p.vy = (y + (Math.random() - 0.5) * 170 - fy) * 1.3 - 330;
    }
  }
  shock(x: number, y: number, r: number, c: string, life = 0.4, w = 16) { this.shocks.push({ x, y, r, t: 0, life, c, w }); }
  label(x: number, y: number, s: string, size = 26, c: string = PAL.cream, life = 0.9) {
    // keep clear of a score that is already there
    for (const l of this.labels) if (l.size >= 34 && l.s[0] === '+' && Math.abs(l.x - x) < 5) {
      const gap = (l.size + size) * 0.55 * this.zoom, d = y - l.y;
      if (Math.abs(d) < gap) y = l.y + (d < 0 ? -gap : gap);
    }
    for (const l of this.labels) if (Math.abs(l.x - x) < 90 && Math.abs(l.y - y) < size * 0.8) l.y -= size * 0.8;
    this.labels.push({ x, y, s, t: 0, life, size, c });
  }

  ring(poly: Pt[], cx: number, cy: number, r: HandResult, colors: string[], tag: string) {
    const big = clamp(r.mult / 14, 0, 1);
    const pts = poly.length > 90 ? poly.filter((_, i) => i % Math.ceil(poly.length / 90) === 0) : [...poly];
    pts.push({ ...pts[0] });
    this.cinches.push({ pts, cx, cy, t: 0, life: r.total ? 0.42 : 0.28, spin: (Math.random() < 0.5 ? -1 : 1) * (0.8 + big), colors: tag === 'ghost' ? [PAL.plum, PAL.mint] : tag === 'echo' ? [PAL.cream, PAL.pink] : colors, big, perfect: r.perfect });
    const rad = polyInfo(poly).radius;
    if (!r.total) { this.puffs(cx, cy, 6); return; }
    this.shock(cx, cy, rad * (1.15 + big * 0.9), r.perfect ? PAL.mustard : PAL.cream, 0.45, 10 + big * 22);
    if (r.perfect) { this.stars(cx, cy, 16); this.shock(cx, cy, rad * 1.7, PAL.butter, 0.65, 8); }
    this.confetti(cx, cy, 8 + r.count * 5 + big * 40, 300 + big * 420);
    this.label(cx, cy, `+${r.total.toLocaleString()}`, clamp(30 + Math.log10(r.total + 1) * 12, 34, 84), r.mult >= 7 ? PAL.mustard : PAL.cream, 1.15);
  }
  caught(list: Beast[], cx: number, cy: number) {
    list.forEach((b, i) => this.flies.push({ b, x: b.x, y: b.y, cx, cy, t: 0, delay: Math.min(0.32, i * 0.045), n: i, popped: false }));
  }
  cut(pts: Pt[], colors: string[]) { if (pts.length > 2) this.scraps.push({ pts, t: 0, colors }); }
  splat(x: number, y: number, type: string) {
    this.splats.push({ x, y, type, t: 0, seed: Math.random() * 99 });
    if (this.splats.length > 40) this.splats.shift();
  }

  update(dt: number) {
    const keep = <T extends { t: number; life: number }>(a: T[]) => { let j = 0; for (const p of a) { p.t += dt; if (p.t < p.life) a[j++] = p; } a.length = j; };
    for (const p of this.parts) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const d = Math.exp(-dt * (p.k === 'hat' || p.k === 'ticket' || p.k === 'rose' ? 0.6 : p.k === 'note' || p.k === 'flame' ? 1 : 3)); p.vx *= d; p.vy = p.vy * d + p.g * dt;
    }
    keep(this.parts); keep(this.labels); keep(this.shocks); keep(this.cinches);
    for (const f of this.flies) {
      f.t += dt;
      if (!f.popped && f.t > f.delay + 0.3) { f.popped = true; this.onPop(f.n); this.puffs(f.cx, f.cy, 2); }
    }
    this.flies = this.flies.filter((f) => !f.popped);
    for (const r of this.rockets) { r.t += dt; if (r.t >= RISE) { this.burst(r.x, r.y, r.c, r.size); this.onBurst(); } }
    this.rockets = this.rockets.filter((r) => r.t < RISE);
    for (const s of this.splats) s.t += dt;
    this.splats = this.splats.filter((s) => s.t < 6);
    for (const s of this.scraps) s.t += dt;
    this.scraps = this.scraps.filter((s) => s.t < 0.7);
  }

  /** On the floor, beneath the cast. */
  under(ctx: CanvasRenderingContext2D, time: number) {
    for (const s of this.scraps) {
      const k = s.t / 0.7;
      drawRibbon(ctx, s.pts.map((p, i) => ({ x: p.x + Math.sin(i * 0.7) * k * 16, y: p.y + k * k * 34 })), s.colors, { width: 13 * (1 - k * 0.6), time, hot: 0, alpha: 1 - k });
    }
    for (const c of this.cinches) {
      const k = c.t / c.life, e = k * k * (3 - 2 * k), s = 1 - e, a = c.spin * e, co = Math.cos(a) * s, si = Math.sin(a) * s;
      const pts = c.pts.map((p) => ({ x: c.cx + (p.x - c.cx) * co - (p.y - c.cy) * si, y: c.cy + (p.x - c.cx) * si + (p.y - c.cy) * co }));
      ctx.globalAlpha = (1 - k) * (this.reduced ? 0.25 : 0.55);
      ctx.fillStyle = c.perfect ? PAL.mustard : PAL.cream;
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.fill();
      ctx.globalAlpha = 1;
      if (pts.length > 3 && s > 0.06) drawRibbon(ctx, pts, c.colors, { width: 15 + c.big * 8, time, hot: 1 });
    }
  }
  flying(ctx: CanvasRenderingContext2D, time: number) {
    for (const f of this.flies) {
      const k = clamp((f.t - f.delay) / 0.3, 0, 1), e = k * k, a = e * 3.2;
      const dx = (f.x - f.cx) * (1 - e), dy = (f.y - f.cy) * (1 - e);
      const b = f.b;
      b.x = f.cx + dx * Math.cos(a) - dy * Math.sin(a); b.y = f.cy + dx * Math.sin(a) + dy * Math.cos(a) - Math.sin(k * Math.PI) * 34;
      b.scale = 1 - e * 0.8; b.state = 'stun'; b.t += 0.02; b.flash = Math.max(b.flash, 0.7 - k); b.squash = -0.2;
      drawCritter(ctx, b, time);
    }
  }
  over(ctx: CanvasRenderingContext2D) {
    for (const s of this.shocks) {
      const k = s.t / s.life, e = 1 - Math.pow(1 - k, 3);
      ctx.strokeStyle = s.c; ctx.lineWidth = s.w * (1 - k) + 0.5; ctx.globalAlpha = 1 - k * k;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r * e, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.lineCap = 'round';
    for (const r of this.rockets) if (r.t > 0) {
      const at = (t: number) => { const k = clamp(t / RISE, 0, 1); return r.from + (r.y - r.from) * (1 - (1 - k) * (1 - k)); };
      for (const [c, w] of [[PAL.ink, 11], [r.c, 5]] as const) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(r.x, at(r.t)); ctx.lineTo(r.x, at(r.t - 0.09)); ctx.stroke(); }
    }
    for (const p of this.parts) {
      const k = p.t / p.life;
      if (p.k === 'hat') { drawHat(ctx, p.x, p.y, p.rot, 1, p.hat); continue; }
      if (p.k === 'spark') {
        // a streak that shortens as it slows
        const l = 0.07 + 0.03 * (1 - k); ctx.strokeStyle = p.c; ctx.lineWidth = p.s * (1 - k * 0.7); ctx.globalAlpha = k > 0.6 ? (1 - k) / 0.4 : 1;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * l, p.y - p.vy * l); ctx.stroke(); ctx.globalAlpha = 1; continue;
      }
      if (p.k === 'ticket') { ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; drawTicket(ctx, p.x, p.y, p.rot, 1); ctx.globalAlpha = 1; continue; }
      ctx.fillStyle = p.c;
      ctx.save(); ctx.translate(p.x, p.y);
      if (p.k === 'conf') { ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.rot * 1.7)); ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s / 1.5); }
      else if (p.k === 'puff') { ctx.globalAlpha = (1 - k) * 0.8; ctx.beginPath(); ctx.arc(0, 0, p.s * (0.6 + k * 0.8), 0, TAU); ctx.fill(); }
      else if (p.k === 'flame') {
        const s = p.s * (1 - k), sway = Math.sin(p.rot + k * 7) * s * 0.5;
        ctx.beginPath(); ctx.moveTo(sway, -s * 2.1); ctx.quadraticCurveTo(s * 1.1, -s * 0.5, s * 0.75, s * 0.3); ctx.arc(0, s * 0.2, s * 0.75, 0.1, Math.PI - 0.1); ctx.quadraticCurveTo(-s * 1.1, -s * 0.5, sway, -s * 2.1);
        ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.5; ctx.stroke(); ctx.fill();
      } else if (p.k === 'note') {
        ctx.rotate(Math.sin(p.t * 6 + p.rot) * 0.3); ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
        for (const [c, w] of [[PAL.ink, 5], [p.c, 0]] as const) {
          ctx.strokeStyle = ctx.fillStyle = c; ctx.lineWidth = w + 3;
          ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(5, -19); ctx.quadraticCurveTo(12, -17, 13, -9); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(0, 1, 6, 4.5, -0.3, 0, TAU); if (w) ctx.stroke(); ctx.fill();
        }
      } else if (p.k === 'rose') {
        ctx.rotate(p.rot); ctx.globalAlpha = k > 0.8 ? (1 - k) / 0.2 : 1;
        for (const [c, w] of [[PAL.ink, 8], [PAL.mint, 3.5]] as const) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(0, 25); ctx.moveTo(0, 15); ctx.lineTo(7, 10); ctx.stroke(); }
        ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(1, 0, 4.5, 0, 4.4); ctx.stroke();
      }
      else if (p.k === 'streak') { ctx.rotate(Math.atan2(p.vy, p.vx)); ctx.globalAlpha = 1 - k; ctx.fillRect(-p.s * 2, -2.5, p.s * 4 * (1 - k), 5); }
      else {
        ctx.rotate(p.rot); const s = p.s * (1 - k);
        ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.45 : s; ctx.lineTo(Math.cos((i / 10) * TAU) * r, Math.sin((i / 10) * TAU) * r); }
        ctx.closePath(); ctx.fill(); ctx.strokeStyle = PAL.ink; ctx.lineWidth = 2.5; ctx.stroke();
      }
      ctx.restore();
    }
  }
  text(ctx: CanvasRenderingContext2D, scaleUp: number) {
    this.zoom = scaleUp;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const l of this.labels) {
      const k = l.t / l.life, pop = k < 0.12 ? 0.4 + (k / 0.12) * 0.85 : k < 0.2 ? 1.25 - ((k - 0.12) / 0.08) * 0.25 : 1;
      const size = l.size * scaleUp;
      ctx.save(); ctx.translate(l.x, l.y - k * 46); ctx.scale(pop, pop); ctx.rotate(-0.04);
      ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
      ctx.font = l.size >= 30 ? `${size}px Ultra, serif` : `800 ${size}px "Barlow Condensed", sans-serif`;
      ctx.strokeStyle = PAL.ink; ctx.lineWidth = size * 0.26; ctx.strokeText(l.s, 0, size * 0.06); ctx.strokeText(l.s, 0, 0);
      ctx.fillStyle = l.c; ctx.fillText(l.s, 0, 0);
      ctx.restore();
    }
  }
}
