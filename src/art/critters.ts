import type { Critter, CritterKind } from '../types';
import { PAL, POUNCE } from '../content';
import { type C, type Mood, E, INK, PI, TAU, abs, atan2, ball, clamp, col, cos, dk, ease, eye, flipScale, floor, form, hypot, limb, ln, lt, max, min, setTint, sh, shadow, sin, soft, star } from './util';
import { drawBertha, drawCritic, drawTwin } from './bosses';

/** Everything a body painter needs to know about this frame. Local space: ground y=0, up negative, r=26, facing +x. */
export interface Pose {
  c: C; t: number; time: number; ph: number; st: Critter['state']; stT: number; seed: number;
  lx: number; ly: number; mood: Mood; blink: boolean;
  /** 0..1 ramp of the wind-up / charge */
  tell: number; charge: boolean;
}

export const GAIT: Partial<Record<CritterKind, number>> = { honk: 8, seal: 6, rabbit: 6.2, mime: 3.2, bear: 7, wild: 7, snip: 12, bomb: 11, goose: 9, partyLion: 7.5, wisp: 3.4, bertha: 4, twinA: 6, twinB: 6, critic: 3 };

function honk(p: Pose) {
  const { c, ph } = p, w = sin(ph), up = p.tell * 5;
  E(c, -10, -4 - max(0, w) * 7, 11, 5.5, PAL.mustard, 4, -max(0, w) * .3); E(c, 10, -4 - max(0, -w) * 7, 11, 5.5, PAL.mustard, 4, -max(0, -w) * .3);
  c.rotate(w * .11); c.translate(0, -abs(w) * 2);
  const hug = p.charge ? 1 : p.tell, wave = sin(ph * 1.0) * 3;
  limb(c, -14, -24, -24, -22, -27 - hug * 2, -31 - wave - hug * 12, 7, PAL.tomato); E(c, -28 - hug * 2, -33 - wave - hug * 12, 5.5, 5.5, PAL.cream);
  form(c, 'M-15 -31 C-25 -18 -23 -5 -12 -5 L12 -5 C23 -5 25 -18 15 -31Z', PAL.tomato, 'M-15 -31 C-25 -18 -23 -5 -12 -5 L12 -5 C2 -6 -10 -10 -9 -31Z');
  E(c, 5, -17, 3.4, 3.4, PAL.mustard, 0); E(c, 5, -9.5, 3, 3, PAL.mustard, 0);
  limb(c, 14, -24, 24, -22, 29 + hug * 2, -30 + wave - hug * 12, 7, PAL.tomato); E(c, 30 + hug * 2, -32 + wave - hug * 12, 5.5, 5.5, PAL.cream);
  sh(c, 'M-20 -31 Q-21 -26 -14 -26 Q-10 -21 -5 -25 Q0 -20 5 -25 Q10 -21 14 -26 Q21 -26 20 -31 Q10 -38 -20 -31Z', PAL.sky, 3.5);
  c.translate(1, -up * .3);
  const hair = '#ff8b2c', puff = 'M0 8 C-10 11 -16 3 -11 -2 C-16 -10 -5 -16 0 -11 C7 -14 11 -4 7 0 C10 6 4 10 0 8Z';
  c.save(); c.translate(-19, -47); c.rotate(w * .12); sh(c, puff, hair); c.restore(); c.save(); c.translate(20, -47); c.scale(-1, 1); c.rotate(w * .12); sh(c, puff, hair); c.restore();
  ball(c, 1, -47, 18.5, 17, PAL.cream, 4, false);
  sh(c, 'M-11 -37 Q4 -34 15 -39 Q14 -29 4 -29 Q-7 -29 -11 -37Z', p.st === 'stun' ? PAL.ink : '#7a1f2c', 3);
  form(c, 'M-6 -63 L3 -80 L10 -62Z', PAL.mint, 'M-6 -63 L3 -80 L2 -63Z', undefined, 3.5); E(c, 3, -81, 3.8, 3.8, PAL.mustard, 3);
  eye(c, -6.5, -55, 6.2, p.lx, p.ly, p.mood, p.blink, .3, '#ffd3c0'); eye(c, 10.5, -55, 6.2, p.lx, p.ly, p.mood, p.blink, -.3, '#ffd3c0');
  ball(c, 3, -43, 10, 9, PAL.tomato);
}

function seal(p: Pose) {
  const { c, ph } = p, w = sin(ph), S = PAL.sky;
  c.translate(0, -4); c.rotate(w * .05 - p.tell * .25);
  if (p.charge) ln(c, 'M-44 -30 L-62 -30 M-50 -18 L-74 -18 M-46 -5 L-60 -5', PAL.cream, 3);
  c.save(); c.translate(-27, -8); c.rotate(w * .3); form(c, 'M4 -4 C-8 -14 -16 -13 -19 -8 C-13 -7 -14 -1 -20 4 C-12 8 -2 6 5 3Z', S, 'M5 3 C-2 6 -12 8 -20 4 C-10 4 0 0 5 -1Z', undefined, 4); c.restore();
  form(c, 'M-31 -9 C-26 -24 -8 -26 6 -27 C8 -44 32 -46 36 -29 C38 -16 28 -5 12 -1 C-6 2 -26 1 -31 -9Z', S, 'M-31 -9 C-26 1 -6 2 12 -1 C28 -5 38 -16 36 -29 C34 -16 20 -8 6 -8 C-8 -7 -22 -5 -31 -9Z', 'M-18 -19 C-10 -22.5 -2 -22.5 5 -23 L5 -20 C-4 -20 -11 -19 -17 -16Z');
  sh(c, 'M31 -17 C27 -9 16 -4 5 -4 C14 -9 21 -14 22 -21Z', PAL.cream, 0);
  c.save(); c.translate(4, -8); c.rotate(.2 + w * .45); form(c, 'M4 -4 C-2 4 -12 9 -20 8 C-18 0 -10 -6 -2 -8Z', S, 'M4 -4 C-2 4 -12 9 -20 8 C-10 5 -2 0 0 -6Z', undefined, 3.5); c.restore();
  eye(c, 19, -34, 5.8, p.lx, p.ly, p.mood, p.blink, .3, S);
  E(c, 34, -27, 8.5, 6.5, lt(S, .55), 3.5); E(c, 40, -30, 3.6, 3, INK, 0);
  ln(c, 'M31 -25 L22 -22 M31 -23 L24 -18', INK, 2);
  // the ball it is professionally obliged to carry
  c.translate(39, -44 - abs(sin(ph * .5)) * 3); c.rotate(ph / 3); E(c, 0, 0, 9.5, 9.5, PAL.cream, 0);
  c.fillStyle = PAL.tomato; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 9.5, i * TAU / 3, i * TAU / 3 + 1.05); c.fill(); }
  c.beginPath(); c.arc(0, 0, 9.5, 0, TAU); c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke();
}

/** A small ghost made of cold flame, with nothing touching the ground. */
function wisp(p: Pose) {
  const { c, time: T, seed } = p, G = '#9fe8ff', f = T * 6 + seed * 9, up = sin(p.ph) * 4;
  c.translate(0, -12 + up);
  const a = c.globalAlpha; c.globalAlpha = a * .22; E(c, 0, -28, 32 + sin(f) * 2, 34, G, 0); c.globalAlpha = a;
  const tip = sin(f) * 5, tail = sin(f * .8) * 4;
  c.beginPath(); c.moveTo(-20, -24);
  c.bezierCurveTo(-22, -46, -9, -50, -5 + tip * .4, -70 + sin(f * 1.3) * 3); c.bezierCurveTo(0, -60, 6, -62, 9 + tip, -57); c.bezierCurveTo(12, -48, 22, -42, 20, -24);
  c.quadraticCurveTo(19, -10, 14 + tail, -2); c.quadraticCurveTo(9, -10, 5, -9); c.quadraticCurveTo(2 + tail, 4, -4 + tail, 2); c.quadraticCurveTo(-5, -9, -9, -9); c.quadraticCurveTo(-14, -8, -17 + tail, -4); c.quadraticCurveTo(-20, -12, -20, -24); c.closePath();
  c.fillStyle = col(G); c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  E(c, 1, -25, 13, 13, '#e6fbff', 0);
  // cheeks puffed, ready to blow
  E(c, -9, -19, 4, 3, PAL.pink, 0); E(c, 13, -19, 4, 3, PAL.pink, 0);
  eye(c, -5, -30, 5.6, p.lx, p.ly, p.mood, p.blink, .3, G); eye(c, 9, -30, 5.6, p.lx, p.ly, p.mood, p.blink, -.3, G);
  E(c, 3, -17, 3.2, 3.8 + sin(f * .7), INK, 0);
}

const hopH = (ph: number) => abs(sin(ph));
function rabbit(p: Pose) {
  const { c, ph } = p, h = p.st === 'roam' || p.charge ? hopH(ph) : 0, up = cos(ph) * (sin(ph) > 0 ? 1 : -1), W = PAL.cream; // up>0 rising
  c.rotate(-up * h * .3);
  E(c, -16, -13, 6.5, 6.5, '#ffffff', 3.5);
  const ear = (x: number, a: number, far: boolean) => { c.save(); c.translate(x, -43); c.rotate(a); form(c, 'M-6 3 C-11 -14 -9 -34 0 -37 C9 -34 9 -14 6 3Z', far ? dk(W, .14) : W); sh(c, 'M-2.5 0 C-5 -14 -4 -26 0 -29 C4 -26 4 -14 2.5 0Z', PAL.pink, 0); c.restore(); };
  const droop = p.st === 'stun' ? 1 : 0, back = up * h * .5 + p.tell * -.7;
  ear(0, -.18 - max(0, back) + back * .2 - droop * 1.3, true); ear(9, .16 - max(0, back) * .8 + sin(ph) * .06 + droop * 1.2, false);
  E(c, 9, -3 + h * 3, 10, 4.8, dk(W, .14), 3.5, h * .7);
  form(c, 'M-14 -12 C-16 -30 14 -30 15 -14 C16 -2 -12 1 -14 -12Z', W, 'M-14 -12 C-12 1 16 -2 15 -14 C12 -6 -6 -4 -9 -21 C-13 -18 -14 -15 -14 -12Z');
  E(c, -4, -3 + h * 2, 12, 5.2, W, 3.8, h * .9);
  limb(c, 9, -18, 13, -15, 16, -16 - h * 5, 5, W, 3);
  ball(c, 4, -36, 16, 14, W, 4, false);
  sh(c, 'M6 -26 L-5 -30 L-4 -19 L6 -23 L15 -19 L17 -29Z', PAL.tomato, 3); E(c, 6, -24.5, 2.6, 2.6, PAL.mustard, 2);
  E(c, -4, -33, 4, 2.6, PAL.pink, 0); E(c, 15.5, -33, 3, 2.4, PAL.pink, 0);
  eye(c, -1, -41, 5.6, p.lx, p.ly, p.mood === 'open' ? 'open' : p.mood, p.blink, .3, W); eye(c, 13, -41, 5.2, p.lx, p.ly, p.mood, p.blink, -.3, W);
  sh(c, 'M5.5 -32 L10.5 -32 L10 -27 L6 -27Z', '#fff', 2); E(c, 8, -35, 2.8, 2, PAL.pink, 2);
}

function mime(p: Pose) {
  const { c, ph } = p, M = PAL.mint, step = sin(ph), push = p.charge ? 1 : p.tell;
  // the wall that is not there
  const wx = 30 + push * 4, a = .25 + .5 * max(0, sin(ph * 2)); c.save(); c.globalAlpha *= a;
  ln(c, `M30 -60 L30 -44 M30 -37 L30 -26 M30 -18 L30 -4`, '#fff', 2.5); ln(c, 'M36 -44 L41 -47 M36 -34 L42 -34 M36 -18 L41 -15', '#fff', 2.5); c.restore();
  c.rotate(-push * .12 + step * .04);
  const T = '#4a3a86';
  limb(c, -5, -16, -8, -8, -7 - step * 3, -2, 6.5, T, 3.2); limb(c, 5, -16, 8, -8, 6 + step * 3, -2, 6.5, T, 3.2);
  E(c, -5 - step * 3, -2, 7, 3.6, INK, 0); E(c, 9 + step * 3, -2, 7, 3.6, INK, 0);
  const h1 = -34 + step * 9, h2 = -20 - step * 9;
  limb(c, 6, -32, 16, h1 + 8, wx - 8, h1, 6, dk(M), 3.2); E(c, wx - 5, h1, 5, 6.5, '#ffffff', 3.2);
  const B = 'M-12 -36 C-15 -26 -13 -18 -10 -13 L11 -13 C13 -20 14 -28 11 -36Z';
  form(c, B, PAL.cream, undefined, undefined, 0);
  sh(c, 'M-13.3 -32 L12.5 -32 L13 -27.5 L-13.7 -27.5Z M-13.5 -23.5 L12.8 -23.5 L12 -19 L-12.4 -19Z M-11 -15.4 L11.5 -15.4 L11 -13 L-10 -13Z M-12 -36 L11 -36 L11.6 -35 L-12.3 -35Z', M, 0);
  ln(c, B, INK, 4); ln(c, 'M-6 -36 L-7 -14 M6 -36 L7 -14', PAL.tomato, 3);
  ball(c, 1, -47, 15.5, 14.5, '#ffffff', 4, false);
  form(c, 'M-17 -53 C-18 -66 0 -70 12 -65 C22 -61 18 -53 14 -54 C4 -58 -6 -57 -17 -53Z', M, 'M-17 -53 C-18 -59 -14 -63 -10 -65 C-12 -60 -8 -58 -4 -57 Q-11 -56 -17 -53Z', undefined, 4); ln(c, 'M1 -67 L3 -72', INK, 4);
  ln(c, 'M-4 -55 L-4 -39 M10 -55 L10 -39', INK, 2.6);
  eye(c, -4, -47, 5, p.lx, p.ly, p.mood, p.blink, .3, '#fff'); eye(c, 10, -47, 5, p.lx, p.ly, p.mood, p.blink, -.3, '#fff');
  if (push > .3) E(c, 4, -37, 3.2, 3.6, PAL.tomato, 2); else sh(c, 'M-1 -38 Q3 -40 4 -38.6 Q6 -40 9 -38 Q4 -34 -1 -38Z', PAL.tomato, 1.8);
  limb(c, 2, -30, 12, h2 + 6, wx - 7, h2, 6, M, 3.2); E(c, wx - 4, h2, 5, 6.5, '#ffffff', 3.2);
}

function bear(p: Pose) {
  const { c, ph } = p, F = PAL.fur, w = sin(ph), run = p.charge, paw = p.st === 'tell' ? max(0, sin(p.stT * 18)) : 0;
  const lw = 4.2, amp = run ? 11 : 6, foot = (x: number, s: number, shade: boolean) => {
    const y = -5 - max(0, cos(ph + s)) * (run ? 9 : 5), X = x + sin(ph + s) * amp; limb(c, x, -20, x, -12, X, y, 11, shade ? dk(F) : F, 3.6);
  };
  if (run) ln(c, 'M-38 -34 L-56 -34 M-42 -22 L-66 -22 M-38 -10 L-54 -10', PAL.cream, 3);
  if (paw > 0) { E(c, -6 - paw * 8, -3, 5, 4, PAL.butter, 2.5); E(c, -14 - paw * 10, -7, 3.4, 3, PAL.butter, 2.5); }
  c.translate(0, -abs(w) * (run ? 5 : 2)); c.rotate(run ? .1 + w * .08 : w * .035);
  foot(-14, 2, true); foot(15, 3.6, true);
  E(c, -31, -26, 5.5, 5.5, F, 3.8);
  form(c, 'M-31 -22 C-32 -42 -14 -50 4 -47 C22 -44 28 -32 26 -20 C24 -8 -4 -8 -16 -9 C-26 -10 -30 -14 -31 -22Z', F, 'M-31 -22 C-30 -14 -26 -10 -16 -9 C-4 -8 24 -8 26 -20 C16 -13 -14 -12 -25 -30 C-29 -30 -31 -26 -31 -22Z', 'M-14 -42 C-8 -45 0 -45 6 -43.5 L5 -40.5 C-1 -42 -7 -42 -12 -39.5Z', lw);
  foot(-19, 0, false);
  if (p.st === 'tell') limb(c, 12, -20, 14, -12, 16 - paw * 14, -5 - paw * 2, 11, F, 3.6); else foot(9, PI, false);
  // head hangs low in front
  const hy = p.tell * 7 + (run ? 6 : 0) + w * 1.2; c.translate(17, -36 + hy); c.rotate(p.tell * .18 + (run ? .1 : 0));
  sh(c, 'M-15 4 Q-20 10 -13 13 Q-10 20 -3 17 Q3 23 9 17 Q17 18 17 10 Q8 2 -15 4Z', PAL.cream, 3.5);
  E(c, -12, -13, 6.5, 6.5, F, 4); E(c, -12, -13, 2.8, 2.8, PAL.pink, 0); E(c, 13, -13, 6, 6, F, 4); E(c, 13, -13, 2.6, 2.6, PAL.pink, 0);
  ball(c, 1, -1, 17.5, 15, F, 4, false);
  form(c, 'M-7 -14 L-5 -26 L8 -26 L11 -14 Q2 -11 -7 -14Z', PAL.tomato, 'M-7 -14 L-5 -26 L-1 -26 L-1 -12.6Z', undefined, 3.5); ln(c, `M2 -26 Q-8 -28 ${floor(-9 + w * 2)} -20`, PAL.mustard, 2.6);
  E(c, 6, 5, 10, 7.5, lt(F, .5), 3.5);
  if (run || p.st === 'tell') { sh(c, 'M-2 5 Q6 9 14 5 Q13 14 6 14 Q-1 14 -2 5Z', '#6b1420', 2.6); sh(c, 'M1 6.8 L3 10.4 L5 7.6 M8 7.6 L10 10.4 L12 6.6', '#fff', 0); }
  else ln(c, 'M6 5 L6 8 M1 8 Q6 12 11 8', INK, 2.2);
  sh(c, 'M2.4 0 L10 0 Q10 5 6 5 Q2 5 2.4 0Z', INK, 0);
  eye(c, -5, -4, 5, p.lx, p.ly, p.mood, p.blink, .4, F); eye(c, 10, -4, 4.8, p.lx, p.ly, p.mood, p.blink, -.4, F);
}

function wild(p: Pose) {
  const { c, ph } = p, w = sin(ph), A = PAL.pink, B = PAL.mustard;
  c.translate(0, -abs(w) * 6); c.rotate(w * .16);
  limb(c, -6, -14, -12, -8, -9 - max(0, w) * 5, -3 - max(0, w) * 5, 6, A, 3.4); limb(c, 6, -14, 12, -8, 9 + max(0, -w) * 5, -3 - max(0, -w) * 5, 6, B, 3.4);
  limb(c, -12, -28, -22, -26, -25, -38 - w * 6, 6, B, 3.4); E(c, -26, -40 - w * 6, 4.6, 4.6, PAL.cream, 3.2);
  limb(c, 12, -28, 22, -26, 25, -38 + w * 6, 6, A, 3.4); E(c, 26, -40 + w * 6, 4.6, 4.6, PAL.cream, 3.2);
  const D = 'M-12 -34 C-18 -22 -16 -9 0 -9 C16 -9 18 -22 12 -34Z';
  sh(c, D, B, 0); sh(c, 'M-12 -34 C-18 -22 -16 -9 0 -9 L0 -22Z M12 -34 L0 -34 L0 -22 L15.5 -20 C15.5 -26 14 -30 12 -34Z', A, 0); ln(c, D, INK, 4);
  sh(c, 'M-18 -33 L-12 -24 L-7 -31 L0 -22 L7 -31 L12 -24 L18 -33Z', PAL.mint, 3.2);
  // cap and bells
  const horn = (d: string, f: string, bx: number, by: number, r: number) => { c.save(); c.translate(0, -50); c.rotate(r); sh(c, d, f, 4); E(c, bx, by, 4.6, 4.6, PAL.butter, 3); c.restore(); };
  horn('M-14 0 C-18 -18 -32 -16 -31 -2 C-24 -6 -20 2 -13 8Z', A, -31, 1, -w * .12); horn('M14 0 C18 -18 32 -16 31 -2 C24 -6 20 2 13 8Z', B, 31, 1, -w * .12); horn('M-10 -4 C-8 -18 -4 -24 3 -28 C2 -20 8 -14 11 -4Z', PAL.sky, 4, -30, w * .14);
  ball(c, 1, -45, 15.5, 13.5, PAL.cream, 4, false);
  sh(c, 'M-15 -48 C-13 -61 15 -61 17 -48 Q8 -55 1 -50 Q-6 -55 -15 -48Z', PAL.tomato, 3.4);
  sh(c, 'M-9 -41 Q2 -35 13 -42 Q10 -32 2 -32 Q-6 -32 -9 -41Z', '#7a1f2c', 2.8); sh(c, 'M-6 -39.4 Q2 -35.8 11 -40.4 L10 -38 Q2 -34 -5 -37.6Z', '#fff', 0);
  eye(c, -5, -46.5, 5.2, p.lx, p.ly, p.mood, p.blink, .3); eye(c, 9, -46.5, 5.2, p.lx, p.ly, p.mood, p.blink, -.3);
}

function snip(p: Pose) {
  const { c, ph } = p, Y = PAL.mustard, w = sin(ph), sp = p.charge ? 2 : 1;
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const k = sin(ph + i * 2.1 + (s > 0 ? 1 : 0)) * 3; limb(c, s * (10 + i * 2), -13, s * (20 + i * 5), -20 + i * 3, s * (22 + i * 5) + k, -2 - i * 1.5 - max(0, k) * .8, 4, dk(Y), 3); }
  c.translate(0, -abs(w) * 1.5); c.rotate(w * .04);
  limb(c, -8, -24, -9, -30, -9, -37, 4, Y, 3); limb(c, 8, -24, 9, -30, 9, -37, 4, Y, 3);
  const claw = (s: number) => {
    const snap = (sin(p.t * 9 * sp + s) * .5 + .5) * .42 + .1 + p.tell * .25;
    limb(c, s * 15, -20, s * 27, -18, s * 27, -30, 6, Y, 3.4);
    c.save(); c.translate(s * 27, -34 - p.tell * 6); c.scale(s, 1); c.rotate(.12 + w * .06);
    for (const q of [-1, 1]) { c.save(); c.rotate(q * snap); c.scale(q, 1); form(c, 'M-2 5 L-1 -27 Q8 -20 8 0 L5 6Z', '#dfe6f5', 'M5 6 L8 0 Q8 -20 -1 -27 Q5 -14 3 5Z', undefined, 3.4); c.restore(); }
    E(c, 0, 3, 7, 7, PAL.tomato, 3.6); E(c, 0, 3, 2.4, 2.4, PAL.butter, 0); c.restore();
  };
  claw(-1); claw(1);
  form(c, 'M-24 -16 C-24 -32 24 -32 24 -16 C24 -4 -24 -4 -24 -16Z', Y, 'M-24 -16 C-24 -4 24 -4 24 -16 C20 -9 -14 -8 -20 -23 C-23 -21 -24 -19 -24 -16Z', 'M4 -25 C10 -25 16 -23 18 -20 L15 -19 C12 -21 8 -22 4 -22Z');
  ln(c, 'M-9 -14 L-5 -17 L-1 -13.5 L3 -17 L7 -13.5 L11 -16.5', INK, 2.8);
  eye(c, -9, -40, 6.6, p.lx, p.ly, p.mood === 'open' ? 'narrow' : p.mood, false, .42, Y); eye(c, 9, -40, 6.6, p.lx, p.ly, p.mood === 'open' ? 'narrow' : p.mood, false, -.42, Y);
}

function bomb(p: Pose) {
  const { c, ph } = p, w = sin(ph), k = clamp(p.t / 7), rate = 3 + k * k * 22, fl = max(0, sin(p.t * rate)) ** 2 * (.25 + k * .75), panic = k > .55;
  E(c, -9, -4 - max(0, w) * 6, 8.5, 5, PAL.tomato, 3.8); E(c, 10, -4 - max(0, -w) * 6, 8.5, 5, PAL.tomato, 3.8);
  c.translate(0, -abs(w) * 3); c.rotate(w * .13); const sw = 1 + fl * .07 * (1 + k); c.translate(0, -25); c.scale(sw, sw);
  // fuse
  const L = max(.06, 1 - k), pt = (u: number): [number, number] => [7 + u * 22 - u * u * 6, -19 - sin(u * 2.4) * 17 + u * 4];
  c.beginPath(); c.moveTo(...pt(0)); for (let i = 1; i <= 8; i++) c.lineTo(...pt(L * i / 8)); c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 8; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = PAL.cream; c.stroke();
  const [sx, sy] = pt(L), tw = floor(p.time * 18) % 2; star(c, sx, sy, 11 + tw * 3, PAL.tomato, 3, 7, .5, p.time * 9); star(c, sx, sy, 6 + tw * 2, PAL.butter, 0, 7, .5, -p.time * 9);
  c.save(); c.rotate(.33); form(c, 'M-8 -24 L8 -24 L8 -17 L-8 -17Z', PAL.mustard, 'M-8 -24 L-3 -24 L-3 -17 L-8 -17Z', undefined, 3.6); c.restore();
  const N = fl > .1 ? (k > .6 ? '#ff5b3a' : '#e0574a') : '#4b3a86';
  ball(c, 0, 0, 21.5, 21, N, 4.4); sh(c, 'M8 -16 C14 -14 17 -9 18 -3 L14.5 -3.5 C13.5 -8 11 -11 7 -13Z', fl > .1 ? '#fff' : '#b9a6ff', 0);
  const m: Mood = p.mood === 'open' && panic ? 'wide' : p.mood;
  eye(c, -5, -4, 6.8, p.lx, p.ly, m, p.blink, .3, N); eye(c, 10, -4, 6.8, p.lx, p.ly, m, p.blink, -.3, N);
  if (panic) sh(c, 'M-4 8 Q3 4 10 8 Q9 15 3 15 Q-3 15 -4 8Z', PAL.cream, 2.6); else ln(c, 'M-3 9 Q3 12 9 8', PAL.cream, 3);
}

function goose(p: Pose) {
  const { c, ph } = p, G = PAL.butter, w = sin(ph), bob = sin(ph * 2) * 2, O = '#ff8126';
  const ft = (x: number, s: number) => { const q = sin(ph + s), u = max(0, cos(ph + s)); limb(c, x, -14, x, -8, x + q * 8, -3 - u * 6, 3.6, O, 2.8); c.save(); c.translate(x + q * 8, -3 - u * 6); c.rotate(-u * .5); sh(c, 'M-3 -2 L10 0 L10 3.5 L-3 3Z', O, 2.8); c.restore(); };
  ft(-6, 0); ft(3, PI);
  c.rotate(w * .06 - .05);
  form(c, 'M-20 -26 C-28 -32 -34 -40 -37 -36 C-39 -32 -37 -29 -40 -27 C-42 -24 -38 -22 -39 -19 C-36 -14 -26 -14 -18 -16Z', G, 'M-18 -16 C-26 -14 -36 -14 -39 -19 C-32 -18 -26 -20 -20 -22Z');
  c.save(); c.translate(0, bob * .4); limb(c, 9, -24, 25, -32, 13 + bob, -54, 10, G, 4); c.restore();
  form(c, 'M-27 -20 C-26 -36 -2 -37 12 -30 C24 -24 18 -8 2 -8 C-14 -8 -25 -10 -27 -20Z', G, 'M-27 -20 C-25 -10 -14 -8 2 -8 C18 -8 24 -24 12 -30 C16 -16 -4 -10 -18 -17Z');
  c.save(); c.translate(-2, -25); c.rotate(-.05 + abs(w) * .16 + p.tell * .5); form(c, 'M9 -3 C0 -9 -14 -5 -23 -4 C-20 -1 -20 1 -21 4 C-16 4 -15 6 -15 9 C-6 10 8 8 9 -3Z', lt(G, .4), 'M9 -3 C8 8 -6 10 -15 9 C-4 6 4 3 5 -5Z', undefined, 3.4); c.restore();
  const hx = 15 + bob, hy = -58 + bob * .4; c.translate(hx, hy);
  sh(c, 'M-8 13 Q-2 17 5 12 L6 17 Q-1 22 -8 18Z', PAL.tomato, 3); // choker
  form(c, 'M7 -3 C14 -4 20 -1 21 1 C16 5 10 5 6 4Z', O, 'M6 4 C10 5 16 5 21 1 L8 1.5Z', undefined, 3.4);
  ball(c, 0, 0, 11, 10, G, 4, false);
  sh(c, 'M-9 -8 L-11 -19 L-5 -14 L-1 -21 L3 -14 L9 -18 L7 -8 Q-1 -11 -9 -8Z', PAL.mustard, 3.2); E(c, -1, -12.4, 2, 2, PAL.tomato, 0);
  eye(c, 3, -1, 5, p.lx, p.ly, p.mood === 'open' ? 'narrow' : p.mood, false, .12, PAL.pink); ln(c, 'M-2 -3 L-6 -6 M-1 -5 L-3.5 -9', INK, 2.2);
}

/** scalloped ruff, n bumps between radius r and roughly r + d */
const ruff = (n: number, r: number, d: number, off = 0) => {
  const at = (i: number, q: number) => { const a = (i + off) / n * TAU; return `${(cos(a) * q).toFixed(1)} ${(sin(a) * q * .94).toFixed(1)}`; };
  let s = `M${at(0, r)}`; for (let i = 0; i < n; i++) s += `Q${at(i + .5, r + d * 2)} ${at(i + 1, r)}`; return s + 'Z';
};
const MANE = ruff(10, 23, 8), MANE_IN = ruff(10, 19, 5, .5), TUFT = 'M-3 9 C-12 5 -12 -4 -7 -8 C-6 -5 -5 -4 -4 -4 C-4 -10 0 -14 4 -16 C4 -12 5 -10 6 -8 C11 -4 11 5 3 9Z', MANE_SHADE = 'M-24 -4 C-25 16 -8 27 8 24 C18 22 24 14 25 5 C14 15 -8 16 -24 -4Z';
function partyLion(p: Pose) {
  const { c, ph } = p, F = PAL.pink, M = '#d6337c', w = sin(ph), run = p.charge, blow = run ? 1 : p.tell;
  const foot = (x: number, s: number, shade: boolean) => {
    const X = run ? x + (x > 0 ? 9 : -9) : x + sin(ph + s) * 6, y = run ? -9 : -5 - max(0, cos(ph + s)) * 6;
    limb(c, x, -20, x, -12, X, y, 9, shade ? dk(F) : F, 3.6); E(c, X + 3, y + 1.5, 7, 4.6, shade ? dk(F) : F, 3.4);
  };
  if (run) ln(c, 'M-42 -38 L-60 -38 M-46 -26 L-70 -26 M-42 -14 L-58 -14', PAL.cream, 3);
  c.translate(0, -abs(w) * 2.5); c.rotate(run ? -.12 : w * .05 + p.tell * .1);
  // tail, with a bow because it is that sort of evening
  const ty = -50 + sin(ph * .8) * 5; limb(c, -24, -26, -44, -24, -41, ty + 8, 5, F, 3.4); c.save(); c.translate(-41, ty); c.rotate(cos(ph * .8) * .15); form(c, TUFT, M, 'M-3 9 C-12 5 -12 -4 -7 -8 C-8 2 -2 6 3 9Z', undefined, 3.8); sh(c, 'M0 10 L-8 5.5 L-8 14.5Z M0 10 L8 5.5 L8 14.5Z', PAL.mint, 2.8); c.restore();
  foot(-12, 2, true); foot(14, 3.6, true);
  form(c, 'M-28 -22 C-30 -38 -14 -45 2 -43 C20 -41 25 -30 23 -19 C20 -9 -4 -9 -15 -9 C-24 -10 -27 -14 -28 -22Z', F, 'M-28 -22 C-27 -14 -24 -10 -15 -9 C-4 -9 20 -9 23 -19 C14 -13 -12 -13 -22 -29 C-26 -29 -28 -26 -28 -22Z', 'M-14 -38 C-8 -41 -2 -41 3 -40 L2 -37 C-3 -38 -8 -38 -12 -35.5Z', 4.2);
  foot(-18, 0, false); foot(8, PI, false);
  c.translate(12, -42 + p.tell * 6 + w * 1.4); c.rotate(p.tell * .14 - w * .06);
  form(c, MANE, M, MANE_SHADE); sh(c, MANE_IN, lt(M, .28), 0);
  E(c, -14, -15, 6, 6, F, 3.8); E(c, -14, -15, 2.6, 2.6, M, 0); E(c, 15, -15, 5.8, 5.8, F, 3.8); E(c, 15, -15, 2.5, 2.5, M, 0);
  ball(c, 1, 0, 17, 15.5, F, 4, false);
  // party hat
  c.save(); c.translate(-1, -14); c.rotate(-.16 + w * .05);
  const hat = 'M-11.5 1 L1 -31 L12.5 1 Q0 6 -11.5 1Z';
  sh(c, hat, PAL.sky, 0); sh(c, 'M-8.4 -7 L-5.3 -15 L6.9 -15 L9.7 -7 Q1 -3.5 -8.4 -7Z M-2.6 -22 L1 -31 L4.3 -22 Q1 -20.5 -2.6 -22Z', PAL.mustard, 0); ln(c, hat, INK, 3.8);
  const flop = sin(ph + 1) * 1.5; star(c, 1 + flop, -33, 8.5, PAL.cream, 3, 8, .62, p.time * 1.5); c.restore();
  E(c, 6, 7, 10.5, 7.5, PAL.cream, 3.5);
  E(c, -8, 5, 3.6, 2.4, M, 0);
  if (blow > .05) { // party horn: unrolls as a warning, straight out while it pounces
    const L = 8 + blow * 24, y = 9; limb(c, 11, y, 11 + L * .5, y - 1, 11 + L, y - 2, 5.5, PAL.mint, 3);
    for (let i = 0; i < 3; i++) if (L > 9 + i * 8) ln(c, `M${15 + i * 8} ${y - 2.5} l0 4.5`, PAL.tomato, 3);
    if (blow < 1) { E(c, 12 + L, y - 5, 5.5, 5.5, PAL.mint, 3); E(c, 12 + L, y - 5, 1.8, 1.8, PAL.tomato, 0); }
  } else { sh(c, 'M0 8.5 Q6 11.5 13 8 Q12 15.5 6.5 15.5 Q1 15.5 0 8.500Z', '#7a1f4c', 2.6); sh(c, 'M2.5 10 L4 13 L5.6 10.600Z M8 10.6 L9.6 13 L11 9.700Z', '#fff', 0); }
  sh(c, 'M2 1.5 L10.5 1.5 Q10.5 7 6.2 7 Q2 7 2 1.500Z', INK, 0);
  eye(c, -4.5, -4, 5.6, p.lx, p.ly, p.mood, p.blink, .3, F); eye(c, 10.5, -4, 5.3, p.lx, p.ly, p.mood, p.blink, -.3, F);
}
function sparkles(c: C, t: number, seed: number) {
  for (let i = 0; i < 4; i++) { const u = (t * .9 + i * .25 + seed) % 1, n = floor(t * .9 + i * .25 + seed), a = (n * 2.4 + i * 1.7), s = sin(u * PI); star(c, cos(a) * 34, -30 + sin(a) * 30, 9 * s, '#fffbe6', 2.4 * s, 4, .3, -PI / 2); }
}

const PAINT: Record<string, (p: Pose) => void> = { honk, seal, rabbit, mime, bear, wild, snip, bomb, goose, partyLion, wisp, bertha: drawBertha, twinA: p => drawTwin(p, true), twinB: p => drawTwin(p, false), critic: drawCritic };
const BASE_R: Partial<Record<CritterKind, number>> = { bertha: 70, twinA: 44, twinB: 44, critic: 70 };
const HEAD: Partial<Record<CritterKind, number>> = { bertha: 168, critic: 212, twinA: 122, twinB: 122, seal: 60, bear: 72, snip: 62, bomb: 62, rabbit: 72, partyLion: 92 };
const HEADX: Partial<Record<CritterKind, number>> = { bertha: 44, seal: 20, bear: 14, partyLion: 12 };

// ---------------------------------------------------------------- walk-cycle sheets
// The common critters appear by the dozen, so their roam cycle is baked once per size bucket (a few cells per
// frame, never touched again once complete) and blitted. Every other state is drawn live.
const HALF: Partial<Record<CritterKind, [number, number]>> = { honk: [46, 92], seal: [62, 70], rabbit: [38, 92], mime: [50, 80], bear: [48, 70], wild: [52, 92] };
const FRAMES = 20, FLOOR_PAD = 14;
interface Sheet { cv: HTMLCanvasElement; c: C; n: number; w: number; h: number; q: number }
const sheets = new Map<string, Sheet>();
export function resetSheets() { for (const s of sheets.values()) s.cv.width = s.cv.height = 0; sheets.clear(); }
let budget = 0, budgetTime = -1;
const LOOKS: [number, boolean][] = [[-.6, false], [0, false], [.6, false], [0, true]];
function sheetFor(kind: CritterKind, px: number, time: number): Sheet | null {
  if (px > 3.2) return null;
  const q = px <= 1.05 ? 1 : px <= 1.55 ? 1.5 : px <= 2.1 ? 2 : 3, key = kind + q, H = HALF[kind]!; let sheet = sheets.get(key);
  if (!sheet) {
    if (sheets.size >= 15) { const [k0, old] = sheets.entries().next().value!; old.cv.width = old.cv.height = 0; sheets.delete(k0); }
    const w = Math.ceil(H[0] * 2 * q), h = Math.ceil((H[1] + FLOOR_PAD) * q), cv = document.createElement('canvas'); cv.width = w * FRAMES; cv.height = h * LOOKS.length;
    sheet = { cv, c: cv.getContext('2d')!, n: 0, w, h, q }; sheets.set(key, sheet);
  }
  if (time !== budgetTime) { budgetTime = time; budget = 5; }
  while (sheet.n < FRAMES * LOOKS.length && budget > 0) {
    budget--; const f = sheet.n % FRAMES, l = floor(sheet.n / FRAMES), c = sheet.c, ph = f / FRAMES * TAU, [ly, blink] = LOOKS[l]; sheet.n++;
    c.save(); c.beginPath(); c.rect(f * sheet.w, l * sheet.h, sheet.w, sheet.h); c.clip(); c.translate((f + .5) * sheet.w, l * sheet.h + H[1] * q); c.scale(q, q);
    PAINT[kind]({ c, t: ph, time: ph, ph, st: 'roam', stT: 1, seed: 0, lx: .62, ly, mood: 'open', blink, tell: 0, charge: false }); c.restore();
  }
  return sheet.n >= FRAMES * LOOKS.length ? sheet : null;
}

export function drawCritter(ctx: C, k: Critter, time: number): void {
  if (k.scale <= 0.01) return;
  const boss = k.kind === 'bertha' || k.kind === 'critic' || k.kind === 'twinA' || k.kind === 'twinB';
  const s = k.r / (BASE_R[k.kind] ?? 26) * k.scale, sp = hypot(k.vx, k.vy);
  const useV = abs(k.vx) > 12 && k.state !== 'charge' && k.state !== 'tell', dir = useV ? k.vx : cos(k.face);
  const { s: S, dt } = soft(k, dir, time, abs(cos(useV ? atan2(k.vy, k.vx) : k.face)) < .14);
  const st = k.state, stun = st === 'stun', t = k.t + k.seed * 7, still = stun || st === 'tell';
  let ph = t * (GAIT[k.kind] ?? 7) * (st === 'charge' ? 1.8 : 1); if (still) ph = 0;
  let lift = 0, sq = k.squash, dx = 0, tell = 0;
  if (st === 'enter') { const u = clamp(k.stateT / .42); lift = (1 - u * u) * k.r * 7; sq += u < 1 ? -.25 : sin(min(1, (k.stateT - .42) / .3) * PI) * .35; }
  if (st === 'tell') { tell = ease(k.stateT / .3); dx = sin(k.stateT * 75) * 1.6 * (boss ? 1.4 : 1); sq += .1 * tell; }
  if (k.kind === 'rabbit' && (st === 'roam' || st === 'charge')) { const h = hopH(ph); lift += h * 24 * s; sq += h < .25 ? (.25 - h) * .9 : -.1 * h; }
  if (st === 'roam' && !boss && k.kind !== 'rabbit') sq += sin(ph * 2) * .03;
  if (st === 'charge') sq -= .06;
  if (st === 'charge' && k.kind === 'partyLion') lift += sin(clamp(k.stateT / POUNCE) * PI) * 34 * s;
  const tiltV = sp > 5 && k.kind === 'seal' ? clamp(atan2(k.vy, abs(k.vx) + 30), -1.1, 1.1) * .62 : 0; S.rot += (tiltV - S.rot) * min(1, dt * 10);
  // look along velocity / intent
  const bt = (t * .31) % 1, blink = bt < .045 || (bt > .09 && bt < .12), fl = flipScale(S.flip);
  const pose: Pose = { c: ctx, t: k.kind === 'bomb' ? k.t : t, time, ph, st, stT: k.stateT, seed: k.seed, lx: clamp(abs(cos(k.face)) * .75 + sin(t * 1.7) * .15, -1, 1), ly: sin(k.face) * .7 + cos(t * 1.3) * .12, mood: stun ? 'dizzy' : st === 'tell' || st === 'charge' ? 'narrow' : st === 'enter' ? 'wide' : 'open', blink, tell, charge: st === 'charge' };

  ctx.save();
  ctx.translate(k.x, k.y + k.r * .5);
  const f = 1 / (1 + lift / k.r * .22), sw = boss ? (k.kind === 'bertha' ? 1.25 : 1) : k.kind === 'bear' || k.kind === 'seal' ? 1.15 : .95;
  shadow(ctx, 0, 0, k.r * sw * f * k.scale, k.r * .36 * f * k.scale);
  ctx.save();
  ctx.translate(dx * s, -lift);
  if (stun) ctx.rotate(sin(time * 5 + k.seed * 6) * .1);
  ctx.scale(fl * s * (1 + sq * .55), s * (1 - sq * .55));
  if (S.rot) ctx.rotate(S.rot);
  const H = HALF[k.kind], m = H && st === 'roam' && k.flash <= .03 ? ctx.getTransform() : null;
  const sheet = m ? sheetFor(k.kind, k.r / 26 * deviceScale(m, fl * s * (1 + sq * .55), s * (1 - sq * .55)), time) : null;
  if (H && sheet) {
    const f = floor((((ph / TAU) % 1) + 1) % 1 * FRAMES), l = blink ? 3 : pose.ly < -.3 ? 0 : pose.ly > .3 ? 2 : 1;
    ctx.drawImage(sheet.cv, f * sheet.w, l * sheet.h, sheet.w, sheet.h, -sheet.w / 2 / sheet.q, -H[1], sheet.w / sheet.q, sheet.h / sheet.q);
  } else {
    if (k.flash > .03) setTint(k.flash);
    PAINT[k.kind](pose);
    setTint();
  }
  ctx.restore();
  ctx.scale(s, s);
  if (k.kind === 'goose') sparkles(ctx, time, k.seed);
  if (stun) {
    const hy = -(HEAD[k.kind] ?? 76), bs = boss ? 1.9 : 1, X = (HEADX[k.kind] ?? 0) * fl; ctx.translate(X, hy);
    for (let i = 0; i < 4; i++) { const a = time * 5 + i * TAU / 4; star(ctx, cos(a) * 21 * bs, sin(a) * 6 * bs, (6.5 + sin(a) * 1.6) * bs, i & 1 ? PAL.cream : PAL.mustard, 2.8 * bs, 5, .5, a); }
  }
  ctx.restore();
}
/** device pixels per world unit, undoing our own local scale */
function deviceScale(m: DOMMatrix, sx: number, sy: number) { return Math.sqrt(abs(m.a * m.d - m.b * m.c) / abs(sx * sy)); }
