import type { CharacterId, Player } from '../types';
import { PAL } from '../content';
import { hatShape } from './things';
import { type C, type Mood, E, INK, PI, TAU, abs, ball, clamp, cos, dk, eye, flipScale, floor, form, leg, limb, ln, lt, max, min, sh, shadow, sin, soft, star } from './util';

interface Rig { c: C; t: number; time: number; mood: Mood; blink: boolean; dead: boolean; dash: boolean; sway: number; wind: number; w: number }
interface Skin {
  legs: string; boot: string; sleeve: string; glove: string; tyre: string; hatY: number;
  /** drawn behind torso (tails, capes) */ back?(r: Rig): void;
  torso(r: Rig): void; head(r: Rig): void; prop?(r: Rig, hx: number, hy: number): void;
}
const face = (r: Rig, skin: string, x1 = -1, x2 = 9, y = -77, s = 4.8) => { eye(r.c, x1, y, s, .7, 0, r.mood, r.blink, .3, skin); eye(r.c, x2, y, s, .7, 0, r.mood, r.blink, -.3, skin); };
/** coat tail flapping behind: swings with wind */
function tails(r: Rig, f: string, lining: string, L = 1) {
  const { c } = r, a = .5 + r.wind * .55 + sin(r.time * 9) * .1;
  for (const [o, k] of [[.22, lining], [0, f]] as const) { c.save(); c.translate(-6, -50); c.rotate(a * .9 - o); c.scale(1, L); form(c, 'M-6 -4 C-10 10 -11 20 -8 30 L0 24 L6 27 C7 14 8 6 7 -2Z', k, k === f ? 'M-6 -4 C-10 10 -11 20 -8 30 L-4 27 C-5 16 -3 6 -1 -3Z' : undefined, undefined, 3.4); c.restore(); }
}

const SKINS: Record<CharacterId, Skin> = {
  barnaby: {
    legs: PAL.cream, boot: '#3a2b6b', sleeve: PAL.tomato, glove: '#ffffff', tyre: PAL.mustard, hatY: -87,
    back: r => tails(r, PAL.tomato, PAL.mustard),
    torso: ({ c }) => {
      form(c, 'M-9 -65 C-15 -56 -14 -46 -12 -40 L11 -40 C14 -48 14 -58 9 -65Z', PAL.tomato, 'M-9 -65 C-15 -56 -14 -46 -12 -40 L-4 -40 C-8 -48 -7 -58 -4 -65Z');
      sh(c, 'M1 -65 L4 -47 L10 -63Z', PAL.cream, 2.6); ln(c, 'M-3 -57 L-1 -57 M-3 -50 L0 -50', PAL.mustard, 3); sh(c, 'M-12.6 -45 L12.6 -45 L11.6 -40 L-12 -40Z', PAL.mustard, 2.8);
      E(c, -9, -63, 5, 3.4, PAL.mustard, 2.6);
    },
    head: r => {
      const { c } = r, S = '#ffd2a8'; E(c, -10, -73, 3.4, 4.4, S, 2.8); ball(c, 2, -75, 12.5, 12.5, S, 3.6, false);
      sh(c, 'M-11 -77 C-11 -89 13 -90 13.5 -82 Q2 -85 -6 -81 L-7 -74 L-10.6 -74Z', '#6b2f1c', 2.6); face(r, S, -.5, 9.5, -77.5, 4.8);
      E(c, 6, -71.5, 4.4, 3.4, '#ffb58a', 2.4);
      const m = sin(r.time * 6) * .1; for (const s of [-1, 1]) { c.save(); c.translate(6, -67); c.scale(s, 1); c.rotate(-m); sh(c, 'M0 -1.5 C5 -4 9 1 13 -2 C16 -5 14 -9 11 -8 C16 -13 21 -6 17 -1 C13 5 4 4 0 2Z', '#6b2f1c', 2.4); c.restore(); }
      if (r.dead) E(c, 5, -62.5, 3, 3, '#6b1420', 2);
      sh(c, 'M-2 -64 L4 -61 L10 -64 L10 -57 L4 -60 L-2 -57Z', '#3a2b6b', 2.4);
    },
  },
  twyla: {
    legs: '#ffe3ea', boot: PAL.pink, sleeve: '#b9744a', glove: '#b9744a', tyre: PAL.mint, hatY: -88,
    torso: r => {
      const { c } = r, f = sin(r.time * 9) * .06;
      form(c, 'M-6 -64 C-9 -56 -7 -50 -8 -43 L8 -43 C7 -50 9 -56 6 -64Z', PAL.pink, 'M-6 -64 C-9 -56 -7 -50 -8 -43 L-2 -43 C-4 -52 -3 -58 -2 -64Z', undefined, 3.4); star(c, 1, -55, 4, PAL.butter, 0);
      c.save(); c.translate(0, -44); c.rotate(f - r.wind * .08); form(c, 'M-7 -3 C-20 -3 -27 4 -24 8 Q-19 6 -16 11 Q-11 7 -7 12 Q-2 8 2 12 Q7 7 11 11 Q15 6 20 8 C24 3 17 -3 7 -3Z', PAL.mint, 'M-24 8 Q-19 6 -16 11 Q-11 7 -7 12 Q-2 8 2 12 Q7 7 11 11 Q15 6 20 8 Q0 1 -24 8Z', undefined, 3.4); c.restore();
    },
    head: r => {
      const { c } = r, S = '#b9744a', H = '#4a2557'; ball(c, -10, -86, 7.5, 7, H, 3.4); ln(c, 'M-6 -80 L-9 -80', PAL.mustard, 4);
      ball(c, 2, -75, 11.5, 12, S, 3.6, false); sh(c, 'M-10 -74 C-12 -90 13 -91 14 -78 C8 -80 2 -86 0 -86 C0 -80 -5 -76 -10 -74Z', H, 3);
      E(c, -3, -69, 3, 2, '#e98a78', 0); E(c, 11.5, -69, 2, 2, '#e98a78', 0); face(r, S, 0, 9.5, -76, 4.6); ln(c, 'M-4 -79 L-7 -81 M13 -79 L15 -81', INK, 2);
      if (r.dead) E(c, 6, -67, 3, 3.6, '#6b1420', 2); else ln(c, 'M3 -68 Q6 -65.5 9 -68', INK, 2.2);
      E(c, -7, -67.5, 2, 2, PAL.mustard, 1.6);
    },
    prop: (r, hx, hy) => { // parasol, her entire safety plan
      const { c } = r; c.save(); c.translate(hx, hy); c.rotate(.32 + r.sway * .3 + sin(r.time * 2.4) * .06); ln(c, 'M0 8 L0 -30', INK, 5.5); ln(c, 'M0 7 L0 -29', PAL.butter, 2);
      c.translate(0, -26); const D = 'M-22 0 C-20 -20 20 -20 22 0 Q17 -5 11 0 Q5 -5 0 0 Q-5 -5 -11 0 Q-17 -5 -22 0Z'; sh(c, D, PAL.tomato, 0); sh(c, 'M-11 0 C-10 -9 -4 -15 0 -15 C-14 -16 -20 -10 -22 0 Q-17 -5 -11 0Z M11 0 C10 -9 4 -15 0 -15 L0 0 Q5 -5 11 0Z', PAL.cream, 0); ln(c, D, INK, 3.4); ln(c, 'M0 -15 L0 -20', INK, 4); c.restore();
    },
  },
  fuse: {
    legs: PAL.mustard, boot: PAL.tomato, sleeve: PAL.mustard, glove: PAL.tomato, tyre: PAL.tomato, hatY: -90,
    back: ({ c, time, wind }) => { c.save(); c.translate(-8, -62); c.rotate(.5 + wind * .6 + sin(time * 10) * .09); form(c, 'M-4 -2 C-12 10 -13 20 -11 32 Q-6 27 -3 32 Q1 27 6 31 C7 18 6 8 6 0Z', PAL.sky, 'M-4 -2 C-12 10 -13 20 -11 32 Q-8 29 -6 29 C-6 18 -3 8 0 -1Z', undefined, 3.4); c.restore(); },
    torso: ({ c }) => {
      form(c, 'M-10 -65 C-16 -56 -14 -46 -11 -40 L11 -40 C14 -47 15 -57 10 -65Z', PAL.mustard, 'M-10 -65 C-16 -56 -14 -46 -11 -40 L-4 -40 C-9 -48 -8 -58 -5 -65Z');
      sh(c, 'M4 -61 L-3 -51 L2 -51 L-1 -43 L9 -53 L4 -53 L8 -61Z', PAL.tomato, 2.2); ln(c, 'M-9 -64 Q0 -59 10 -64', PAL.sky, 5);
    },
    head: r => {
      const { c } = r, S = '#f0b48a', N = '#4b3a86';
      ln(c, 'M-10 -86 C-18 -90 -20 -98 -26 -97', INK, 7); ln(c, 'M-10 -86 C-18 -90 -20 -98 -26 -97', PAL.cream, 3); const k = floor(r.time * 16) % 2; star(c, -27, -97, 8.5 + k * 2, PAL.tomato, 2.6, 7, .5, r.time * 8); star(c, -27, -97, 4.6 + k, PAL.butter, 0, 7, .5);
      ball(c, 1, -76, 15, 14.5, N, 3.8); sh(c, 'M-6 -72 C-7 -80 15 -81 15.5 -73 C15 -65 9 -62 5 -62 C-2 -62 -5 -66 -6 -72Z', S, 3);
      ln(c, 'M-13 -79 L14 -80', PAL.tomato, 4); E(c, -1, -76, 8, 7.6, PAL.mustard, 2.4); E(c, 12, -76, 7.4, 7.4, PAL.mustard, 2.4); face(r, PAL.butter, -1, 12, -76, 4.5);
      if (r.dead || r.dash) sh(c, 'M1 -68 L11 -68 Q10 -63 6 -63 Q2 -63 1 -68Z', '#6b1420', 2.2); else { sh(c, 'M1 -68.5 Q6 -67 11 -69 Q10 -64 6 -64 Q2 -64 1 -68.5Z', '#fff', 2.2); }
      sh(c, 'M4 -90 L8 -89 L13 -84 L10 -83Z', lt(N, .5), 0);
    },
  },
  marcel: {
    legs: '#4a3a86', boot: '#2c2154', sleeve: PAL.cream, glove: '#ffffff', tyre: PAL.cream, hatY: -88,
    torso: ({ c }) => {
      const D = 'M-8 -65 C-12 -56 -11 -48 -10 -41 L10 -41 C11 -48 12 -57 8 -65Z'; sh(c, D, PAL.cream, 0); sh(c, 'M-9.6 -61 L9.7 -61 L10.4 -57.4 L-10.6 -57.4Z M-11 -53.6 L11 -53.6 L10.8 -50 L-10.8 -50Z M-10.4 -46.6 L10.4 -46.6 L10 -43 L-10 -43Z', '#3a2b6b', 0); ln(c, D, INK, 3.8); ln(c, 'M-5 -65 L-6 -42 M7 -65 L7 -42', PAL.tomato, 3); sh(c, 'M-7 -66 L9 -66 L5 -60 L10 -56 L1 -60 L-4 -57 L-1 -61Z', PAL.tomato, 2.4);
    },
    head: r => {
      const { c } = r; ball(c, 2, -75, 12, 12.5, '#ffffff', 3.6, false);
      form(c, 'M-13 -80 C-15 -91 0 -94 11 -90 C19 -87 17 -80 13 -80 C5 -84 -5 -84 -13 -80Z', PAL.tomato, 'M-13 -80 C-14 -86 -11 -89 -8 -90 C-9 -86 -6 -83.6 -2 -83 Q-8 -82.5 -13 -80Z', undefined, 3.4);
      ln(c, 'M-1 -84 L-1 -68 M10 -83 L10 -68', INK, 2.2); face(r, '#fff', -1, 10, -76, 4.4);
      if (r.dead) E(c, 5, -66, 3.4, 4, PAL.ink, 1); else sh(c, 'M1 -67.5 Q4 -69.5 5 -68 Q7 -69.5 9.6 -67.5 Q5 -64 1 -67.5Z', PAL.tomato, 1.6); E(c, -5, -69, 2.6, 1.8, PAL.pink, 0);
    },
  },
  pigeons: {
    legs: '#ff8a4a', boot: '#ff8a4a', sleeve: '#cfa065', glove: '#8d9bc4', tyre: PAL.sky, hatY: -92,
    back: r => tails(r, '#cfa065', PAL.tomato, 1.1),
    torso: r => {
      const { c } = r, K = '#cfa065';
      form(c, 'M-10 -66 C-19 -54 -18 -42 -16 -33 L15 -33 C18 -42 18 -54 10 -66Z', K, 'M-10 -66 C-19 -54 -18 -42 -16 -33 L-7 -33 C-11 -44 -10 -56 -5 -66Z', undefined, 3.8);
      // middle pigeon runs communications
      E(c, 4, -49, 9.5, 8.5, INK, 0); ball(c, 4, -49 + sin(r.time * 5) * .8, 7.6, 7, '#b7a4dc', 0, false); eye(c, 1, -51, 3, .6, .2, r.mood, sin(r.time * 1.3) > .96); eye(c, 8, -51, 3, .6, .2, r.mood, sin(r.time * 1.3) > .96); sh(c, 'M3 -48.5 L11 -46 L3.5 -44.6Z', PAL.mustard, 2);
      sh(c, 'M-15.5 -40 L16 -40 L15.6 -35.5 L-16 -35.5Z', '#8a5a34', 2.6); sh(c, 'M1 -41 L8 -41 L8 -34.6 L1 -34.6Z', PAL.mustard, 2.4);
      sh(c, 'M-10 -67 L-15 -58 L-5 -57 L1 -62 L8 -57 L15 -60 L10 -67Z', lt(K, .3), 3);
    },
    head: r => {
      const { c } = r, B = '#8d9bc4', bob = sin(r.w * 2) * 1.6; c.save(); c.translate(bob, 0);
      form(c, 'M-10 -62 C-14 -74 -11 -91 2 -91 C15 -91 16 -78 12 -70 L12 -62 Q0 -57 -10 -62Z', B, 'M-10 -62 C-14 -74 -11 -90 -2 -90.6 C-8 -82 -7 -70 -3 -60 Q-7 -60 -10 -62Z', undefined, 3.6);
      sh(c, 'M-9.6 -66 Q1 -61 12 -67 L12 -62 Q0 -57 -10 -62Z', '#5fc7a0', 0); ln(c, 'M-10.4 -66 Q1 -61 12 -67', '#c78be0', 2.6);
      sh(c, r.dead ? 'M8 -80 L22 -81 L10 -76 L20 -71 L8 -73Z' : 'M9 -80 C16 -80 21 -76 21 -74 L9 -73Z', PAL.mustard, 2.8); E(c, 9, -80, 3, 2, '#fff', 1.6);
      eye(c, 1, -80, 5.6, .6, .1, r.mood, r.blink, .2, B); eye(c, 11.5, -83, 4, .6, .1, r.mood, r.blink, -.2, B); c.restore();
    },
  },
};

export function drawPlayer(ctx: C, p: Player, time: number): void {
  const K = SKINS[p.char], right = cos(p.angle), vert = sin(p.angle);
  const { s: S, dt } = soft(p, right, time, abs(right) < .15);
  const dash = p.dashT > 0, dead = p.dead, sp = clamp(Math.hypot(p.vx, p.vy) / 300);
  const wantRot = dead ? 0 : p.lean * (vert > .7 ? -.34 : .34) + (dash ? right * .3 : right * .06 * sp);
  const old = S.rot; S.rot += (wantRot - S.rot) * min(1, dt * 14);
  // hat stack follow-through: spring driven by lean change and sideways acceleration
  const ax = clamp((p.vx - S.pvx) * .012, -1, 1); S.pvx = p.vx;
  if (dt > 0) { S.bv += (-S.bend * 90 - S.bv * 5.5) * dt - (S.rot - old) * 7 - ax * 1.6; S.bend = clamp(S.bend + S.bv * dt, -.55, .55); }
  S.wx += (abs(right) - S.wx) * min(1, dt * 12);

  ctx.save(); ctx.translate(p.x, p.y);
  shadow(ctx, 0, 3, 22, 7.5, .36);
  if (p.invuln > 0 && !dead && sin(time * 34) > .15) ctx.globalAlpha *= .32;
  if (dash && !dead) { ctx.save(); ctx.scale(right < 0 ? -1 : 1, 1); ln(ctx, 'M-30 -74 L-58 -74 M-30 -54 L-72 -54 M-26 -34 L-60 -34 M-24 -14 L-48 -14', PAL.cream, 3.4); ctx.restore(); }
  const fl = flipScale(S.flip), sq = p.squash - (dash ? .16 : 0);
  const mood: Mood = dead ? 'dizzy' : dash ? 'narrow' : p.invuln > 1 ? 'wide' : 'open', bt = (p.t * .29) % 1;
  const rig: Rig = { c: ctx, t: p.t, time, mood, blink: bt < .04, dead, dash, sway: S.rot * (fl < 0 ? -1 : 1), wind: dash ? 1.3 : sp * .8, w: p.wheel };

  if (dead) { // wheel goes its own way
    ctx.save(); ctx.translate(-34 * fl, -14 - abs(sin(time * 5)) * 8); ctx.rotate(time * 3); wheel(ctx, K.tyre, time * 9, 1); ln(ctx, 'M0 0 L0 -30', INK, 7); ln(ctx, 'M0 0 L0 -30', '#cfd6ea', 3); sh(ctx, 'M-9 -32 L9 -32 L7 -27 L-7 -27Z', PAL.tomato, 3); ctx.restore();
    ctx.translate(0, -52 - abs(sin(time * 6)) * 10); ctx.rotate(sin(time * 7) * .5); ctx.translate(0, 52);
  } else ctx.rotate(S.rot);
  ctx.scale(fl * (1 + sq * .5), 1 - sq * .5);

  const W = 14, cy = -W, a = p.wheel, wx = .42 + .58 * S.wx, cr = 7.5;
  const f1x = cos(a) * cr * wx, f1y = cy + sin(a) * cr, bob = dead ? 0 : sin(a * 2) * 1.1, hip = -42 + bob, hipW = 3.5 * (1 - S.wx) + 1.5;
  const kick = (o: number): [number, number] => [sin(time * 17 + o) * 17, -16 + cos(time * 13 + o) * 7];
  const foot = (x: number, y: number, k: string) => { ctx.save(); ctx.translate(x, y); if (p.char === 'pigeons') sh(ctx, 'M-3 -2 L9 0 L6 2 L9 5 L-3 3Z', k, 2.6); else form(ctx, 'M-5 -5 L3 -5 Q10 -3 10 2.5 L-5 2.5Z', k, undefined, undefined, 3); ctx.restore(); };
  const lw = p.char === 'pigeons' ? 3 : 6.4, LL = 18.5;
  const [n1x, n1y] = dead ? kick(0) : [f1x + hipW, f1y - 1], [n2x, n2y] = dead ? kick(2.6) : [-f1x - hipW + 2, 2 * cy - f1y - 1];

  // far arm: balancing
  const wob = sin(time * 2.7) * 3 + sin(time * 4.3) * 1.5, sway = rig.sway;
  const armF: [number, number] = dead ? [24 + sin(time * 19) * 6, -80 + cos(time * 15) * 14] : dash ? [-24, -56] : [25, -58 - wob - sway * 24];
  const armN: [number, number] = dead ? [-24 + sin(time * 16) * 6, -80 + sin(time * 18) * 14] : dash ? [-26, -48] : [-25, -58 + wob + sway * 24];
  const holdsParasol = !!K.prop, sw = p.char === 'pigeons' ? 7.5 : 6.4;
  if (holdsParasol && !dead) { armF[0] = dash ? 8 : 24; armF[1] = dash ? -58 : -66 - sway * 8; }
  const arm = (sx: number, [hx, hy]: [number, number], shade: boolean) => {
    limb(ctx, sx, -61, (sx + hx) / 2, max(-61, hy) + 6, hx, hy, sw, shade ? dk(K.sleeve, .2) : K.sleeve, 3);
    if (p.char === 'pigeons') sh(ctx, `M${floor(hx) - 5} ${floor(hy) - 5} L${floor(hx) + (hx > 0 ? 11 : -11)} ${floor(hy) - 7} L${floor(hx) + (hx > 0 ? 7 : -7)} ${floor(hy) - 1} L${floor(hx) + (hx > 0 ? 10 : -10)} ${floor(hy) + 4} L${floor(hx) - 2} ${floor(hy) + 5}Z`, K.glove, 3);
    else E(ctx, hx, hy, 4.6, 4.6, K.glove, 3);
  };

  K.back?.(rig);
  if (holdsParasol && dead) { /* parasol lost */ } else K.prop?.(rig, armF[0], armF[1]);
  arm(6, armF, true);
  leg(ctx, hipW, hip, n2x, n2y, LL, LL, 1, lw, dk(K.legs, .22), 3); foot(n2x, n2y, dk(K.boot, .2));
  if (!dead) {
    ctx.save(); ctx.translate(0, cy); wheel(ctx, K.tyre, a, wx); ctx.restore();
    ln(ctx, 'M0 -14 L0 -40', INK, 7.5); ln(ctx, 'M0 -14 L0 -40', '#cfd6ea', 3.2);
    ctx.beginPath(); ctx.moveTo(f1x, f1y); ctx.lineTo(0, cy); ctx.lineWidth = 6.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 2.6; ctx.strokeStyle = '#cfd6ea'; ctx.stroke();
    sh(ctx, 'M-12 -42 Q0 -39 11 -42 L8 -36 Q0 -34 -8 -36Z', '#7a3b52', 3);
  }
  leg(ctx, -hipW, hip, n1x, n1y, LL, LL, 1, lw, K.legs, 3); foot(n1x, n1y, K.boot);
  ctx.translate(0, bob);
  K.torso(rig);
  arm(-6, armN, false);
  ctx.save(); ctx.translate(0, -64); ctx.scale(HS, HS); ctx.translate(0, 64); K.head(rig); ctx.restore();
  // the stack
  ctx.translate(2, -64 + (K.hatY + 64) * HS); let b = S.bend * (fl < 0 ? -1 : 1);
  if (dead) { ctx.restore(); return; }
  ctx.rotate(-.05);
  for (let i = 0; i < p.hats; i++) { ctx.save(); hatShape(ctx, HATBAND[i % HATBAND.length]); ctx.restore(); ctx.translate(0, -15.5); ctx.rotate(clamp(b * .42 + sin(time * 3.1 + i * .8) * .025 * (1 + i * .25), -.3, .3)); ctx.scale(.97, .97); b *= 1.06; }
  ctx.restore();
}
/** heads are drawn a touch oversized so faces read at gameplay scale */
const HS = 1.16;
const HATBAND = [PAL.tomato, PAL.mustard, PAL.mint, PAL.sky, PAL.pink];

function wheel(c: C, rim: string, a: number, wx: number) {
  c.save(); c.scale(wx, 1);
  c.beginPath(); c.arc(0, 0, 12.6, 0, TAU); c.fillStyle = 'rgba(26,18,48,.35)'; c.fill();
  c.beginPath(); for (let i = 0; i < 5; i++) { const q = a + i * PI / 5; c.moveTo(cos(q) * 11, sin(q) * 11); c.lineTo(-cos(q) * 11, -sin(q) * 11); } c.lineWidth = 1.7; c.strokeStyle = PAL.cream; c.stroke();
  c.beginPath(); c.arc(0, 0, 12, 0, TAU); c.lineWidth = 7.5; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2.8; c.strokeStyle = rim; c.stroke();
  c.beginPath(); c.arc(0, 0, 12, a, a + .5); c.moveTo(cos(a + PI) * 12, sin(a + PI) * 12); c.arc(0, 0, 12, a + PI, a + PI + .5); c.strokeStyle = '#fff'; c.stroke();
  c.restore(); E(c, 0, 0, 3.6, 3.6, rim, 2.6);
}
