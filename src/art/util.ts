// Shared drawing primitives: flat fill + ink outline, one shade shape, one highlight.
import { PAL } from '../content';

export type C = CanvasRenderingContext2D;
export const INK: string = PAL.ink;
export const TAU = Math.PI * 2;
export const { sin, cos, abs, min, max, PI, floor, atan2, hypot, sqrt, pow, ceil } = Math;

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const outBack = (t: number) => { t = clamp(t) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };

export function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---- colour ----
const mixCache = new Map<string, string>();
const hex = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
/** Mix two #rrggbb colours; memoised and quantised to 1/16. */
export function mix(a: string, b: string, t: number): string {
  const q = Math.round(clamp(t) * 16);
  if (q === 0 || a.length !== 7 || a[0] !== '#') return a;
  const k = a + b + q;
  let r = mixCache.get(k);
  if (!r) {
    const A = hex(a), B = hex(b);
    r = '#' + A.map((v, i) => Math.round(v + (B[i] - v) * q / 16).toString(16).padStart(2, '0')).join('');
    mixCache.set(k, r);
  }
  return r;
}
export const dk = (c: string, t = 0.28) => mix(c, '#2a1050', t);
export const lt = (c: string, t = 0.45) => mix(c, '#fff8e4', t);

// Global tint: every colour drawn through the helpers is mixed towards tintTo (hit flash, silhouettes).
let tintAmt = 0, tintTo = '#ffffff', tintInk = false;
export function setTint(amt = 0, to = '#ffffff', ink = false) { tintAmt = clamp(amt); tintTo = to; tintInk = ink; }
export const col = (c: string) => (tintAmt > 0.03 ? mix(c, tintTo, tintAmt) : c);
const inkc = () => (tintInk ? tintTo : INK);

// ---- paths ----
const paths = new Map<string, Path2D>();
export function P(d: string): Path2D { let p = paths.get(d); if (!p) { p = new Path2D(d); paths.set(d, p); } return p; }

/** filled + inked svg path */
export function sh(c: C, d: string, fill: string, lw = 4) {
  const p = P(d); c.fillStyle = col(fill); c.fill(p);
  if (lw) { c.lineWidth = lw; c.strokeStyle = inkc(); c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(p); }
}
/** form with shade and highlight paths tucked under the outline */
export function form(c: C, d: string, fill: string, shade?: string, hi?: string, lw = 4) {
  c.fillStyle = col(fill); c.fill(P(d));
  if (shade) { c.fillStyle = col(dk(fill)); c.fill(P(shade)); }
  if (hi) { c.fillStyle = col(lt(fill)); c.fill(P(hi)); }
  if (lw) ln(c, d, INK, lw);
}
export function ln(c: C, d: string, color = INK, lw = 3) {
  c.lineWidth = lw; c.strokeStyle = color === INK ? inkc() : col(color); c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(P(d));
}
export function E(c: C, x: number, y: number, rx: number, ry: number, fill: string, lw = 4, rot = 0) {
  c.beginPath(); c.ellipse(x, y, max(0, rx), max(0, ry), rot, 0, TAU); c.fillStyle = col(fill); c.fill();
  if (lw) { c.lineWidth = lw; c.strokeStyle = inkc(); c.stroke(); }
}
/** ellipse with a crescent of shade lower-left and a highlight blob upper-right (light from upper right after flip is fine) */
export function ball(c: C, x: number, y: number, rx: number, ry: number, fill: string, lw = 4, hi = true) {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fillStyle = col(fill); c.fill();
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0.2, PI + 0.05); c.quadraticCurveTo(x - rx * 0.42, y + ry * 0.98, x + rx * 0.98, y + ry * 0.2);
  c.fillStyle = col(dk(fill, hi ? 0.28 : 0.2)); c.fill();
  if (hi) { c.beginPath(); c.ellipse(x + rx * 0.38, y - ry * 0.52, rx * 0.26, ry * 0.15, 0.5, 0, TAU); c.fillStyle = col(lt(fill, 0.6)); c.fill(); }
  if (lw) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.lineWidth = lw; c.strokeStyle = inkc(); c.stroke(); }
}
/** inked tube: quadratic bend from a to b through control point */
export function limb(c: C, x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, w: number, fill: string, lw = 3.5) {
  c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(cx, cy, x2, y2); c.lineCap = 'round'; c.lineJoin = 'round';
  c.lineWidth = w + lw * 2; c.strokeStyle = inkc(); c.stroke();
  c.lineWidth = w; c.strokeStyle = col(fill); c.stroke();
}
/** two-bone jointed limb */
export function leg(c: C, hx: number, hy: number, fx: number, fy: number, l1: number, l2: number, dir: number, w: number, fill: string, lw = 3) {
  const dx = fx - hx, dy = fy - hy, d = min(hypot(dx, dy), l1 + l2 - 0.01) || 0.01;
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), b = atan2(dy, dx) - a * dir;
  const kx = hx + cos(b) * l1, ky = hy + sin(b) * l1;
  c.beginPath(); c.moveTo(hx, hy); c.lineTo(kx, ky); c.lineTo(fx, fy); c.lineCap = 'round'; c.lineJoin = 'round';
  c.lineWidth = w + lw * 2; c.strokeStyle = inkc(); c.stroke(); c.lineWidth = w; c.strokeStyle = col(fill); c.stroke();
}
/** tapered tube through points [x,y,...] */
export function tube(c: C, p: number[], w0: number, w1: number, fill: string, lw = 5) {
  const n = p.length / 2, L: number[] = [], R: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = max(0, i - 1), b = min(n - 1, i + 1), dx = p[b * 2] - p[a * 2], dy = p[b * 2 + 1] - p[a * 2 + 1], l = hypot(dx, dy) || 1;
    const w = lerp(w0, w1, i / (n - 1)) / 2;
    L.push(p[i * 2] - dy / l * w, p[i * 2 + 1] + dx / l * w); R.push(p[i * 2] + dy / l * w, p[i * 2 + 1] - dx / l * w);
  }
  c.beginPath(); c.moveTo(L[0], L[1]);
  for (let i = 1; i < n; i++) c.lineTo(L[i * 2], L[i * 2 + 1]);
  const ex = p[n * 2 - 2], ey = p[n * 2 - 1], a0 = atan2(L[n * 2 - 1] - ey, L[n * 2 - 2] - ex);
  c.arc(ex, ey, w1 / 2, a0, a0 - PI, true);
  for (let i = n - 1; i >= 0; i--) c.lineTo(R[i * 2], R[i * 2 + 1]);
  c.fillStyle = col(fill); c.fill(); c.lineWidth = lw; c.strokeStyle = inkc(); c.lineJoin = 'round'; c.stroke();
}
export function quad(p: number[], n = 10): number[] { // sample cubic bezier
  const o: number[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t; o.push(a * p[0] + b * p[2] + d * p[4] + e * p[6], a * p[1] + b * p[3] + d * p[5] + e * p[7]); }
  return o;
}
export function starPath(c: C, x: number, y: number, r: number, n = 5, inner = 0.45, rot = -PI / 2) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = rot + i * PI / n, q = i & 1 ? r * inner : r; c.lineTo(x + cos(a) * q, y + sin(a) * q); }
  c.closePath();
}
export function star(c: C, x: number, y: number, r: number, fill: string, lw = 3, n = 5, inner = 0.45, rot = -PI / 2) {
  starPath(c, x, y, r, n, inner, rot); c.fillStyle = col(fill); c.fill();
  if (lw) { c.lineWidth = lw; c.strokeStyle = inkc(); c.lineJoin = 'round'; c.stroke(); }
}
export function shadow(c: C, x: number, y: number, rx: number, ry: number, a = 0.34) {
  const g = c.globalAlpha; c.globalAlpha = g * a; c.fillStyle = INK; c.beginPath(); c.ellipse(x, y, max(0, rx), max(0, ry), 0, 0, TAU); c.fill(); c.globalAlpha = g;
}

export type Mood = 'open' | 'narrow' | 'dizzy' | 'wide';
/** Googly eye. lx,ly look direction -1..1; brow angles the lid (positive = angry towards +x side) */
export function eye(c: C, x: number, y: number, r: number, lx: number, ly: number, mood: Mood = 'open', blink = false, brow = 0.35, lid: string = PAL.cream) {
  if (blink && mood === 'open') { c.beginPath(); c.arc(x, y - r * 0.2, r * 0.9, 0.25, PI - 0.25); c.lineWidth = r * 0.55; c.strokeStyle = inkc(); c.lineCap = 'round'; c.stroke(); return; }
  E(c, x, y, r, r, '#ffffff', max(1.6, r * 0.42));
  if (mood === 'dizzy') {
    const q = r * 0.5; c.beginPath(); c.moveTo(x - q, y - q); c.lineTo(x + q, y + q); c.moveTo(x + q, y - q); c.lineTo(x - q, y + q);
    c.lineWidth = r * 0.36; c.strokeStyle = inkc(); c.lineCap = 'round'; c.stroke(); return;
  }
  const pr = r * (mood === 'wide' ? 0.34 : 0.54), k = r - pr * 0.95;
  E(c, x + lx * k, y + ly * k, pr, pr, INK, 0);
  if (pr > 1.7) E(c, x + lx * k + pr * 0.35, y + ly * k - pr * 0.35, pr * 0.32, pr * 0.32, '#ffffff', 0);
  if (mood === 'narrow') { // heavy angled lid
    c.beginPath(); c.arc(x, y, r * 1.02, PI + brow, TAU + brow); c.closePath(); c.fillStyle = col(lid); c.fill();
    c.lineWidth = max(1.6, r * 0.42); c.strokeStyle = inkc(); c.lineJoin = 'round'; c.stroke();
  }
}

/** smoothed per-object state, so flips turn rather than snap */
export interface Soft { want: number; flip: number; rot: number; bend: number; bv: number; pvx: number; time: number; wx: number }
const softs = new WeakMap<object, Soft>();
export function soft(o: object, dir: number, time: number, hold = false): { s: Soft; dt: number } {
  let s = softs.get(o); const want = hold && s ? (s.want) : dir < 0 ? -1 : 1;
  if (!s) { s = { want, flip: want, rot: 0, bend: 0, bv: 0, pvx: 0, time, wx: 1 }; softs.set(o, s); }
  const dt = clamp(time - s.time, 0, 0.05); s.time = time; s.want = want;
  s.flip += clamp(want - s.flip, -dt * 14, dt * 14);
  return { s, dt };
}
export const flipScale = (f: number) => (abs(f) < 0.25 ? (f < 0 ? -0.25 : 0.25) : f);
