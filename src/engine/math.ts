export interface Pt { x: number; y: number }
export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const wrap = (a: number) => {
  a = (a + Math.PI) % TAU;
  return (a < 0 ? a + TAU : a) - Math.PI;
};
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

export type Rng = () => number;
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function pickWeighted<T>(rng: Rng, items: [T, number][]): T {
  let total = 0;
  for (const i of items) total += i[1];
  let r = rng() * total;
  for (const [v, w] of items) if ((r -= w) <= 0) return v;
  return items[items.length - 1][0];
}

/** Intersection of segments a-b and c-d, or null. */
export function segHit(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
  const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: a.x + rx * t, y: a.y + ry * t } : null;
}
export function distToSeg(px: number, py: number, a: Pt, b: Pt) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l = dx * dx + dy * dy;
  const t = l ? clamp(((px - a.x) * dx + (py - a.y) * dy) / l, 0, 1) : 0;
  return Math.hypot(px - a.x - dx * t, py - a.y - dy * t);
}
export function inPoly(x: number, y: number, p: Pt[]) {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
export function polyInfo(p: Pt[]) {
  let area = 0, cx = 0, cy = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const k = p[j].x * p[i].y - p[i].x * p[j].y;
    area += k; cx += (p[j].x + p[i].x) * k; cy += (p[j].y + p[i].y) * k;
  }
  area /= 2;
  if (Math.abs(area) < 1) return { area: 0, cx: p[0].x, cy: p[0].y, round: 0, radius: 0 };
  cx /= 6 * area; cy /= 6 * area;
  let lo = Infinity, hi = 0, sum = 0;
  for (const q of p) {
    const d = Math.hypot(q.x - cx, q.y - cy);
    lo = Math.min(lo, d); hi = Math.max(hi, d); sum += d;
  }
  return { area: Math.abs(area), cx, cy, round: hi ? lo / hi : 0, radius: sum / p.length };
}
export function circlePoly(x: number, y: number, r: number, n = 28): Pt[] {
  return Array.from({ length: n }, (_, i) => ({ x: x + Math.cos((i / n) * TAU) * r, y: y + Math.sin((i / n) * TAU) * r }));
}
