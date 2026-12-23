// The ring, the curb and the house. Static layers are baked; only the crowd, bulbs, bunting and lights move.
import { PAL } from '../content';
import { type C, INK, PI, TAU, abs, ceil, clamp, cos, floor, hypot, max, min, mix, rng, sin, sqrt, starPath } from './util';

export interface ArenaOpts { rx: number; ry: number; time: number; excite: number; spin: number; viewW: number; viewH: number }
interface Seat { x: number; y: number; kind: number; lvl: number; ph: number; sp: number; eyes: boolean; live: boolean }
interface Bake {
  rx: number; ry: number; vw: number; vh: number; scale: number; R: number; spin: number; lastSpin: number; spinT: number;
  /** the whole still picture, opaque: tent, seated crowd, floor, curb, light cones */
  comp: HTMLCanvasElement; cc: C;
  fl: HTMLCanvasElement; curb: HTMLCanvasElement; cw: number; ch: number;
  live: Seat[]; bulbs: number[]; heads: HTMLCanvasElement; bulb: HTMLCanvasElement; cs: number;
}
let bake: Bake | null = null;

const CURB = 25, WALL = 13;
const TIER = ['#493281', '#38275f', '#2a1e4a', '#20173a', '#191230'];
const CELLW = 58, CELLH = 60, KINDS = 14, LIVE_MAX = 110;

function canvas(w: number, h: number, s: number, cx = w / 2, cy = h / 2): [HTMLCanvasElement, C] {
  const c = document.createElement('canvas'); c.width = max(1, ceil(w * s)); c.height = max(1, ceil(h * s));
  const x = c.getContext('2d')!; x.scale(s, s); x.translate(cx, cy); x.lineJoin = 'round'; x.lineCap = 'round'; return [c, x];
}
function dispose(b: Bake) { for (const c of [b.comp, b.fl, b.curb, b.heads, b.bulb]) { c.width = 0; c.height = 0; } }

// ---------------------------------------------------------------- floor (circle space, squashed when drawn)
function bakeFloor(R: number, s: number): HTMLCanvasElement {
  const [cv, c] = canvas(R * 2, R * 2, min(s, 2048 / (R * 2))), F: string = PAL.floor, r = rng(77);
  c.fillStyle = F; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
  // sunburst
  const N = 32; c.fillStyle = mix(F, PAL.floorLit, .5);
  c.beginPath(); for (let i = 0; i < N; i += 2) { const a = i / N * TAU, b = (i + 1) / N * TAU; c.moveTo(cos(a) * R * .3, sin(a) * R * .3); c.lineTo(cos(a) * R * .87, sin(a) * R * .87); c.arc(0, 0, R * .87, a, b); c.lineTo(cos(b) * R * .3, sin(b) * R * .3); c.closePath(); } c.fill();
  // border band
  const band = mix(F, INK, .22), line = mix(F, PAL.cream, .28), gold = mix(F, PAL.mustard, .34);
  c.lineWidth = R * .085; c.strokeStyle = band; c.beginPath(); c.arc(0, 0, R * .93, 0, TAU); c.stroke();
  c.lineWidth = 4; c.strokeStyle = line; c.beginPath(); c.arc(0, 0, R * .875, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, R * .975, 0, TAU); c.stroke();
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; c.save(); c.rotate(a); c.translate(R * .925, 0); if (i & 1) { c.beginPath(); c.arc(0, 0, R * .012, 0, TAU); } else starPath(c, 0, 0, R * .032, 5, .45, 0); c.fillStyle = i & 1 ? line : gold; c.fill(); c.restore(); }
  // centre medallion
  c.fillStyle = band; c.beginPath(); c.arc(0, 0, R * .335, 0, TAU); c.fill(); c.lineWidth = 5; c.strokeStyle = line; c.beginPath(); c.arc(0, 0, R * .315, 0, TAU); c.stroke();
  starPath(c, 0, 0, R * .3, 5, .46); c.fillStyle = gold; c.fill();
  c.fillStyle = mix(F, PAL.mustard, .22); // facets, like a painted barn star
  for (let i = 0; i < 5; i++) { const a = -PI / 2 + i * TAU / 5, b = a + PI / 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(cos(a) * R * .3, sin(a) * R * .3); c.lineTo(cos(b) * R * .138, sin(b) * R * .138); c.closePath(); c.fill(); }
  starPath(c, 0, 0, R * .34, 5, .46); c.lineWidth = 3; c.strokeStyle = band; c.stroke();
  // wear: scuffs rub the paint back to the boards
  for (let i = 0; i < 150; i++) {
    const a = r() * TAU, q = sqrt(r()) * R * .96, w = 6 + r() * 26; c.save(); c.translate(cos(a) * q, sin(a) * q); c.rotate(a + PI / 2 + (r() - .5)); c.globalAlpha = .25 + r() * .3; c.fillStyle = r() < .7 ? F : band;
    c.beginPath(); for (let k = 0; k < 7; k++) { const b = k / 7 * TAU, m = .6 + r() * .6; c.lineTo(cos(b) * w * m, sin(b) * w * .28 * m); } c.closePath(); c.fill(); c.restore();
  }
  c.lineWidth = 2.6; c.strokeStyle = INK; c.globalAlpha = .13; // old tyre tracks
  for (let i = 0; i < 9; i++) { const a = r() * TAU, q = r() * R * .55, k = R * (.12 + r() * .25), b = r() * TAU; c.beginPath(); c.arc(cos(a) * q, sin(a) * q, k, b, b + 1.5 + r() * 3.6); c.stroke(); }
  // sawdust
  for (const [n, colr, al] of [[1100, PAL.butter, .3], [700, INK, .22], [260, PAL.cream, .4]] as const) {
    c.globalAlpha = al; c.strokeStyle = colr; c.lineWidth = 1.7; c.beginPath();
    for (let i = 0; i < n; i++) { const a = r() * TAU, q = sqrt(r()) * R * .985, x = cos(a) * q, y = sin(a) * q, b = r() * TAU, l = .4 + r() * 4; c.moveTo(x, y); c.lineTo(x + cos(b) * l, y + sin(b) * l); } c.stroke();
  }
  return cv;
}

// ---------------------------------------------------------------- curb
/** n angles at equal arc length round an ellipse; n = 0 picks an even count of curb-block size */
function arcs(rx: number, ry: number, n: number): number[] {
  const M = 720, acc = [0]; for (let i = 1; i <= M; i++) { const a = (i - 1) / M * TAU, b = i / M * TAU; acc.push(acc[i - 1] + hypot((cos(b) - cos(a)) * rx, (sin(b) - sin(a)) * ry)); }
  const L = acc[M], out: number[] = []; n = n || max(12, Math.round(L / 62 / 2) * 2); let k = 0;
  for (let i = 0; i < n; i++) { const t = L * i / n; while (acc[k + 1] < t) k++; out.push((k + (t - acc[k]) / (acc[k + 1] - acc[k])) / M * TAU); }
  return out;
}
function bakeCurb(rx: number, ry: number, s: number, angs: number[]): [HTMLCanvasElement, number, number] {
  const W = (rx + CURB + 24) * 2, H = (ry + CURB + 40) * 2, [cv, c] = canvas(W, H, s), n = angs.length, r = rng(5);
  // shade thrown on the boards by the back wall, light spill on the front
  c.save(); c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU); c.clip(); c.globalAlpha = .2; c.strokeStyle = INK; for (const k of [30, 62]) { c.lineWidth = k; c.beginPath(); c.ellipse(0, 4, rx + 6, ry + 4, 0, 0, TAU); c.stroke(); } c.restore();
  c.save(); c.globalAlpha = .4; c.fillStyle = INK; c.beginPath(); c.ellipse(0, 12, rx + CURB + 6, ry + CURB + 6, 0, 0, TAU); c.ellipse(0, 0, rx, ry, 0, 0, TAU, true); c.fill(); c.restore();
  const seg = (i: number, a: number, da: number, fn: (x: number, y: number) => void, ro: number, dy: number) => { for (let k = 0; k <= 6; k++) { const q = a + da * k / 6; fn(cos(q) * (rx + ro), sin(q) * (ry + ro) + dy); } void i; };
  const quad = (i: number, r1: number, d1: number, r2: number, d2: number, fill: string) => {
    const a = angs[i], b = i + 1 < n ? angs[i + 1] : TAU; c.beginPath(); seg(i, a, b - a, (x, y) => c.lineTo(x, y), r1, d1); seg(i, b, a - b, (x, y) => c.lineTo(x, y), r2, d2); c.closePath(); c.fillStyle = fill; c.fill(); c.lineWidth = 3.4; c.strokeStyle = INK; c.stroke();
  };
  const red = '#d63a2c', cream = '#f0dcb8';
  for (let i = 0; i < n; i++) { const m = (angs[i] + (i + 1 < n ? angs[i + 1] : TAU)) / 2, k = i & 1 ? red : cream, sd = mix(k, '#2a1050', .42); if (sin(m) < .12) quad(i, 0, 0, 0, -WALL, sd); if (sin(m) > -.12) quad(i, CURB, -WALL, CURB, 2, sd); }
  for (let i = 0; i < n; i++) quad(i, 0, -WALL, CURB, -WALL, i & 1 ? red : cream);
  c.lineWidth = 2.4; c.globalAlpha = .55; c.strokeStyle = '#fff'; c.beginPath(); c.ellipse(0, -WALL, rx + CURB - 4.5, ry + CURB - 4.5, 0, PI * .95, TAU + .1); c.stroke();
  c.globalAlpha = .3; c.fillStyle = INK; for (let i = 0; i < 500; i++) { const a = r() * TAU, q = 3 + r() * (CURB - 5), z = .5 + r() * 1.3; c.beginPath(); c.arc(cos(a) * (rx + q), sin(a) * (ry + q) - WALL, z, 0, TAU); c.fill(); } // worn print
  c.globalAlpha = 1; c.lineWidth = 5; c.strokeStyle = INK; c.beginPath(); c.ellipse(0, -WALL, rx, ry, 0, 0, TAU); c.stroke(); c.beginPath(); c.ellipse(0, -WALL, rx + CURB, ry + CURB, 0, 0, TAU); c.stroke(); c.beginPath(); c.ellipse(0, 2, rx + CURB, ry + CURB, 0, -.05, PI + .05); c.stroke();
  return [cv, W, H];
}

// ---------------------------------------------------------------- tent
const rowRx = (rx: number, j: number) => rx + CURB + 26 + j * 50;
const rowRy = (ry: number, j: number) => ry + CURB + 8 + j * 45;
function bakeTent(rx: number, ry: number, W: number, H: number, s: number, rows: number): [HTMLCanvasElement, C] {
  const [cv, c] = canvas(W, H, s), r = rng(31), L = -W / 2, T = -H / 2, far = hypot(W, H);
  c.fillStyle = PAL.night; c.fillRect(L, T, W, H);
  // canvas stripes fan out from the king pole
  const ay = T - H * .35, N = 44; for (let i = 0; i < N; i++) { const a = i / N * PI, b = (i + 1) / N * PI; c.beginPath(); c.moveTo(0, ay); c.lineTo(cos(a) * far * 1.6, ay + sin(a) * far * 1.6); c.lineTo(cos(b) * far * 1.6, ay + sin(b) * far * 1.6); c.closePath(); c.fillStyle = i & 1 ? '#4a1d42' : '#2b1e50'; c.fill(); }
  // bleachers, back to front, each tier a little brighter
  for (let j = rows; j >= 0; j--) {
    const X = rowRx(rx, j) + 22, Y = rowRy(ry, j) + 22, k = clamp(j / 4), base = mix('#33235f', '#1a1230', k);
    c.beginPath(); c.ellipse(0, 26, X, Y, 0, 0, TAU); c.fillStyle = mix(base, INK, .5); c.fill(); c.beginPath(); c.ellipse(0, 18, X, Y, 0, 0, TAU); c.fillStyle = base; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  }
  // ringside carpet catching the light
  c.beginPath(); c.ellipse(0, 10, rx + CURB + 24, ry + CURB + 24, 0, 0, TAU); c.fillStyle = '#5a2a63'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  // falloff to the rafters
  const g = c.createRadialGradient(0, 0, .55, 0, 0, 1.25); g.addColorStop(0, 'rgba(20,13,38,0)'); g.addColorStop(1, 'rgba(16,10,32,.86)');
  c.save(); c.scale(W / 2, H / 2); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
  c.globalAlpha = .1; c.fillStyle = PAL.cream; for (let i = 0; i < W * H / 1500; i++) { c.fillRect(L + r() * W, T + r() * H, 1.4, 1.4); } // print grain
  c.globalAlpha = 1; return [cv, c];
}

// ---------------------------------------------------------------- audience sprites
/** part: 0 whole, 1 body only, 2 head (plus a hidden neck, so it can bob free of the body) */
function person(c: C, k: number, lvl: number, up: boolean, eyes: boolean, part: 0 | 1 | 2) {
  const f = TIER[lvl], hi = mix(f, '#d9b8ff', .3), acc = mix([PAL.tomato, PAL.mustard, PAL.mint, PAL.pink, PAL.sky][k % 5], TIER[min(4, lvl + 1)], .5 + lvl * .12);
  const p = (d: string, fill = f, lw = 3) => { const q = new Path2D(d); c.fillStyle = fill; c.fill(q); if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(q); } };
  const w = [15, 17, 14, 16, 18, 13, 16, 15, 12, 17, 15, 19, 14, 16][k], hy = [-42, -40, -44, -42, -38, -40, -43, -41, -32, -42, -45, -39, -36, -42][k], hr = [10, 11, 9.5, 10, 12, 10, 10, 10.5, 9.5, 10.5, 9.5, 12, 10, 10][k];
  if (up) { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * (w - 3), -18); c.quadraticCurveTo(s * (w + 9), -26, s * (w + 5), -48 - (k % 3) * 4); c.lineWidth = 12; c.strokeStyle = INK; c.stroke(); c.lineWidth = 6.5; c.strokeStyle = f; c.stroke(); c.beginPath(); c.arc(s * (w + 5), -51 - (k % 3) * 4, 5, 0, TAU); c.fillStyle = hi; c.fill(); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke(); } }
  if (part !== 1) { c.save(); c.translate(0, hy);
  if (k === 3) p('M-15 14 C-20 -14 -8 -17 0 -17 C8 -17 20 -14 15 14Z'); // long hair
  if (k === 6) p('M-9 -2 C-22 -4 -22 12 -15 12 L-9 4Z M9 -2 C22 -4 22 12 15 12 L9 4Z', f); // bunches
  c.restore(); }
  if (part !== 2) p(`M${-w} 34 L${-w - 1} -14 C${-w} -26 -8 -29 0 -29 C8 -29 ${w} -26 ${w + 1} -14 L${w} 34Z`);
  else { c.fillStyle = f; c.fillRect(-5, -34, 10, 20); }
  if (part !== 2 && k % 4 === 1) p(`M-4 -28 L0 -14 L5 -28Z`, acc, 2); if (part !== 2 && k % 4 === 3) p('M-7 -30 L-9 -22 L0 -26 L9 -22 L7 -30 L0 -28Z', acc, 2);
  if (part === 1) return;
  c.translate(0, hy); c.beginPath(); c.ellipse(0, 0, hr, hr * 1.08, 0, 0, TAU); c.fillStyle = f; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  c.beginPath(); c.arc(0, 0, hr - 2.6, .3, 2.2); c.lineWidth = 2; c.strokeStyle = hi; c.globalAlpha = .7; c.stroke(); c.globalAlpha = 1; // footlight
  if (eyes) { c.fillStyle = PAL.butter; c.globalAlpha = lvl < 2 ? .85 : .5; c.fillRect(-5.2, -1.8, 3.2, 4.4); c.fillRect(2, -1.8, 3.2, 4.4); c.globalAlpha = 1; }
  switch (k) {
    case 0: p('M-17 -5 L17 -5 L16 -9 L-16 -9Z'); p('M-10 -9 C-11 -22 11 -22 10 -9Z'); p('M-10 -9 L-10 -12.5 L10 -12.5 L10 -9Z', acc, 2); break; // bowler
    case 1: p('M-9 -8 L-10 -28 L10 -28 L9 -8Z'); p('M-9 -9 L-9.4 -15 L9.4 -15 L9 -9Z', acc, 2); p('M-17 -6 L17 -6 L16 -10 L-16 -10Z'); break; // topper
    case 2: p('M-6 -9 C-13 -15 -8 -26 0 -24 C8 -26 13 -15 6 -9Z'); break; // bun
    case 4: p('M-17 2 C-26 -12 -12 -26 0 -22 C12 -26 26 -12 17 2 C14 -6 -14 -6 -17 2Z'); break; // perm
    case 5: p('M-8 -8 L0 -31 L8 -8Z', acc); break; // party hat
    case 6: p('M-11 -2 C-13 -15 13 -15 11 -2 Q0 -8 -11 -2Z'); break;
    case 7: p('M-12 -5 C-16 -18 12 -20 13 -7 L18 -4 L10 -3 Q0 -8 -12 -5Z', acc); break; // flat cap
    case 8: p('M-10 -4 C-11 -14 11 -14 10 -4 L14 -3 L-10 -3Z', acc); p('M-2 -11 L0 -17 L2 -11Z'); break; // kid in beanie
    case 9: p('M-20 -4 Q0 -11 20 -4 Q0 -1 -20 -4Z'); p('M-9 -7 C-9 -17 9 -17 9 -7Z'); p('M7 -9 C12 -26 24 -26 20 -14 C16 -8 12 -8 7 -9Z', acc); break; // feathered hat
    case 10: p('M-6 -9 L-4 -20 L-1 -12 L1 -23 L3 -12 L6 -20 L7 -9Z'); break; // spiky
    case 11: p('M-15 -8 C-20 -13 -13 -20 -8 -11Z M15 -8 C20 -13 13 -20 8 -11Z'); break; // suspiciously bear-shaped
    case 12: p('M-9 -5 C-7 -16 9 -15 10 -5 Q2 -10 -9 -5Z M0 -12 C-6 -18 -4 -22 3 -20', f); break;
    case 13: p('M-15 -4 L-9 -22 L9 -22 L15 -4 Q0 -9 -15 -4Z', acc); p('M-22 -2 Q0 -9 22 -2 Q0 2 -22 -2Z'); break; // stetson-ish
  }
}
function bakeHeads(s: number): HTMLCanvasElement { // rows: level x (plain, eyes, arms up, arms up + eyes)
  const [cv, c] = canvas(CELLW * KINDS, CELLH * 16, s, 0, 0);
  for (let l = 0; l < 4; l++) for (let u = 0; u < 4; u++) for (let k = 0; k < KINDS; k++) { c.save(); c.beginPath(); c.rect(k * CELLW, (l * 4 + u) * CELLH, CELLW, CELLH); c.clip(); c.translate((k + .5) * CELLW, (l * 4 + u) * CELLH + 74); person(c, k, l, u > 1, !!(u & 1), 2); c.restore(); }
  return cv;
}
function bakeBulbs(s: number): HTMLCanvasElement { // off | on | blazing
  const [cv, c] = canvas(120, 40, s, 0, 0);
  for (let i = 0; i < 3; i++) {
    c.save(); c.translate(20 + i * 40, 20);
    if (i) { c.fillStyle = PAL.butter; c.globalAlpha = i === 1 ? .16 : .26; c.beginPath(); c.arc(0, 0, i === 1 ? 13 : 18, 0, TAU); c.fill(); c.globalAlpha = .3; c.beginPath(); c.arc(0, 0, i === 1 ? 9 : 12, 0, TAU); c.fill(); c.globalAlpha = 1; }
    c.beginPath(); c.arc(0, 0, 5.4, 0, TAU); c.fillStyle = ['#a8752f', PAL.butter, '#fffbe8'][i]; c.fill(); c.lineWidth = 2.6; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(1.5, -1.6, 1.5, 0, TAU); c.fillStyle = i ? '#fff' : '#d9a860'; c.fill(); c.restore();
  }
  return cv;
}

const CONE = '#ffdf94';
function cones(c: C, o: { rx: number; ry: number }, vw: number, vh: number) { // flat printed light, two steps
  c.fillStyle = CONE;
  for (let i = 0; i < 3; i++) {
    const sx = (i - 1) * vw * .4, sy = -vh / 2 - 20, tx = (i - 1) * o.rx * .52, ty = (i === 1 ? -.14 : .14) * o.ry;
    for (const [q, al] of [[1, .055], [.72, .05]] as const) { const px = min(o.rx, o.ry * 1.2) * .36 * q; c.globalAlpha = al; c.beginPath(); c.moveTo(sx - 9, sy); c.lineTo(tx - px, ty); c.ellipse(tx, ty, px, px * .5, 0, PI, 0, true); c.lineTo(sx + 9, sy); c.closePath(); c.fill(); }
  }
  c.globalAlpha = 1;
}
/** everything inside the inner edge of the curb; used by the bake and, while the stage turns, by the frame */
function paintFloor(c: C, b: Bake, spin: number, light: boolean) {
  c.save(); c.beginPath(); c.ellipse(0, 0, b.rx, b.ry, 0, 0, TAU); c.clip();
  c.save(); c.scale(b.rx / b.R, b.ry / b.R); if (spin) c.rotate(spin); c.drawImage(b.fl, -b.R, -b.R, b.R * 2, b.R * 2); c.restore();
  c.drawImage(b.curb, -b.cw / 2, -b.ch / 2, b.cw, b.ch); if (light) cones(c, b, b.vw, b.vh); c.restore();
}
function build(o: ArenaOpts, scale: number): Bake {
  if (bake) dispose(bake);
  const { rx, ry, viewW: vw, viewH: vh } = o, cap = (w: number, h: number) => min(scale, 4096 / max(w, h));
  let rows = 1; while (rows < 4 && (rowRx(rx, rows) < vw * .64 || rowRy(ry, rows) < vh * .62)) rows++; // enough to reach the corners
  const seats: Seat[] = [], r = rng(9);
  for (let j = 0; j < rows; j++) {
    const X = rowRx(rx, j), Y = rowRy(ry, j), n = floor(PI * (3 * (X + Y) - sqrt((3 * X + Y) * (X + 3 * Y))) / 40), ph = r() * 9, M = arcs(X, Y, n);
    for (let i = 0; i < n; i++) {
      if (r() < .05 + j * .015) continue; // the odd empty seat
      const a = M[i] + (r() - .5) * .01 + ph * .001, up = sin(a), x = cos(a) * X, y = up * Y + (up > 0 ? up * 58 : 4);
      const q: Seat = { x, y, kind: floor(r() * KINDS), lvl: min(4, j), ph: r() * TAU, sp: .8 + r() * .5, eyes: up < .35 && r() < .55, live: false };
      if (abs(x) > vw / 2 + 30 || y < -vh / 2 - 10 || y > vh / 2 + 70) continue;
      q.live = r() < [.5, .34, .2, .1][j] && !(up < -.12 && (j === 1 || j === 2)); // those rows sit behind the bunting, which is part of the still
      seats.push(q);
    }
  }
  let live = seats.filter(q => q.live); const keep = LIVE_MAX / live.length; if (keep < 1) { live = live.filter(q => (q.live = r() < keep)); }
  seats.sort((a, b) => a.y - b.y);
  const angs = arcs(rx, ry, 0), bulbs: number[] = []; for (let i = 0; i < angs.length; i++) { const m = (angs[i] + (i + 1 < angs.length ? angs[i + 1] : TAU)) / 2; bulbs.push(cos(m) * (rx + CURB / 2), sin(m) * (ry + CURB / 2) - WALL); }
  const [curb, cw, ch] = bakeCurb(rx, ry, cap((rx + 50) * 2, (ry + 65) * 2), angs), R = max(rx, ry), cs = min(2, scale);
  const [comp, cc] = bakeTent(rx, ry, vw, vh, cap(vw, vh), rows);
  const b: Bake = { rx, ry, vw, vh, scale, R, spin: o.spin, lastSpin: o.spin, spinT: o.time, comp, cc, fl: bakeFloor(R, scale), curb, cw, ch, live, bulbs, heads: bakeHeads(cs), bulb: bakeBulbs(cs), cs };
  const sit = (far: boolean) => { for (const q of seats) if (q.y <= 0 === far) { cc.save(); cc.translate(q.x, q.y); person(cc, q.kind, q.lvl, false, q.eyes, q.live ? 1 : 0); cc.restore(); } };
  sit(true); bunting(cc, rx, ry);
  cc.drawImage(curb, -cw / 2, -ch / 2, cw, ch); paintFloor(cc, b, o.spin, false);
  for (let i = 0; i < bulbs.length; i += 2) cc.drawImage(b.bulb, 0, 0, 40 * cs, 40 * cs, bulbs[i] - 20, bulbs[i + 1] - 20, 40, 40);
  sit(false); cones(cc, b, vw, vh);
  return b;
}
/** forget the cached stage (used after the browser loses its graphics context) */
export function resetArena() { if (bake) dispose(bake); bake = null; }
/** A postcard of the tent for the menu. Leaves the cached stage alone. */
export function drawBigTop(ctx: C, w: number, h: number): void {
  const was = bake; bake = null;
  try { const H = 660, b = build({ rx: 330, ry: 196, time: 0, excite: 0, spin: 0, viewW: H * w / h, viewH: H }, 1); ctx.drawImage(b.comp, 0, 0, w, h); dispose(b); } finally { bake = was; }
}
/** Rebuilds only on real changes: small camera zooms and shakes reuse the bake. */
function getBake(c: C, o: ArenaOpts): Bake {
  const m = c.getTransform(), s = clamp(hypot(m.a, m.b), .2, 3), b = bake;
  if (b && b.rx === o.rx && b.ry === o.ry && o.viewW <= b.vw + 1 && o.viewH <= b.vh + 1 && o.viewW > b.vw * .7 && o.viewH > b.vh * .7 && s < b.scale * 1.3 && s > b.scale * .6) return b;
  return (bake = build(o, s));
}

export function drawArena(ctx: C, a: ArenaOpts): void {
  const b = getBake(ctx, a), t = a.time, ex = clamp(a.excite), hw = a.viewW / 2, hh = a.viewH / 2, k = b.cs;
  // once the stage has settled at a new angle, fold it back into the still picture
  if (a.spin !== b.lastSpin) { b.lastSpin = a.spin; b.spinT = t; }
  else if (a.spin !== b.spin && abs(t - b.spinT) > .25) { paintFloor(b.cc, b, a.spin, true); b.spin = a.spin; }
  ctx.save();
  ctx.drawImage(b.comp, -b.vw / 2, -b.vh / 2, b.vw, b.vh);
  if (a.spin !== b.spin) paintFloor(ctx, b, a.spin, true);

  // chasing bulbs: only the lit ones are drawn, dark ones are in the still
  const n = b.bulbs.length / 2, step = floor(t * (3 + ex * 11)), all = ex > .8 && floor(t * 9) % 2;
  for (let i = 0; i < n; i++) { const g = (((i - step) % 3) + 3) % 3, st = all ? 2 : g === 0 ? (ex > .45 ? 2 : 1) : ex > .45 && g === 1 ? 1 : 0; if (st) ctx.drawImage(b.bulb, st * 40 * k, 0, 40 * k, 40 * k, b.bulbs[i * 2] - 20, b.bulbs[i * 2 + 1] - 20, 40, 40); }

  // the livelier third of the house: heads bob (and arms go up) over the seated bodies in the still
  const amp = 1.5 + ex * 10, rate = 2.2 + ex * 7.5, W = CELLW, H = CELLH;
  for (const q of b.live) {
    if (q.x < -hw - 30 || q.x > hw + 30 || q.y < -hh || q.y > hh + 74) continue;
    const v = sin(t * rate * q.sp + q.ph), y = q.y - (ex > .25 ? abs(v) : v * .5 + .5) * amp, up = ex > .35 && ((q.ph * 7.3) % 1) < (ex - .25) * 1.2 ? 2 : 0, e = q.eyes && (t * .23 * q.sp + q.ph) % 1 > .035 ? 1 : 0;
    ctx.drawImage(b.heads, q.kind * W * k, (q.lvl * 4 + up + e) * H * k, W * k, H * k, q.x - W / 2, y - 74, W, H);
  }

  // one roving spot, and dust drifting through it all
  ctx.fillStyle = CONE; ctx.globalAlpha = .055 + ex * .03; ctx.beginPath(); ctx.ellipse(sin(t * .43) * a.rx * .5, cos(t * .31) * a.ry * .42, 105, 52, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = .36; for (let i = 0; i < 36; i++) { const px = (((i * 137.5 + t * (5 + i % 5 * 2)) % a.viewW) + a.viewW) % a.viewW - hw, z = 2 + (i % 3) * .8; ctx.fillRect(px + sin(t * .8 + i) * 9, hh - ((i * 91.7 + t * (7 + i % 7)) % a.viewH), z, z); }
  ctx.restore();
}

/** pennants strung on poles round the far side of the house */
function bunting(c: C, rx: number, ry: number) {
  const FLAG = [PAL.tomato, PAL.butter, PAL.mint, PAL.pink, PAL.sky].map(f => mix(f, PAL.night, .22)), X = rx + 128, Y = ry + 112, S = 8, A = (i: number): [number, number] => { const a = PI * (1.06 + .88 * i / S); return [cos(a) * X, sin(a) * Y]; }; let id = 0;
  c.lineJoin = 'round';
  for (let s = 0; s < S; s++) {
    const [ax, ay] = A(s), [bx, by] = A(s + 1), per = max(3, Math.round(hypot(bx - ax, by - ay) / 38)), at = (u: number): [number, number] => [ax + (bx - ax) * u, ay + (by - ay) * u + 4 * u * (1 - u) * 26];
    c.beginPath(); c.moveTo(ax, ay); for (let i = 1; i <= 12; i++) c.lineTo(...at(i / 12)); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    for (let i = 0; i < per; i++) { const p = at((i + .14) / per), q = at((i + .86) / per); c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.lineTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 29); c.closePath(); c.fillStyle = FLAG[id++ % 5]; c.fill(); c.lineWidth = 3.2; c.stroke(); }
  }
  for (let i = 0; i <= S; i++) { const [x, y] = A(i); c.beginPath(); c.arc(x, y, 6, 0, TAU); c.fillStyle = PAL.mustard; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); }
}
