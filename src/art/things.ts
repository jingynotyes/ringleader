import { PAL } from '../content';
import { type C, E, INK, TAU, ball, clamp, cos, dk, form, ln, lt, max, mix, rng, sh, shadow, sin, star } from './util';

/** top hat body, brim centred on origin, crown up. ~28 wide, 20 tall */
export function hatShape(c: C, band: string = PAL.tomato, body = '#352a5e') {
  form(c, 'M-9 -1 L-10.5 -18 Q0 -22.5 10.5 -18 L9 -1Z', body, 'M-9 -1 L-10.5 -18 L-5 -20 L-4 -1Z', undefined, 0);
  c.fillStyle = band; sh(c, 'M-9 -1.5 L-9.6 -8 Q0 -5 9.6 -8 L9 -1.5Z', band, 0);
  sh(c, 'M4 -10 L4.6 -17 L7.4 -17.6 L7 -10.4Z', lt(body, .5), 0);
  ln(c, 'M-9 -1 L-10.5 -18 Q0 -22.5 10.5 -18 L9 -1', INK, 3);
  sh(c, 'M-15 -2.5 Q0 4 15 -2.5 Q16.5 .5 13 2.2 Q0 6.6 -13 2.2 Q-16.5 .5 -15 -2.5Z', body, 3);
}
export function drawHat(ctx: C, x: number, y: number, rot: number, scale: number): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale); ctx.translate(0, 9); hatShape(ctx); ctx.restore();
}

export function drawBalloon(ctx: C, x: number, y: number, time: number, color: string): void {
  ctx.save(); ctx.translate(x, y); shadow(ctx, 0, 20, 12, 5);
  const b = sin(time * 2.2 + x) * 4; ctx.translate(sin(time * 1.3 + y) * 2, b - 20); ctx.rotate(sin(time * 1.7 + x) * 0.08);
  ctx.beginPath(); ctx.moveTo(0, 22); ctx.quadraticCurveTo(sin(time * 3 + x) * 8, 32, 0, 42); ctx.lineWidth = 2.5; ctx.strokeStyle = PAL.cream; ctx.lineCap = 'round'; ctx.stroke();
  sh(ctx, 'M-5 25 L0 19 L5 25Z', color, 3);
  form(ctx, 'M0 21 C-14 16 -19 3 -18 -5 C-16 -26 16 -26 18 -5 C19 3 14 16 0 21Z', color, 'M0 21 C-14 16 -19 3 -18 -5 C-17 -12 -14 -16 -10 -18 C-14 0 -2 14 9 15 Q5 19.5 0 21Z');
  E(ctx, 8, -11, 3.2, 5.5, lt(color, .75), 0, -.45); star(ctx, -1, 1, 6, lt(color, .5), 0);
  ctx.restore();
}

export function drawTicket(ctx: C, x: number, y: number, rot: number, scale: number): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);
  form(ctx, 'M-20 -11 L20 -11 L20 -4.5 A4.5 4.5 0 0 0 20 4.5 L20 11 L-20 11 L-20 4.5 A4.5 4.5 0 0 0 -20 -4.5Z', PAL.mustard, 'M-20 11 L-20 7 L20 7 L20 11Z', 'M-20 -11 L20 -11 L20 -8 L-20 -8Z', 3.5);
  ln(ctx, 'M-11 -7 L-11 -5 M-11 -1.5 L-11 1.5 M-11 5 L-11 7 M11 -7 L11 -5 M11 -1.5 L11 1.5 M11 5 L11 7', PAL.rust, 2);
  star(ctx, 0, .5, 7, PAL.tomato, 0);
  ctx.restore();
}

export function drawTomato(ctx: C, x: number, y: number, rot: number, scale: number): void {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.rotate(rot);
  ball(ctx, 0, 1, 14, 12.5, PAL.tomato);
  sh(ctx, 'M0 -9 L-9 -10 L-4 -6 L-7 0 L0 -5 L6 0 L4 -6 L9 -9Z', '#3fae6e', 2.5); ln(ctx, 'M0 -9 Q1 -14 4 -15', INK, 3.5);
  ctx.restore();
}

export function drawSplat(ctx: C, x: number, y: number, seed: number, scale: number, alpha: number): void {
  const r = rng(seed * 997 + 3); ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale * 0.78); ctx.rotate(r() * TAU); ctx.globalAlpha *= clamp(alpha);
  const n = 11, rad: number[] = []; for (let i = 0; i < n; i++) rad.push(i & 1 ? 12 + r() * 5 : 21 + r() * 11);
  const blob = (k: number) => {
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = i / n * TAU, p = rad[i % n] * k;
      if (!i) ctx.moveTo(cos(a) * p, sin(a) * p); else { const m = (i - .5) / n * TAU, qq = (rad[i - 1] + rad[i % n]) * .33 * k; ctx.quadraticCurveTo(cos(m) * qq, sin(m) * qq, cos(a) * p, sin(a) * p); }
    }
    ctx.closePath();
  };
  blob(1); ctx.fillStyle = PAL.rust; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.fill();
  for (let i = 0; i < 5; i++) { const a = r() * TAU, d = 30 + r() * 12, q = 2 + r() * 3; E(ctx, cos(a) * d, sin(a) * d, q, q, PAL.tomato, 2.5); }
  ctx.translate(1, -2); blob(.8); ctx.fillStyle = PAL.tomato; ctx.fill();
  for (let i = 0; i < 6; i++) { const a = r() * TAU, d = r() * 13; E(ctx, cos(a) * d, sin(a) * d, 2.4, 1.5, PAL.butter, 0, a); }
  ctx.restore();
}

export function drawCannonball(ctx: C, x: number, y: number, height: number, scale: number): void {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  const h = max(0, height) / (scale || 1), k = 1 / (1 + h * .004); shadow(ctx, 0, 6, 18 * k, 8 * k, .2 + .25 * k);
  ctx.translate(0, -h - 10);
  if (h > 12) { ctx.globalAlpha *= .7; ln(ctx, 'M-9 -22 L-9 -40 M0 -26 L0 -52 M9 -22 L9 -38', PAL.cream, 3); ctx.globalAlpha = 1; }
  ball(ctx, 0, 0, 16, 16, '#4a3d78'); E(ctx, 7, -7, 3, 2, '#fff', 0, .7);
  ctx.restore();
}

export function drawInk(ctx: C, x: number, y: number, rot: number, scale: number): void {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.rotate(rot); // teardrop flying towards +x
  const d = 'M-24 0 C-10 -4 -6 -12 4 -12 C12 -12 16 -6 16 0 C16 6 12 12 4 12 C-6 12 -10 4 -24 0Z';
  ln(ctx, d, PAL.cream, 9); form(ctx, d, '#4b2f86', undefined, undefined, 4); E(ctx, 8, -5, 3.6, 2.4, '#c9b4ff', 0, .5);
  E(ctx, -26, 7, 3, 3, '#4b2f86', 2.5);
  ctx.restore();
}

export function drawBanana(ctx: C, x: number, y: number, rot: number, scale: number): void {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); shadow(ctx, 0, 6, 21, 8); ctx.rotate(rot);
  const Y = PAL.mustard; // splayed peel
  form(ctx, 'M-3 -8 C-14 -8 -22 0 -25 9 C-15 9 -7 4 -1 -1Z', dk(Y, .15), undefined, 'M-21 5 C-15 5 -9 1 -4 -4 C-12 -3 -17 0 -21 5Z', 3.5);
  form(ctx, 'M3 -8 C14 -8 22 0 25 9 C15 9 7 4 1 -1Z', dk(Y, .15), undefined, 'M21 5 C15 5 9 1 4 -4 C12 -3 17 0 21 5Z', 3.5);
  form(ctx, 'M-4 -20 L4 -20 C5 -10 10 0 6 14 C1 12 -3 12 -7 14 C-10 0 -5 -10 -4 -20Z', Y, 'M-4 -20 C-5 -10 -10 0 -7 14 L-3 12.6 C-4 0 0 -10 0 -20Z', undefined, 3.5);
  sh(ctx, 'M-3.5 -20 L-3 -26 L3 -26 L3.5 -20Z', '#6b4a2a', 3);
  ctx.restore();
}

export function drawBlackTent(ctx: C, x: number, y: number, r: number, time: number): void {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, .72);
  E(ctx, 0, 0, r + 4, r + 4, INK, 0);
  const N = 14; // swirling wedges
  for (let i = 0; i < N; i += 2) {
    ctx.beginPath(); const a = time * 1.6 + i / N * TAU, st = 7;
    for (let j = 0; j <= st; j++) { const q = j / st, ang = a - (1 - q) * (1 - q) * 3.2; ctx.lineTo(cos(ang) * r * q, sin(ang) * r * q); }
    for (let j = st; j >= 0; j--) { const q = j / st, ang = a - (1 - q) * (1 - q) * 3.2 + TAU / N; ctx.lineTo(cos(ang) * r * q, sin(ang) * r * q); }
    ctx.fillStyle = mix(PAL.rust, PAL.plum, .45); ctx.fill();
  }
  E(ctx, 0, 0, r * (.5 + .03 * sin(time * 5)), r * (.5 + .03 * sin(time * 5)), 'rgba(26,18,48,.55)', 0);
  E(ctx, 0, 0, r * .3, r * .3, '#0c0718', 0);
  ctx.setLineDash([r * .34, r * .16]); ctx.lineDashOffset = -time * 40; ctx.lineWidth = 4; ctx.strokeStyle = PAL.butter; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.lineWidth = 3; ctx.strokeStyle = PAL.cream; ctx.lineCap = 'round'; ctx.globalAlpha *= .55; // streaks falling in
  for (let i = 0; i < 6; i++) { const q = 1.35 - ((time * .9 + i * .37) % 1), a = i * 2.1 + time * 1.2; if (q < .35) continue; ctx.beginPath(); ctx.arc(0, 0, r * q, a, a + .28); ctx.stroke(); }
  ctx.restore();
}
