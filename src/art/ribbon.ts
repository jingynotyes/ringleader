import { PAL } from '../content';
import { type C, INK, clamp, floor, hypot, lt, max, min, mix, sin } from './util';

const BAND = 36;
/** pts oldest -> newest. Bands are anchored by arc length + opts.phase so they stay put as the tail is eaten. */
export function drawRibbon(ctx: C, pts: { x: number; y: number }[], colors: string[], opts: { width: number; time: number; hot: number; alpha?: number; phase?: number }): void {
  const n = pts.length; if (n < 2) return;
  const w = opts.width, hot = clamp(opts.hot), phase = opts.phase ?? 0, nc = colors.length;
  ctx.save();
  ctx.globalAlpha *= opts.alpha ?? 1;
  const ga = ctx.globalAlpha;
  ctx.lineJoin = 'round'; ctx.lineCap = 'butt';

  // --- tail polygon (first ~tailLen units), swallowtail notch
  const tailLen = w * 3.2;
  let acc = 0, ti = 1;
  for (; ti < n; ti++) { acc += hypot(pts[ti].x - pts[ti - 1].x, pts[ti].y - pts[ti - 1].y); if (acc >= tailLen) break; }
  ti = min(ti, n - 1);
  const tl = max(acc, 1);
  const tail = new Path2D();
  const L: number[] = [], R: number[] = [];
  let s = 0;
  for (let i = 0; i <= ti; i++) {
    if (i) s += hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    const a = pts[max(0, i - 1)], b = pts[min(n - 1, i + 1)], d = hypot(b.x - a.x, b.y - a.y) || 1;
    const hw = w * 0.5 * (0.55 + 0.45 * min(1, s / tl)), nx = -(b.y - a.y) / d * hw, ny = (b.x - a.x) / d * hw;
    L.push(pts[i].x + nx, pts[i].y + ny); R.push(pts[i].x - nx, pts[i].y - ny);
  }
  const d0 = hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1, ux = (pts[0].x - pts[1].x) / d0, uy = (pts[0].y - pts[1].y) / d0;
  const flap = sin(opts.time * 7) * w * 0.12;
  tail.moveTo(L[ti * 2], L[ti * 2 + 1]);
  for (let i = ti - 1; i >= 0; i--) tail.lineTo(L[i * 2], L[i * 2 + 1]);
  const nx0 = uy, ny0 = -ux, fl = w * 0.2;
  tail.lineTo(L[0] + ux * w * 0.95 + nx0 * (fl + flap), L[1] + uy * w * 0.95 + ny0 * (fl + flap));
  tail.lineTo(pts[0].x + ux * w * 0.15, pts[0].y + uy * w * 0.15);
  tail.lineTo(R[0] + ux * w * 0.95 - nx0 * (fl - flap), R[1] + uy * w * 0.95 - ny0 * (fl - flap));
  for (let i = 0; i <= ti; i++) tail.lineTo(R[i * 2], R[i * 2 + 1]);
  tail.closePath();

  // --- body path and colour bands
  const body = new Path2D();
  body.moveTo(pts[ti].x, pts[ti].y);
  for (let i = ti + 1; i < n; i++) body.lineTo(pts[i].x, pts[i].y);
  const bands: Path2D[] = colors.map(() => new Path2D());
  const shine = new Path2D();
  const color = (d: number) => ((floor(d / BAND) % nc) + nc) % nc;
  let dist = phase + acc, last = -1;
  for (let i = ti + 1; i < n; i++) {
    let ax = pts[i - 1].x, ay = pts[i - 1].y; const bx = pts[i].x, by = pts[i].y;
    let seg = hypot(bx - ax, by - ay); if (seg < 0.001) continue;
    const vx = (bx - ax) / seg, vy = (by - ay) / seg;
    while (seg > 0) {
      const k = color(dist + 0.0001), rem = min(seg, BAND - (((dist + 0.0001) % BAND) + BAND) % BAND + 0.0001);
      const ex = ax + vx * rem, ey = ay + vy * rem;
      if (k !== last) { bands[k].moveTo(ax, ay); shine.moveTo(ax + vx * 5, ay + vy * 5); last = k; }
      bands[k].lineTo(ex, ey);
      const u = (dist % BAND) / BAND; if (u > 0.12 && u < 0.62) shine.lineTo(ex, ey);
      ax = ex; ay = ey; dist += rem; seg -= rem;
      if (nc === 1) last = k;
    }
  }

  // shadow on the boards
  ctx.save(); ctx.translate(2, 6); ctx.globalAlpha = ga * 0.26; ctx.strokeStyle = ctx.fillStyle = INK; ctx.lineWidth = w + 3; ctx.stroke(body); ctx.fill(tail); ctx.restore();
  // hot rim, then ink
  if (hot > 0.02) { ctx.globalAlpha = ga * hot * (0.75 + 0.25 * sin(opts.time * 22)); ctx.strokeStyle = PAL.butter; ctx.lineWidth = w + 7 + hot * 7; ctx.stroke(body); ctx.lineWidth = 14; ctx.stroke(tail); ctx.globalAlpha = ga; }
  ctx.strokeStyle = INK; ctx.lineWidth = w + 7; ctx.stroke(body); ctx.lineWidth = 7; ctx.stroke(tail);
  const brighten = (c: string) => (hot > 0.02 ? mix(c, '#fff8e0', hot * 0.55) : c);
  ctx.fillStyle = brighten(colors[color(phase + acc * .5)]); ctx.fill(tail);
  ctx.lineWidth = w;
  for (let k = 0; k < nc; k++) { ctx.strokeStyle = brighten(colors[k]); ctx.stroke(bands[k]); }
  // satin shine
  ctx.translate(-w * 0.06, -w * 0.17); ctx.globalAlpha = ga * (0.5 + 0.4 * hot); ctx.strokeStyle = lt('#ffffff'); ctx.lineWidth = w * 0.2; ctx.lineCap = 'round'; ctx.stroke(shine);
  ctx.restore();
}
