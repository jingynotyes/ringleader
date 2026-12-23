// Worlds other than the Big Top: the pier, the frozen lake and the garden. The still picture of each is baked once;
// only water, snow, fireflies and lights move.
import type { PlaceId } from '../types';
import { PAL } from '../content';
import type { Duck, Lamp } from '../engine/errand';
import { type C, E, INK, PI, TAU, abs, ball, ceil, clamp, cos, dk, eye, floor, form, hypot, limb, ln, lt, max, min, mix, rng, sh, shadow, sin, sqrt, star } from './util';

export interface PlaceOpts { rx: number; ry: number; time: number; excite: number; viewW: number; viewH: number }
interface Bake { id: PlaceId; rx: number; ry: number; vw: number; vh: number; scale: number; cv: HTMLCanvasElement }
let bake: Bake | null = null;
export function resetPlace() { if (bake) bake.cv.width = bake.cv.height = 0; bake = null; }

const ring = (c: C, rx: number, ry: number, w: number, k: string, y = 0) => { c.beginPath(); c.ellipse(0, y, rx, ry, 0, 0, TAU); c.lineWidth = w; c.strokeStyle = k; c.stroke(); };
/** Points evenly along the edge of the stage. */
function edge(rx: number, ry: number, gap: number): [x: number, y: number, a: number][] {
  const M = 720, out: [number, number, number][] = []; let l = 0, next = 0;
  const L = PI * (3 * (rx + ry) - sqrt((3 * rx + ry) * (rx + 3 * ry))), step = L / max(8, Math.round(L / gap));
  for (let i = 0; i < M; i++) { const a = i / M * TAU, b = (i + 1) / M * TAU; if (l >= next - .01 && next < L - step * .4) { out.push([cos(a) * rx, sin(a) * ry, a]); next += step; } l += hypot((cos(b) - cos(a)) * rx, (sin(b) - sin(a)) * ry); }
  return out;
}
/** Somewhere off the stage but still in the picture, nearer the back first. */
function scatter(o: { rx: number; ry: number }, W: number, H: number, n: number, pad: number, seed: number): [number, number, number][] {
  const r = rng(seed), out: [number, number, number][] = [];
  for (let i = 0; i < n * 14 && out.length < n; i++) { const x = (r() - .5) * W, y = (r() - .5) * H; if (hypot(x / (o.rx + pad), y / (o.ry + pad)) > 1) out.push([x, y, r()]); }
  return out.sort((a, b) => a[1] - b[1]);
}

// ---------------------------------------------------------------- the pier
function lantern(c: C, x: number, y: number, s: number, glass: string = PAL.butter) {
  c.save(); c.translate(x, y); c.scale(s, s); c.globalAlpha = .16; E(c, 0, -52, 46, 46, glass, 0); c.globalAlpha = 1;
  sh(c, 'M-4 0 L-3 -40 L3 -40 L4 0Z', '#4a3550', 3); sh(c, 'M-9 -40 L-7 -60 L7 -60 L9 -40Z', glass, 3.4); sh(c, 'M-12 -59 L0 -70 L12 -59Z', PAL.rust, 3.4); c.restore();
}
function harbour(c: C, rx: number, ry: number, W: number, H: number) {
  const r = rng(41), SEA = '#173a5e';
  c.fillStyle = SEA; c.fillRect(-W / 2, -H / 2, W, H);
  // moon on the water
  c.fillStyle = mix(SEA, PAL.butter, .35); for (let i = 0; i < 16; i++) { const y = -H / 2 + i * H / 16, w = 26 + r() * 60; c.beginPath(); c.ellipse(-rx * .82 + (r() - .5) * 30, y, w, 4, 0, 0, TAU); c.fill(); }
  c.lineCap = 'round'; c.lineWidth = 5;
  for (let i = 0; i < W * H / 5200; i++) { const x = (r() - .5) * W, y = (r() - .5) * H, w = 12 + r() * 26; c.strokeStyle = r() < .5 ? '#21507a' : '#102b49'; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w / 2, y - 8, x, y); c.quadraticCurveTo(x + w / 2, y + 8, x + w, y); c.stroke(); }
  // the ferry, tied up behind the pier
  c.save(); c.translate(rx * .3, -ry - 24); c.scale(1.25, 1.25);
  sh(c, 'M-230 6 L-196 60 L190 60 L236 -8Z', '#b82a26', 5); sh(c, 'M-226 10 L-236 -10 L240 -20 L234 2Z', PAL.cream, 5);
  sh(c, 'M-150 -12 L-150 -62 L120 -66 L132 -16Z', '#f0dcb8', 5); sh(c, 'M-90 -62 L-90 -100 L60 -102 L66 -66Z', '#f0dcb8', 5);
  for (let i = 0; i < 9; i++) { E(c, -130 + i * 29, -38, 8, 8, PAL.butter, 4); } for (let i = 0; i < 5; i++) sh(c, `M${-78 + i * 28} -74 l16 0 l0 -16 l-16 0Z`, PAL.butter, 3.4);
  for (const x of [-46, 14]) { sh(c, `M${x} -100 l6 -62 l30 0 l2 61Z`, PAL.tomato, 5); sh(c, `M${x + 4.500} -140 l33 0 l.6 -14 l-31.800 0Z`, PAL.cream, 3.4); } c.restore();
  // a lighthouse and small boats
  c.save(); c.translate(-rx - 34, -ry * .66); c.scale(1.1, 1.1); E(c, 0, 14, 58, 20, '#3d4470', 5); sh(c, 'M-24 12 L-15 -110 L15 -110 L24 12Z', PAL.cream, 5); sh(c, 'M-22 -14 L-19 -46 L19 -46 L22 -14Z M-17 -76 L-15 -100 L15 -100 L17 -76Z', PAL.tomato, 4); sh(c, 'M-14 -110 L-12 -134 L12 -134 L14 -110Z', PAL.butter, 4); sh(c, 'M-18 -133 L0 -152 L18 -133Z', PAL.rust, 4); c.restore();
  for (const [x, y, k, col] of [[-rx - 10, ry * .82, 1, PAL.mint], [rx + 4, ry * .9, -1, PAL.mustard]] as const) { c.save(); c.translate(x, y); c.scale(k, 1); ln(c, 'M0 0 L0 -84', INK, 8); ln(c, 'M0 0 L0 -84', '#8a5a34', 3); sh(c, 'M5 -80 L5 -12 L46 -12Z', PAL.cream, 4); sh(c, 'M-46 -8 L-34 18 L32 18 L48 -8Z', col, 5); c.restore(); }
  // the pier: piles, boards, rope
  const W1 = '#a86a3d', P = edge(rx + 14, ry + 14, 64);
  for (const [x, y, a] of P) if (sin(a) > -.1) sh(c, `M${floor(x) - 9} ${floor(y)} l0 46 q9 6 18 0 l0 -46Z`, '#5b3a36', 4);
  c.beginPath(); c.ellipse(0, 12, rx + 20, ry + 20, 0, 0, TAU); c.fillStyle = '#5f3b34'; c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
  c.beginPath(); c.ellipse(0, 0, rx + 20, ry + 20, 0, 0, TAU); c.fillStyle = W1; c.fill(); c.stroke();
  c.save(); c.beginPath(); c.ellipse(0, 0, rx + 17, ry + 17, 0, 0, TAU); c.clip();
  const B = 44; for (let y = -ry - 40, i = 0; y < ry + 40; y += B, i++) {
    let x = -rx - 60 - r() * 160; while (x < rx + 40) { const w = 190 + r() * 170; c.fillStyle = mix(W1, r() < .5 ? '#7d4a35' : '#c98a4f', r() * .5); c.fillRect(x, y, w, B); c.lineWidth = 3.4; c.strokeStyle = '#6a4030'; c.strokeRect(x, y, w, B); c.fillStyle = '#6a4030'; for (const u of [10, w - 10]) for (const v of [10, B - 10]) { c.beginPath(); c.arc(x + u, y + v, 2.6, 0, TAU); c.fill(); }
      c.lineWidth = 2; c.globalAlpha = .4; c.beginPath(); for (let k = 0; k < 2; k++) { const gy = y + 10 + r() * (B - 20), gx = x + 24 + r() * w * .3; c.moveTo(gx, gy); c.quadraticCurveTo(gx + w * .2, gy + (r() - .5) * 9, gx + w * (.3 + r() * .2), gy); } c.stroke(); c.globalAlpha = 1; x += w; }
  }
  // a painted anchor, worn by feet
  c.globalAlpha = .34; c.strokeStyle = PAL.cream; c.lineWidth = 15; c.beginPath(); c.moveTo(0, -70); c.lineTo(0, 92); c.moveTo(-44, -34); c.lineTo(44, -34); c.moveTo(-88, 26); c.quadraticCurveTo(-70, 92, 0, 94); c.quadraticCurveTo(70, 92, 88, 26); c.stroke(); c.beginPath(); c.arc(0, -90, 20, 0, TAU); c.stroke(); c.lineWidth = 7; ring(c, 170, 142, 7, PAL.cream); c.globalAlpha = 1;
  ring(c, rx + 4, ry + 4, 22, 'rgba(26,18,48,.22)', -4); c.restore();
  for (const [i, [x, y]] of P.entries()) { const [nx, ny] = P[(i + 1) % P.length]; for (const [w, k] of [[10, INK], [5, '#e6c48c']] as const) { c.beginPath(); c.moveTo(x, y - 24); c.quadraticCurveTo((x + nx) / 2, (y + ny) / 2 - 8, nx, ny - 24); c.lineWidth = w; c.strokeStyle = k; c.stroke(); } }
  for (const [i, [x, y]] of P.entries()) { sh(c, `M${Math.round(x) - 8} ${Math.round(y) + 4} l0 -34 l16 0 l0 34Z`, i & 1 ? PAL.cream : PAL.tomato, 4); if (i % 6 === 0) lantern(c, x, y - 26, .8); }
}

// ---------------------------------------------------------------- the lake
function pine(c: C, x: number, y: number, s: number) {
  c.save(); c.translate(x, y); c.scale(s, s); shadow(c, 6, 2, 40, 12, .25); sh(c, 'M-6 0 L-5 -22 L5 -22 L6 0Z', '#6b4634', 4); const G = '#2f6b66';
  for (const [w, b, t] of [[40, -14, -70], [32, -48, -98], [22, -80, -124]]) { form(c, `M${-w} ${b} L0 ${t} L${w} ${b} Q0 ${b + 13} ${-w} ${b}Z`, G, `M${-w} ${b} L0 ${t} L${-w * .2} ${b + 5}Z`, undefined, 4); sh(c, `M${-w * .42} ${b + (t - b) * .58} L0 ${t} L${w * .42} ${b + (t - b) * .58} Q${w * .2} ${b + (t - b) * .44} 0 ${b + (t - b) * .56} Q${-w * .2} ${b + (t - b) * .44} ${-w * .42} ${b + (t - b) * .58}Z`, '#f4fbff', 3); } c.restore();
}
function lake(c: C, rx: number, ry: number, W: number, H: number) {
  const r = rng(23), SNOW = '#c3d6ee', ICE = '#3f8fae';
  c.fillStyle = SNOW; c.fillRect(-W / 2, -H / 2, W, H);
  for (let i = 0; i < W * H / 16000; i++) { const x = (r() - .5) * W, y = (r() - .5) * H; c.fillStyle = r() < .5 ? '#d9e8f7' : '#a9c1e0'; c.beginPath(); c.ellipse(x, y, 40 + r() * 80, 9 + r() * 15, 0, 0, TAU); c.fill(); }
  // a cabin with somebody in
  c.save(); c.translate(-rx * .74, -ry - 6); c.scale(1.25, 1.25); sh(c, 'M-52 0 L-52 -48 L52 -48 L52 0Z', '#8a4f38', 5); for (const y of [-36, -24, -12]) ln(c, `M-52 ${y} L52 ${y}`, '#5f3530', 2.6); sh(c, 'M-34 -14 L-34 -36 L-10 -36 L-10 -14Z', PAL.butter, 4); sh(c, 'M12 0 L12 -34 L34 -34 L34 0Z', PAL.rust, 4); sh(c, 'M22 -84 L22 -112 L38 -112 L38 -72Z', '#6a6488', 4); sh(c, 'M-68 -44 L0 -98 L68 -44 Q52 -36 40 -44 Q20 -34 0 -44 Q-24 -34 -40 -44 Q-56 -36 -68 -44Z', '#f4fbff', 5); c.restore();
  const trees = scatter({ rx, ry }, W, H, 30, 58, 8); for (const [x, y, k] of trees) if (abs(x + rx * .74) > 110 || y > 0) pine(c, x, y + 30, .62 + k * .5);
  // bank, then ice
  c.beginPath(); for (const [i, [x, y, a]] of edge(rx + 16, ry + 16, 46).entries()) { c.moveTo(x, y); c.ellipse(x, y + 3, 34 + (i * 7) % 11, 22 + (i * 5) % 8, a, 0, TAU); } c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#f4fbff'; c.fill();
  c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU); c.fillStyle = ICE; c.fill();
  c.save(); c.clip(); ring(c, rx, ry, 44, dk(ICE, .3)); ring(c, rx - 4, ry - 4, 16, dk(ICE, .5), -4);
  for (let i = 0; i < 26; i++) { const x = (r() - .5) * rx * 2, y = (r() - .5) * ry * 2, w = 60 + r() * 150; c.save(); c.translate(x, y); c.rotate(-.5); c.globalAlpha = .13; c.fillStyle = '#dff6ff'; c.beginPath(); c.moveTo(-w, 0); c.lineTo(w, 0); c.lineTo(w - 22, 13 + r() * 16); c.lineTo(-w - 22, 13); c.closePath(); c.fill(); c.restore(); }
  c.strokeStyle = '#cfeefa'; c.lineCap = 'round'; // skate marks, and cracks nobody has mentioned
  for (let i = 0; i < 46; i++) { const a = r() * TAU, k = 40 + r() * 150, x = (r() - .5) * rx * 1.8, y = (r() - .5) * ry * 1.8, b = r() * TAU; c.globalAlpha = .2 + r() * .2; c.lineWidth = 2.4; c.beginPath(); c.arc(x + cos(a) * k, y + sin(a) * k, k, b, b + .4 + r() * 1.3); c.stroke(); }
  c.globalAlpha = .75; for (let i = 0; i < 7; i++) { let x = (r() - .5) * rx * 1.7, y = (r() - .5) * ry * 1.7, a = r() * TAU; c.lineWidth = 3.4; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { a += (r() - .5) * 1.5; const l = 16 + r() * 30; if (r() < .5) { c.moveTo(x, y); c.lineTo(x + cos(a + 1.1) * l * .6, y + sin(a + 1.1) * l * .6); c.moveTo(x, y); } x += cos(a) * l; y += sin(a) * l; c.lineTo(x, y); } c.stroke(); }
  c.globalAlpha = .5; for (let i = 0; i < 9; i++) { const [x, y] = [(r() - .5) * rx * 1.6, (r() - .5) * ry * 1.6]; for (let k = 0; k < 4; k++) E(c, x + k * 11 - 14, y + sin(k * 2.2) * 6, 3 + k, 2.4 + k * .8, '#8fd0e6', 0); } // bubbles
  c.restore(); c.globalAlpha = 1; ring(c, rx, ry, 5, INK);
}

// ---------------------------------------------------------------- the garden
function hedge(c: C, x: number, y: number, s: number, k: number) {
  const G = mix('#2d6a55', '#1d4a4a', k); c.save(); c.translate(x, y); c.scale(s, s); E(c, 0, 0, 30, 22, INK, 0); for (const [q, w, u] of [[-13, -4, 17], [12, -5, 17], [0, -14, 19]]) { E(c, q, w, u + 2.5, u + .5, INK, 0); } for (const [q, w, u] of [[-13, -2, 16], [12, -3, 16], [0, -12, 18]]) { E(c, q, w, u, u - 2, G, 0); E(c, q + 4, w - 6, u * .42, u * .26, lt(G, .22), 0); } c.restore();
}
function garden(c: C, rx: number, ry: number, W: number, H: number) {
  const r = rng(67), LAWN = '#2f6a58', PATH = '#8a83ac';
  c.fillStyle = '#1c3d46'; c.fillRect(-W / 2, -H / 2, W, H);
  c.lineCap = 'round'; for (let i = 0; i < W * H / 1500; i++) { const x = (r() - .5) * W, y = (r() - .5) * H; c.strokeStyle = r() < .5 ? '#28545a' : '#152f3a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - .5) * 6, y - 8); c.stroke(); }
  // what is left of the visitors, and the shapes the gardener cut
  for (const [i, [x, y, k]] of scatter({ rx, ry }, W, H, 24, 66, 15).entries()) {
    c.save(); c.translate(x, y + 24); c.scale(.8 + k * .4, .8 + k * .4);
    if (i % 3 === 0) { shadow(c, 0, 0, 30, 9); form(c, 'M-20 0 L-20 -34 Q-20 -56 0 -56 Q20 -56 20 -34 L20 0Z', '#8d8cb4', 'M-20 0 L-20 -34 Q-20 -56 0 -56 Q-10 -50 -10 0Z'); ln(c, 'M-4 -38 L10 -38 M-4 -29 L8 -29', '#5d5a86', 3); }
    else if (i % 3 === 1) { hedge(c, 0, -10, 1, .2); hedge(c, 0, -44, .72, .1); hedge(c, 0, -70, .48, 0); }
    else { shadow(c, 0, 0, 26, 8); ln(c, 'M0 0 Q4 -34 -6 -62 M0 -34 Q20 -46 24 -66 M-2 -46 Q-20 -54 -26 -76', INK, 11); ln(c, 'M0 0 Q4 -34 -6 -62 M0 -34 Q20 -46 24 -66 M-2 -46 Q-20 -54 -26 -76', '#6a5470', 4.500); }
    c.restore();
  }
  c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU); c.fillStyle = LAWN; c.fill(); c.save(); c.clip();
  c.fillStyle = mix(LAWN, '#1d4a4a', .4); for (let x = -rx; x < rx; x += 92) c.fillRect(x, -ry, 46, ry * 2); // mown stripes
  // flagstone paths
  const walk = (w: number, k: string) => { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.ellipse(0, 0, rx * .68, ry * .68, 0, 0, TAU); c.moveTo(-rx, 0); c.lineTo(rx, 0); c.moveTo(0, -ry); c.lineTo(0, ry); c.stroke(); };
  walk(66, INK); walk(58, dk(PATH, .45)); c.save(); const stone = (x: number, y: number, a: number) => { c.save(); c.translate(x, y); c.rotate(a); const w = 18 + r() * 5, h = 10 + r() * 3; c.fillStyle = mix(PATH, r() < .5 ? '#5d5a86' : '#b9b2d4', r() * .45); for (const q of [-13, 13]) { c.beginPath(); c.roundRect(-w / 2 - 2, q - h, w + 5, h * 2, 6); c.fill(); } c.restore(); };
  for (const [x, y] of edge(rx * .68, ry * .68, 29)) stone(x, y, Math.atan2(x * ry * ry, -y * rx * rx)); for (let x = -rx; x < rx; x += 29) if (abs(abs(x) - rx * .68) > 32) stone(x, 0, 0); for (let y = -ry; y < ry; y += 29) if (abs(abs(y) - ry * .68) > 32 && abs(y) > 30) stone(0, y, PI / 2); c.restore();
  // round bed in the middle
  for (let i = 0; i < 70; i++) { const a = r() * TAU, q = sqrt(r()), x = cos(a) * q * rx * .92, y = sin(a) * q * ry * .92; if (abs(x) < 46 || abs(y) < 46 || abs(hypot(x / rx, y / ry) - .68) < .1) continue; const k = [PAL.pink, PAL.cream, '#b79cf0'][i % 3]; for (let j = 0; j < 4; j++) E(c, x + cos(j * PI / 2) * 5, y + sin(j * PI / 2) * 5, 4, 4, k, 0); E(c, x, y, 3, 3, PAL.mustard, 0); }
  ring(c, rx, ry, 40, 'rgba(26,18,48,.3)'); c.restore();
  for (const [i, [x, y]] of edge(rx + 22, ry + 22, 44).sort((a, b) => a[1] - b[1]).entries()) hedge(c, x, y + 4, 1, (i * .37) % 1);
}

const PAINT: Record<PlaceId, (c: C, rx: number, ry: number, W: number, H: number) => void> = { harbour, lake, garden };
function picture(id: PlaceId, rx: number, ry: number, W: number, H: number, scale: number): HTMLCanvasElement {
  const cv = document.createElement('canvas'), s = min(scale, 4096 / max(W, H)); cv.width = ceil(W * s); cv.height = ceil(H * s);
  const c = cv.getContext('2d')!; c.scale(cv.width / W, cv.height / H); c.translate(W / 2, H / 2); c.lineJoin = c.lineCap = 'round';
  PAINT[id](c, rx, ry, W, H);
  // everything falls away at the edges, as it does in the tent
  c.save(); c.scale(W / 2, H / 2); const g = c.createRadialGradient(0, 0, .7, 0, 0, 1.4); g.addColorStop(0, 'rgba(20,13,38,0)'); g.addColorStop(1, 'rgba(16,10,32,.7)'); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
  return cv;
}

/** The whole world but the riders. Call where the Big Top would call drawArena. */
export function drawPlace(ctx: C, id: PlaceId, a: PlaceOpts): void {
  const m = ctx.getTransform(), s = clamp(hypot(m.a, m.b), .2, 3); let b = bake;
  if (!b || b.id !== id || b.rx !== a.rx || b.ry !== a.ry || a.viewW > b.vw + 1 || a.viewH > b.vh + 1 || a.viewW < b.vw * .7 || a.viewH < b.vh * .7 || s > b.scale * 1.3 || s < b.scale * .6) { resetPlace(); b = bake = { id, rx: a.rx, ry: a.ry, vw: a.viewW, vh: a.viewH, scale: s, cv: picture(id, a.rx, a.ry, a.viewW, a.viewH, s) }; }
  ctx.save(); ctx.drawImage(b.cv, -b.vw / 2, -b.vh / 2, b.vw, b.vh);
  const t = a.time, hw = a.viewW / 2, hh = a.viewH / 2, off = (x: number, y: number, p: number) => hypot(x / (a.rx + p), y / (a.ry + p)) > 1;
  if (id === 'harbour') {
    ctx.strokeStyle = '#4b86b4'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i < 60; i++) { const x = ((i * 211.7) % a.viewW) - hw, y = ((i * 97.3) % a.viewH) - hh, u = (t * .4 + i * .37) % 1; if (!off(x, y, 70) || (y < -a.ry * .7 && x > -a.rx * .3)) continue; ctx.globalAlpha = sin(u * PI) * .7; ctx.beginPath(); ctx.moveTo(x - 15, y + u * 9); ctx.quadraticCurveTo(x, y - 6 + u * 9, x + 15, y + u * 9); ctx.stroke(); }
    ctx.globalAlpha = .07; ctx.fillStyle = PAL.butter; const g = t * .5, X = -a.rx - 34, Y = -a.ry * .66 - 134; ctx.beginPath(); ctx.moveTo(X, Y); ctx.lineTo(X + cos(g) * 1900, Y + sin(g) * 1900); ctx.lineTo(X + cos(g + .2) * 1900, Y + sin(g + .2) * 1900); ctx.closePath(); ctx.fill();
  } else if (id === 'garden') {
    for (let i = 0; i < 22; i++) { const x = ((i * 173.3) % a.viewW) - hw + sin(t * .5 + i) * 34, y = ((i * 119.9) % a.viewH) - hh + cos(t * .4 + i * 2) * 26; ctx.globalAlpha = max(0, sin(t * 1.6 + i * 1.9)); E(ctx, x, y, 3.4, 3.4, '#e6ff9a', 0); }
  }
  ctx.restore();
}
/** Whatever is in the air, over the riders. */
export function drawWeather(ctx: C, id: PlaceId, a: PlaceOpts): void {
  if (id !== 'lake') return;
  ctx.save(); ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 70; i++) { const z = 2 + (i % 4) * 1.1, x = (((i * 137.5 + a.time * (12 + i % 7 * 4) + sin(a.time + i) * 14) % a.viewW) + a.viewW) % a.viewW - a.viewW / 2, y = ((i * 91.7 + a.time * (34 + z * 14)) % a.viewH) - a.viewH / 2; ctx.globalAlpha = .75; ctx.beginPath(); ctx.arc(x, y, z, 0, TAU); ctx.fill(); }
  ctx.restore();
}
/** A postcard for the menu. */
export function drawPostcard(ctx: C, id: PlaceId, w: number, h: number): void {
  const rx = 330, ry = 196, H = 660, W = H * w / h, cv = picture(id, rx, ry, W, H, 1);
  ctx.drawImage(cv, 0, 0, w, h); cv.width = cv.height = 0;
}

// ---------------------------------------------------------------- things to do there
export function drawDuck(ctx: C, d: Duck, time: number): void {
  const w = sin(time * 13 + d.seed * 20) * min(1, hypot(d.vx, d.vy) / 60), Y = '#ffd94f', left = d.vx < -4 ? -1 : 1, grow = min(1, d.by < 0 ? d.t * 3 : 1);
  ctx.save(); ctx.translate(d.x, d.y); shadow(ctx, 0, 2, 13 * grow, 5 * grow); ctx.scale(left * grow, grow); ctx.translate(0, -abs(w) * 3); ctx.rotate(w * .14);
  E(ctx, -4, 0, 4.500, 2.600, '#ff8126', 2.4); E(ctx, 5, 0, 4.500, 2.600, '#ff8126', 2.4);
  form(ctx, 'M-17 -15 C-13 -11 -10 -14 -6 -14 C2 -16 13 -14 12 -7 C11 1 -9 2 -13 -5 C-15 -8 -16 -11 -17 -15Z', Y, 'M-15 -10 C-13 -6 -9 1 0 -.5 C8 -.5 12 -4 12 -8 C8 -4 -6 -4 -15 -10Z', undefined, 3.2);
  ball(ctx, 6, -19, 9, 8.6, Y, 3.2, false); sh(ctx, 'M13 -20 L21 -17.500 L13 -14.500Z', '#ff8126', 2.6); E(ctx, 8.500, -21, 2, 2.500, INK, 0); E(ctx, 9.200, -21.800, .8, .8, '#fff', 0);
  ln(ctx, 'M4 -27 Q3 -32 7 -32', INK, 2.6); ctx.restore();
}
/** The mother duck on her nest: ring this. `waiting` = someone has ducklings in tow. */
export function drawNest(ctx: C, x: number, y: number, time: number, waiting: boolean): void {
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = waiting ? PAL.mustard : PAL.cream; ctx.globalAlpha = waiting ? .95 : .5; ctx.lineWidth = waiting ? 6 : 4; ctx.setLineDash([16, 12]); ctx.lineDashOffset = -time * 40; ctx.beginPath(); ctx.ellipse(0, 2, 74 + sin(time * 4) * (waiting ? 5 : 2), 50 + sin(time * 4) * (waiting ? 4 : 1), 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  shadow(ctx, 0, 12, 48, 18); form(ctx, 'M-44 -2 C-44 26 44 26 44 -2 C30 10 -30 10 -44 -2Z', '#a8743f', 'M-44 -2 C-44 26 10 24 20 17 C-10 18 -36 14 -44 -2Z');
  const b = sin(time * 2) * 1.5; ctx.translate(0, b * .4);
  form(ctx, 'M-38 -22 C-30 -16 -24 -20 -12 -20 C6 -26 32 -18 30 -4 C28 10 -26 12 -32 -2 C-36 -8 -38 -14 -38 -22Z', '#fff6e2', 'M-34 -10 C-30 6 -10 9 4 8 C22 8 30 2 30 -6 C20 2 -14 2 -34 -10Z'); form(ctx, 'M-16 -12 C-8 -18 8 -16 12 -10 C8 0 -10 2 -20 -4Z', '#f0dcb8', undefined, undefined, 3.2);
  limb(ctx, 18, -12, 26, -22, 20, -38 + b, 11, '#fff6e2', 4); ball(ctx, 21, -43 + b, 13, 12, '#fff6e2', 4, false);
  sh(ctx, `M32 ${-46 + b} L47 ${-41 + b} L32 ${-36 + b}Z`, '#ff8126', 3.4); eye(ctx, 25, -46 + b, 4.6, waiting ? 0 : .6, .3, 'open', (time * .3) % 1 < .05);
  sh(ctx, `M9 ${-36 + b} Q20 ${-27 + b} 31 ${-34 + b} L31 ${-28 + b} Q20 ${-21 + b} 9 ${-30 + b}Z`, PAL.tomato, 3); // scarf
  for (let i = 0; i < 9; i++) ln(ctx, `M${-40 + i * 10} ${8 - abs(4 - i)} l${i & 1 ? 9 : -8} 7`, '#5f3b28', 2.8);
  ctx.restore();
}
export function drawLamp(ctx: C, l: Lamp, time: number): void {
  const on = l.lit, pop = on ? 1 + max(0, .35 - l.t) * 1.2 : 1, dying = l.out > 0 ? .5 + .5 * sin(time * 34) : 1;
  ctx.save(); ctx.translate(l.x, l.y);
  if (!on) { ctx.strokeStyle = PAL.cream; ctx.globalAlpha = .6; ctx.lineWidth = 4; ctx.setLineDash([13, 10]); ctx.lineDashOffset = -time * 26; ctx.beginPath(); ctx.ellipse(0, 2, 44, 28, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
  else { ctx.fillStyle = PAL.butter; for (const [q, k] of [[120, .1], [78, .13]]) { ctx.globalAlpha = k * dying; ctx.beginPath(); ctx.ellipse(0, 0, q, q * .62, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
  shadow(ctx, 0, 2, 20, 8); sh(ctx, 'M-15 4 L-11 -8 L11 -8 L15 4Z', '#4a4470', 4); sh(ctx, 'M-4.500 -8 L-3.500 -76 L3.500 -76 L4.500 -8Z', '#4a4470', 4);
  ctx.translate(0, -76); ctx.scale(pop, pop); if (on) { ctx.globalAlpha = .28 * dying; E(ctx, 0, -20, 40, 40, PAL.butter, 0); ctx.globalAlpha = 1; }
  sh(ctx, 'M-15 -36 L-10 0 L10 0 L15 -36Z', on ? PAL.butter : '#2b2550', 4);
  if (on) { const f = sin(time * 11 + l.x) * 2, s = 1 - l.out * .65; sh(ctx, `M0 ${-4 - 24 * s + f} C${9 * s} -14 7 -4 0 -4 C-7 -4 ${-9 * s} -14 0 ${-4 - 24 * s + f}Z`, l.out > 0 ? PAL.sky : PAL.tomato, 0); star(ctx, 0, -11, 4 * s, '#fffbe6', 0); }
  sh(ctx, 'M-19 -35 L0 -52 L19 -35Z', '#4a4470', 4); E(ctx, 0, -53, 3.4, 3.4, PAL.mustard, 2.6); ctx.restore();
}
/** What gets thrown when you are late. */
export function drawLate(ctx: C, id: PlaceId, x: number, y: number, rot: number, scale: number): void {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.rotate(rot);
  if (id === 'harbour') { form(ctx, 'M-22 -9 L-12 -1 C-4 -12 14 -11 20 0 C14 11 -4 12 -12 3 L-22 11 Q-17 1 -22 -9Z', '#8fc6dc', 'M-12 3 C-4 12 14 11 20 0 C8 6 -4 5 -12 1Z', undefined, 3.6); E(ctx, 12, -3, 2.4, 2.4, INK, 0); }
  else if (id === 'lake') ball(ctx, 0, 0, 14, 13.500, '#f4fbff', 3.6);
  else { form(ctx, 'M-13 -5 C-13 -16 13 -16 13 -5 C13 6 4 10 0 20 C-4 10 -13 6 -13 -5Z', '#f1e6f7', 'M-13 -5 C-13 -16 13 -16 13 -5 Q0 1 -13 -5Z', undefined, 3.6); sh(ctx, 'M0 -13 L-8 -25 L-1 -19 L3 -28 L4 -18 L11 -22Z', '#4c9a5b', 2.8); }
  ctx.restore();
}
