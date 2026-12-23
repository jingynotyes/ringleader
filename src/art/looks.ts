// Cosmetics: hat styles, coat colours and wheels. Gameplay never reads any of this.
import type { CoatId, HatId, WheelId } from '../types';
import { COATS, PAL } from '../content';
import { hatShape } from './things';
import { type C, E, INK, PI, TAU, cos, dk, form, ln, lt, mix, sh, sin, star } from './util';

const FADE = 1.6; // seconds per colour
/** the colour of the cloth, or `own` when the character keeps their own */
export function coatColor(id: CoatId | undefined, own: string, time: number): string {
  const k = COATS[id ?? 'own'].colors;
  if (k.length < 2) return k[0] ?? own;
  const u = Math.max(0, time) / FADE, i = Math.floor(u) % k.length, f = u % 1;
  return mix(k[i], k[(i + 1) % k.length], f < .5 ? 0 : (f - .5) * 2);
}

/** Same footprint as hatShape: brim centred on the origin, about 30 wide and 20 tall, so stacks stay easy to count. */
const HAT: Record<HatId, (c: C, band: string) => void> = {
  topper: (c, band) => hatShape(c, band),
  party: (c, band) => {
    form(c, 'M-12 1 L-1 -21 L1 -21 L12 1 Q0 6 -12 1Z', band, 'M-12 1 L-1 -21 L-2 3.4 Q-8 3 -12 1Z', undefined, 0);
    c.save(); c.beginPath(); c.moveTo(-12, 1); c.lineTo(0, -22); c.lineTo(12, 1); c.quadraticCurveTo(0, 6, -12, 1); c.clip();
    ln(c, 'M-13 -4 L8 3 M-9 -11 L11 -4 M-5 -17 L7 -12', PAL.cream, 3); c.restore();
    ln(c, 'M-12 1 L-1 -21 L1 -21 L12 1 Q0 6 -12 1Z', INK, 3); star(c, 0, -21, 5.5, PAL.cream, 2.4, 8, .6);
  },
  bowler: (c, band) => {
    const B = '#6b4634';
    form(c, 'M-11 -1 C-13 -21 13 -21 11 -1Z', B, 'M-11 -1 C-13 -14 -7 -17 -3 -16 C-7 -11 -6 -5 -5 -1Z', undefined, 0);
    sh(c, 'M-11 -1.5 L-11 -6.5 Q0 -3 11 -6.5 L11 -1.5Z', band, 0); E(c, 5, -11.5, 2.4, 1.6, lt(B, .5), 0, .5);
    ln(c, 'M-11 -1 C-13 -21 13 -21 11 -1', INK, 3); sh(c, 'M-16 -4 Q-14 1 0 1 Q14 1 16 -4 Q17 4 0 5 Q-17 4 -16 -4Z', B, 3);
  },
  fez: (c, band) => {
    form(c, 'M-12 2 L-8.5 -17 Q0 -20 8.5 -17 L12 2 Q0 6.5 -12 2Z', band, 'M-12 2 L-8.5 -17 L-4 -18.5 L-5 4 Q-9 3.4 -12 2Z', undefined, 3);
    ln(c, 'M-8.5 -17 Q0 -14 8.5 -17', INK, 2.2); ln(c, 'M0 -17 Q9 -20 12.5 -13 L13 -7', INK, 4.4); ln(c, 'M0 -17 Q9 -20 12.5 -13 L13 -7', PAL.butter, 1.8);
    sh(c, 'M11 -8 L15 -8 L16 0 L10.5 0Z', PAL.butter, 2.2);
  },
  teacup: (c, band) => {
    E(c, 0, 1.5, 16, 4.2, PAL.cream, 3); ln(c, 'M11 -13 C20 -15 19 -3 9 -4', INK, 6.6); ln(c, 'M11 -13 C20 -15 19 -3 9 -4', PAL.cream, 2.4);
    form(c, 'M-12.5 -16 C-12 -4 -7 1.5 0 1.5 C7 1.5 12 -4 12.5 -16Z', '#fffaf0', 'M-12.5 -16 C-12 -4 -7 1.5 0 1.5 C-5 -2 -7 -8 -7 -16Z', undefined, 0);
    sh(c, 'M-12 -11.5 Q0 -7.5 12 -11.5 L11 -7.5 Q0 -3.5 -11 -7.500Z', band, 0);
    ln(c, 'M-12.5 -16 C-12 -4 -7 1.5 0 1.5 C7 1.5 12 -4 12.5 -16', INK, 3); E(c, 0, -16, 12.5, 3.2, '#a8623a', 2.8);
  },
  cake: (c, band) => {
    form(c, 'M-13.5 2 L-13.5 -13 Q0 -17 13.5 -13 L13.5 2 Q0 6 -13.5 2Z', '#fff6e2', 'M-13.5 2 L-13.5 -13 L-7 -14.6 L-7 3.6 Q-11 3 -13.5 2Z', undefined, 0);
    sh(c, 'M-13.5 -13 L-13.5 -7 Q-10 -2 -7 -6 Q-3.5 -1 0 -5 Q3.5 0 7 -6 Q10 -2 13.5 -7 L13.5 -13Z', band, 2);
    ln(c, 'M-13.5 2 L-13.5 -13 M13.5 -13 L13.5 2 Q0 6 -13.5 2', INK, 3); E(c, 0, -13, 13.5, 3.6, lt(band, .35), 2.8);
    E(c, 0, -16.5, 3.2, 3, PAL.tomato, 2.2); E(c, 1, -17.4, .9, .8, '#fff', 0);
  },
  halo: (c, band) => {
    c.beginPath(); c.ellipse(0, -8, 13, 4.4, 0, 0, TAU);
    c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4; c.strokeStyle = PAL.butter; c.stroke();
    c.beginPath(); c.ellipse(0, -8, 13, 4.4, 0, PI * .15, PI * .55); c.strokeStyle = band; c.stroke();
    ln(c, 'M-11 -11 L-9 -11.7', '#fff', 1.8);
  },
  crown: (c, band) => {
    form(c, 'M-12 2 L-14 -15 L-7 -8 L0 -19 L7 -8 L14 -15 L12 2 Q0 6 -12 2Z', PAL.mustard, 'M-12 2 L-14 -15 L-7 -8 L-5 3.7 Q-9 3 -12 2Z', undefined, 3);
    ln(c, 'M-11 -2.5 Q0 1.5 11 -2.5', PAL.butter, 2.4); E(c, 0, -5.5, 3, 3.4, band, 2.2);
    for (const [x, y] of [[-14, -15.5], [0, -19.5], [14, -15.5]]) E(c, x, y, 2.4, 2.4, PAL.cream, 2);
  },
  captain: (c, band) => {
    form(c, 'M-15 -8 C-17 -20 17 -20 15 -8 L11 -4 L-11 -4Z', '#fffaf0', 'M-15 -8 C-16 -15 -10 -18 -5 -17.500 C-9 -13 -9 -8 -8 -4 L-11 -4Z', undefined, 3);
    sh(c, 'M-11.5 -6 Q0 -3 11.5 -6 L11.5 1 Q0 4.500 -11.5 1Z', '#33548f', 2.6); sh(c, 'M-10 1 Q0 5 13 0 Q15 6 2 7 Q-8 7 -10 1Z', INK, 2);
    E(c, 0, -9.5, 3.6, 3.6, PAL.mustard, 2); star(c, 0, -9.5, 2.4, band, 0);
  },
  bobble: (c, band) => {
    form(c, 'M-12 0 C-14 -20 14 -20 12 0Z', band, 'M-12 0 C-13 -12 -8 -16 -3 -15.500 C-7 -10 -7 -5 -6 0Z', undefined, 3);
    c.save(); c.beginPath(); c.moveTo(-12, 0); c.bezierCurveTo(-14, -20, 14, -20, 12, 0); c.clip(); ln(c, 'M-13 -7 L-9 -11 L-5 -7 L-1 -11 L3 -7 L7 -11 L13 -6', PAL.cream, 2.6); c.restore();
    sh(c, 'M-13.500 -3 Q0 1 13.500 -3 L13.500 2.500 Q0 6.500 -13.500 2.500Z', PAL.cream, 3); ln(c, 'M-7 -.5 L-7 3.600 M0 .6 L0 4.600 M7 -.5 L7 3.600', '#d8bf94', 1.6);
    E(c, 0, -18, 5, 4.8, PAL.cream, 2.8);
  },
  pumpkin: (c, band) => {
    const O = '#f58a2c';
    ln(c, 'M0 -15 Q0 -21 5 -21', INK, 6); ln(c, 'M0 -15 Q0 -21 5 -21', '#4c9a5b', 2.4);
    E(c, -7.5, -6, 7.500, 9, dk(O, .2), 3); E(c, 7.500, -6, 7.500, 9, O, 3); E(c, 0, -6, 7.500, 10, lt(O, .15), 2.6);
    sh(c, 'M-8 -8 L-5.500 -12 L-3 -8Z M3 -8 L5.500 -12 L8 -8Z M-7 -4 L-4 -2.500 L-2 -4.500 L0 -2.500 L2 -4.500 L4 -2.500 L7 -4 Q4 1.500 0 1.500 Q-4 1.500 -7 -4Z', PAL.butter, 1.6);
    sh(c, 'M-12 1 Q0 5.500 12 1 L12 4 Q0 8 -12 4Z', band, 2.2);
  },
};
export const hatStyle = (c: C, id: HatId | undefined, band: string) => HAT[id ?? 'topper'](c, band);

export function drawHat(ctx: C, x: number, y: number, rot: number, scale: number, hat?: HatId, band: string = PAL.tomato): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale); ctx.translate(0, 9); hatStyle(ctx, hat, band); ctx.restore();
}

const disc = (c: C, r: number, fill: string, lw = 0) => E(c, 0, 0, r, r, fill, lw);
const ring = (c: C, r: number, w: number, k: string) => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.lineWidth = w; c.strokeStyle = k; c.stroke(); };
/** Drawn already turned, radius about 15.75 outside, axle at the origin. Each needs something lopsided or spoked so the spin shows. */
const WHEEL: Record<WheelId, (c: C, rim: string, time: number) => void> = {
  own: (c, rim) => {
    disc(c, 12.6, 'rgba(26,18,48,.35)');
    c.beginPath(); for (let i = 0; i < 5; i++) { const q = i * PI / 5; c.moveTo(cos(q) * 11, sin(q) * 11); c.lineTo(-cos(q) * 11, -sin(q) * 11); } c.lineWidth = 1.7; c.strokeStyle = PAL.cream; c.stroke();
    ring(c, 12, 7.5, INK); ring(c, 12, 2.8, rim);
    c.beginPath(); c.arc(0, 0, 12, 0, .5); c.moveTo(-12, 0); c.arc(0, 0, 12, PI, PI + .5); c.lineWidth = 2.8; c.strokeStyle = '#fff'; c.stroke();
  },
  wagon: (c) => {
    const B = '#b9743c';
    disc(c, 12.6, 'rgba(26,18,48,.35)');
    for (const [w, k] of [[5.6, INK], [2.6, B]] as const) { c.beginPath(); for (let i = 0; i < 4; i++) { const q = i * PI / 4; c.moveTo(cos(q) * 11, sin(q) * 11); c.lineTo(-cos(q) * 11, -sin(q) * 11); } c.lineWidth = w; c.strokeStyle = k; c.stroke(); }
    ring(c, 12, 8, INK); ring(c, 12, 3.6, B);
    c.beginPath(); for (let i = 0; i < 4; i++) { const q = i * PI / 2 + .4; c.moveTo(cos(q) * 10, sin(q) * 10); c.lineTo(cos(q) * 14, sin(q) * 14); } c.lineWidth = 1.6; c.strokeStyle = dk(B, .6); c.stroke();
  },
  daisy: (c) => {
    for (let i = 0; i < 9; i++) { c.save(); c.rotate(i * TAU / 9); E(c, 10, 0, 5.6, 3.9, i ? '#fffaf0' : PAL.pink, 2.4); c.restore(); }
    disc(c, 6.5, PAL.mustard, 2.6);
  },
  record: (c) => {
    disc(c, 14, '#3d3460', 3.5); ring(c, 11.5, 1, '#7d72ac'); ring(c, 9, 1, '#7d72ac');
    c.beginPath(); for (const q of [0, PI]) { c.moveTo(0, 0); c.arc(0, 0, 12.5, q, q + .5); } c.fillStyle = 'rgba(255,240,207,.55)'; c.fill();
    disc(c, 6, PAL.tomato, 2); E(c, 3.6, 0, 1.2, 1.2, PAL.cream, 0);
  },
  donut: (c) => {
    disc(c, 14, '#d99a55', 3.5); c.beginPath(); for (let i = 0; i <= 40; i++) { const q = i / 40 * TAU, r = 11.6 + sin(q * 7) * 1.1; c.lineTo(cos(q) * r, sin(q) * r); } c.fillStyle = PAL.pink; c.fill();
    const K = [PAL.cream, PAL.mint, PAL.butter, PAL.sky]; c.lineCap = 'round'; c.lineWidth = 1.9;
    for (let i = 0; i < 9; i++) { const q = i * TAU / 9, r = i % 2 ? 7.6 : 9.6; c.beginPath(); c.moveTo(cos(q) * r, sin(q) * r); c.lineTo(cos(q) * r + cos(q * 3) * 2, sin(q) * r + sin(q * 3) * 2); c.strokeStyle = K[i % 4]; c.stroke(); }
    disc(c, 5, dk(PAL.floor, .3), 2.6);
  },
  pizza: (c) => {
    disc(c, 14, '#c98544', 3.5); disc(c, 11.5, PAL.butter);
    c.beginPath(); for (let i = 0; i < 3; i++) { const q = i * PI / 3; c.moveTo(cos(q) * 12, sin(q) * 12); c.lineTo(-cos(q) * 12, -sin(q) * 12); } c.lineWidth = 1.3; c.strokeStyle = '#b5743a'; c.stroke();
    for (let i = 0; i < 5; i++) { const q = i * TAU / 6 + .5; E(c, cos(q) * 7.6, sin(q) * 7.6, 2.6, 2.6, PAL.tomato, 1.3); }
    ln(c, 'M4 -9 L6 -7 M-3 2 L-5 4', '#3f8f5e', 1.8);
  },
  hypno: (c, _rim, time) => {
    disc(c, 14, PAL.cream, 3.5); c.lineCap = 'butt';
    for (const o of [0, PI]) { c.beginPath(); for (let i = 0; i <= 30; i++) { const u = i / 30, q = o + u * TAU * 1.1 - time * .8, r = u * 12.6; c.lineTo(cos(q) * r, sin(q) * r); } c.lineWidth = 3.2; c.strokeStyle = PAL.plum; c.stroke(); }
  },
};
/** wx squashes the wheel sideways as the rider turns towards or away from us */
export function drawWheel(c: C, id: WheelId | undefined, rim: string, a: number, wx: number, time: number): void {
  c.save(); c.scale(wx, 1); c.rotate(a); WHEEL[id ?? 'own'](c, rim, time); c.restore();
  E(c, 0, 0, 3.6, 3.6, id && id !== 'own' ? PAL.mustard : rim, 2.6);
}
