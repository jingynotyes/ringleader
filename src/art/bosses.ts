import { PAL } from '../content';
import type { Pose } from './critters';
import { type C, E, INK, PI, abs, ball, clamp, cos, dk, eye, form, limb, ln, lt, max, outBack, quad, sh, sin, star, tube, P, col } from './util';

/** local r = 70, ground y = 0, ~190 tall */
export function drawBertha(p: Pose) {
  const { c, ph } = p, S = '#8f8ac0', SD = '#6f68a8', w = sin(ph), LW = 5.5;
  const rear = p.st === 'tell' ? outBack(p.stT / .45) : p.charge ? max(0, 1 - p.stT / .12) : 0;
  const slam = p.charge ? max(0, 1 - abs(p.stT - .18) / .12) : 0;
  const run = p.charge && p.stT > .3 ? 1.8 : 1;
  c.translate(-6, 0); if (slam > 0) c.scale(1 + slam * .1, 1 - slam * .12);
  c.rotate(w * .018);
  const lg = (x: number, s: number, far: boolean) => {
    const u = max(0, cos(ph + s)) * 9 * run, X = sin(ph + s) * 7 * run; c.save(); c.translate(x + X, -u);
    form(c, 'M-17 -52 L-16 -5 Q-16 0 -10 0 L14 0 Q19 0 18 -5 L16 -52Z', far ? SD : S, far ? undefined : 'M-17 -52 L-16 -5 Q-16 0 -10 0 L0 0 Q-6 -20 -5 -52Z', undefined, 0); ln(c, 'M-17 -44 L-16 -5 Q-16 0 -10 0 L14 0 Q19 0 18 -5 L16 -44', INK, LW);
    sh(c, 'M-8 0 Q-7 -8 -2 -8 Q2 -8 2 0Z M5 0 Q6 -8 10 -8 Q15 -8 15 0Z', PAL.cream, 3); c.restore();
  };
  lg(-36, 1.4, true); lg(-62, 0, false);
  c.save(); c.translate(-58, -30); c.rotate(-rear * .3); c.translate(58, 30);
  // tail
  const ty = sin(p.t * 3) * 9; limb(c, -84, -92, -106, -88, -104 + ty, -58, 5, S, 4); sh(c, `M-107 -60 L-113 -42 L-104 -46 L-97 -42 L-100 -60Z`, PAL.tomato, 4);
  // front far leg
  if (rear > .05) { limb(c, 28, -58, 52, -52, 50 - rear * 4, -26 - rear * 10, 27, SD, LW - .5); } else lg(32, 4.4, true);
  form(c, 'M-88 -78 C-90 -122 -52 -146 -12 -144 C34 -142 62 -118 58 -80 C54 -44 24 -34 -14 -34 C-56 -34 -86 -44 -88 -78Z', S, 'M-88 -78 C-86 -44 -56 -34 -14 -34 C24 -34 54 -44 58 -80 C40 -46 -50 -40 -74 -112 C-84 -102 -88 -92 -88 -78Z', undefined, LW + .5);
  // saddle blanket
  form(c, 'M-62 -131 C-44 -148 6 -152 26 -138 C30 -112 28 -90 24 -72 L14 -62 L4 -72 L-7 -61 L-18 -72 L-29 -61 L-40 -72 L-51 -62 L-60 -74 C-64 -92 -66 -112 -62 -131Z', PAL.tomato, 'M-62 -131 C-66 -112 -64 -92 -60 -74 L-51 -62 L-44 -69 C-52 -90 -52 -114 -48 -139Z', undefined, LW);
  ln(c, 'M-55 -80 L-50.5 -73 L-40 -83 L-29 -72 L-18 -83 L-7 -72 L4 -83 L14 -73 L18 -78', PAL.mustard, 5); star(c, -39, -108, 14, PAL.mustard, 4); 
  for (const x of [-51, -29, -7, 14]) E(c, x, -58, 4.6, 5.6, PAL.butter, 3.4);
  if (rear > .05) { limb(c, 22, -56, 60, -60, 66, -34 - rear * 12, 29, S, LW); c.save(); c.translate(67, -31 - rear * 12); c.rotate(-.35); sh(c, 'M-12 8 Q-11 0 -5 0 Q0 0 0 8Z M3 8 Q4 0 9 0 Q14 0 14 8Z', PAL.cream, 3); c.restore(); } else lg(14, PI, false);

  // ---- head
  c.translate(48, -112 + w * 2); c.rotate(-rear * .12 + w * .025);
  const flap = 1 + sin(p.t * 2.6) * .07 + rear * .18;
  c.save(); c.translate(26, -16); c.scale(-.62 * flap, .86); form(c, EAR, SD, undefined, undefined, LW); c.restore();
  // plumes
  const pl = (a: number, f: string, L: number) => { c.save(); c.translate(6, -34); c.rotate(a + sin(p.t * 3 + a * 4) * .06); c.scale(1, L); form(c, 'M-4 0 C-16 -14 -15 -36 0 -44 C15 -36 14 -14 4 0Z', f, 'M-4 0 C-16 -14 -15 -36 0 -44 C-6 -30 -5 -12 0 0Z', undefined, 4.5); ln(c, 'M0 -4 L0 -30', INK, 2.5); c.restore(); };
  pl(-.62, PAL.sky, .95); pl(.62, PAL.sky, .95); pl(-.02, PAL.cream, 1.15);
  form(c, 'M-34 -2 C-38 -34 -14 -46 8 -45 C34 -44 46 -22 43 2 C42 24 26 34 8 34 C-16 34 -32 22 -34 -2Z', S, 'M-34 -2 C-32 22 -16 34 8 34 C26 34 42 24 43 2 C32 22 -10 26 -24 -18Z', undefined, LW + .5);
  // trunk
  const sw = sin(p.t * 2.2) * 8 * (1 - rear), up = max(rear, 0), L = (a: number, b: number) => a + (b - a) * clamp(up);
  const pts = quad([20, 6, L(34, 52), L(34, 10), L(28 + sw, 74), L(60, 0), L(52 + sw, 56), L(-52, -52)].slice(0, 6).concat([L(54 + sw * 1.4, 70), L(48, -58)]), 12);
  // near tusk behind trunk, trunk, wrinkles
  sh(c, 'M36 18 C44 26 54 26 60 18 C58 32 46 40 32 32Z', PAL.cream, 4.5);
  tube(c, pts, 31, 14, S, LW);
  c.beginPath(); for (let i = 3; i < 11; i += 1.0) { const a = i * 2, dx = pts[a + 2] - pts[a - 2], dy = pts[a + 3] - pts[a - 1], l = Math.hypot(dx, dy) || 1, q = (31 - 17 * i / 12) * .3; c.moveTo(pts[a] - dy / l * q, pts[a + 1] + dx / l * q); c.quadraticCurveTo(pts[a] + dx / l * 3, pts[a + 1] + dy / l * 3, pts[a] + dy / l * q * .2, pts[a + 1] - dx / l * q * .2); }
  c.lineWidth = 3; c.strokeStyle = col(SD); c.stroke();
  sh(c, 'M2 20 C8 32 22 34 30 28 C24 42 6 44 -6 28Z', PAL.cream, 4.5);
  // face
  E(c, -8, 14, 9, 6, PAL.pink, 0);
  eye(c, 1, -7, 10.5, p.lx, p.ly, p.mood === 'open' ? 'narrow' : p.mood, false, p.mood === 'narrow' ? .5 : .08, PAL.pink); eye(c, 32, -8, 9, p.lx, p.ly, p.mood === 'open' ? 'narrow' : p.mood, false, p.mood === 'narrow' ? -.5 : -.08, PAL.pink);
  ln(c, 'M-10 -11 L-17 -14 M-8 -15 L-13 -21 M41 -12 L47 -16', INK, 3.4);
  // headdress
  form(c, 'M-28 -24 C-14 -38 30 -40 41 -22 L38 -13 C26 -26 -8 -26 -22 -13Z', PAL.mustard, undefined, 'M-24 -24 C-12 -34 26 -36 37 -24 L36 -21 C24 -31 -8 -30 -22 -20Z', 4.5);
  sh(c, 'M10 -44 L21 -31 L11 -13 L1 -31Z', PAL.tomato, 4); sh(c, 'M10 -39 L15 -32 L10 -30Z', PAL.pink, 0); E(c, -13, -26, 3.4, 3.4, PAL.mint, 2.5); E(c, 31, -26, 3.4, 3.4, PAL.mint, 2.5);
  // near ear sits over the jaw
  c.save(); c.translate(-20, -20); c.scale(flap, 1); c.rotate(sin(p.t * 2.6) * .05); form(c, EAR, S, 'M0 0 C4 18 2 38 -10 46 C-30 58 -58 40 -58 8 C-50 34 -26 44 -8 26Z', undefined, LW); sh(c, 'M-12 4 C-20 -12 -46 -10 -46 10 C-44 28 -28 38 -16 30 C-8 22 -8 12 -12 4Z', PAL.pink, 0); c.restore();
  c.restore();
  if (slam > 0) ln(c, 'M80 -6 L104 -20 M86 4 L116 2 M-90 -6 L-112 -20', PAL.cream, 5);
}
const EAR = 'M0 0 C-12 -28 -56 -26 -58 8 C-58 40 -30 58 -10 46 C2 38 4 18 0 0Z';

/** local r = 44, ground y = 0, ~120 tall. A: honey bear, upswept moustache. B: polar bear, walrus moustache. */
export function drawTwin(p: Pose, A: boolean) {
  const { c, ph } = p, F = A ? '#d98b4a' : '#e9dcc6', T = A ? PAL.tomato : '#2f8fd0', w = sin(ph + (A ? 0 : PI)), LW = 4.6, H = A ? '#5a2a1a' : '#7a4a2c';
  const te = p.tell, ch = p.charge;
  if (ch) { ln(c, 'M-52 -84 L-80 -84 M-56 -60 L-92 -60 M-50 -36 L-76 -36', PAL.cream, 4); }
  if (ch) { c.translate(0, -52); c.rotate(.42 + sin(p.stT * 22) * .06); c.translate(0, 44); }
  const cr = te * 12;
  // legs, small and proud
  const fx = 14 + te * 6, l = max(0, w) * 9, r = max(0, -w) * 9;
  limb(c, -10, -34 + cr, -20 - te * 8, -20, -fx, -7 - l, 14, F, LW - .4); limb(c, 10, -34 + cr, 20 + te * 8, -20, fx, -7 - r, 14, F, LW - .4);
  for (const [x, y] of [[-fx - 1, -l], [fx + 3, -r]]) form2(c, x, y, T);
  c.translate(0, cr - abs(w) * 3); c.rotate(w * .05);
  // arms: bicep and fist
  const arm = (s: number, raise: number) => {
    const sx = s * 31, sy = -80, ex = s * (50 - te * 6), ey = -80 + (1 - raise) * 20, hx = s * (40 + (1 - raise) * 14), hy = ey - 26 * raise + 18 * (1 - raise);
    limb(c, sx, sy, (sx + ex) / 2, sy - 4, ex, ey, 17, F, LW); limb(c, ex, ey, s * (54 - te * 4), (ey + hy) / 2, hx, hy, 13, F, LW);
    ball(c, s * 42, (sy + ey) / 2 - 5, 11.5, 10.5, F, 0, false); c.beginPath(); c.arc(s * 42, (sy + ey) / 2 - 5, 12, PI * 1.15, PI * 1.85); c.lineWidth = LW; c.strokeStyle = INK; c.lineCap = 'round'; c.stroke();
    c.save(); c.translate(hx, hy); E(c, 0, 0, 9.5, 9.5, F, LW); ln(c, 'M-4 -2 L-4 4 M0 -3 L0 4 M4 -2 L4 4', INK, 2); c.restore();
  };
  const flex = .62 + .38 * sin(p.t * 3 + (A ? 0 : 2));
  if (!ch) arm(-1, te ? .1 : flex);
  if (ch) { limb(c, -26, -82, -48, -70, -62, -84, 15, F, LW); E(c, -62, -85, 9, 9, F, LW); }
  // torso
  const TO = 'M-34 -86 C-42 -70 -24 -46 -19 -30 Q0 -22 19 -30 C24 -46 42 -70 34 -86 C22 -100 -22 -100 -34 -86Z';
  c.fillStyle = col(F); c.fill(P(TO));
  c.save(); c.clip(P(TO)); // leotard: one-strap, hooped
  const LEO = 'M-30 -98 L-14 -98 C-10 -80 14 -74 40 -74 L40 -16 L-40 -16 L-40 -70 C-34 -76 -30 -84 -30 -98Z'; c.fillStyle = col(PAL.cream); c.fill(P(LEO)); c.clip(P(LEO));
  c.fillStyle = col(T); for (let i = 0; i < 6; i++) c.fillRect(-44, -98 + i * 13.5, 88, 7.2);
  c.globalAlpha *= .22; c.fillStyle = INK; c.fill(P('M-44 -100 L-20 -100 C-26 -70 -14 -44 -6 -20 L-44 -20Z')); c.restore();
  ln(c, 'M-13 -96 C-10 -80 14 -74 36 -74', INK, 3.4); ln(c, TO, INK, LW + .4);
  form(c, 'M-22 -40 Q0 -31 22 -40 L20 -28 Q0 -19 -20 -28Z', PAL.mustard, undefined, undefined, 4); star(c, 1, -30, 7.5, PAL.tomato, 2.6);
  if (!ch) arm(1, te ? .1 : 1.24 - flex); else { limb(c, 28, -84, 44, -92, 62, -92, 16, F, LW); E(c, 66, -92, 10.5, 10.5, F, LW); }
  // head
  c.translate(3, -106 + te * 6); c.rotate((ch ? -.25 : 0) + sin(p.t * 1.9) * .04);
  E(c, -16, -14, 7, 7, F, LW); E(c, -16, -14, 3, 3, PAL.pink, 0); E(c, 18, -14, 7, 7, F, LW); E(c, 18, -14, 3, 3, PAL.pink, 0);
  ball(c, 1, 0, 21, 18, F, LW, false);
  sh(c, A ? 'M-9 -14 C-12 -24 2 -27 6 -20 C10 -26 18 -20 12 -13 Q2 -18 -9 -14Z' : 'M-14 -11 C-12 -22 0 -21 1 -15 C2 -21 16 -22 16 -11 Q8 -14 1 -13 Q-6 -14 -14 -11Z', H, 3.6);
  E(c, 6, 7, 11, 8.5, lt(F, .5), 3.6);
  eye(c, -5, -3, 6, p.lx, p.ly, p.mood, p.blink, .4, F); eye(c, 13, -3, 5.8, p.lx, p.ly, p.mood, p.blink, -.4, F);
  // the moustache does most of the acting
  const m = sin(p.t * 4) * .06 + te * .15; c.save(); c.translate(6, 8);
  for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.rotate(-m); sh(c, A ? 'M0 -1 C6 -5 14 2 20 -2 C24 -5 22 -11 18 -10 C24 -16 31 -8 26 0 C20 9 6 8 0 4Z' : 'M0 -3 C8 -6 17 -2 19 8 C20 15 15 20 11 17 C12 10 6 8 0 7Z', H, 3.4); c.restore(); }
  c.restore(); sh(c, 'M2 1.5 L11 1.5 Q11 6.5 6.5 6.5 Q2 6.5 2 1.5Z', INK, 0);
  if (ch || te > .5) sh(c, 'M1 15 Q6 18 12 15 L11 19 Q6 21 2 19Z', '#6b1420', 2.4);
}
function form2(c: C, x: number, y: number, T: string) { c.save(); c.translate(x, y); form(c, 'M-9 -14 L8 -14 L9 -7 Q19 -6 18 0 L-10 0Z', T, 'M-9 -14 L-3 -14 L-3 0 L-10 0Z', undefined, 4); ln(c, 'M1 -11 L7 -11 M1 -7 L8 -7', PAL.cream, 2); c.restore(); }

/** local r = 70, ground y = 0, ~205 tall */
export function drawCritic(p: Pose) {
  const { c, ph } = p, K = '#5b3f96', SK = '#f6d9b4', LW = 5.5, w = sin(ph), te = p.tell, jab = p.charge ? max(0, 1 - p.stT / .5) : 0;
  c.rotate(w * .025 - te * .06 + jab * .14); c.translate(0, -abs(w) * 2);
  E(c, -20 - w * 5, -2, 21, 8, INK, 0); E(c, 24 + w * 5, -2, 21, 8, INK, 0); E(c, 30 + w * 5, -5, 8, 2, '#6a5c9a', 0);
  // far arm with notepad
  const nx = -64, ny = -84 + sin(p.t * 2) * 2 - te * 6;
  // tails + coat
  form(c, 'M-36 -132 C-62 -104 -80 -44 -72 -10 Q-60 -2 -48 -12 Q-30 0 -8 -10 L8 -10 Q30 0 50 -12 Q64 -2 74 -12 C80 -46 62 -104 36 -132 C20 -142 -20 -142 -36 -132Z', K, 'M-36 -132 C-62 -104 -80 -44 -72 -10 Q-60 -2 -48 -12 Q-42 -8 -36 -7 C-54 -46 -40 -100 -22 -138Z', 'M44 -108 C54 -92 62 -66 64 -44 L58 -42 C55 -64 48 -86 38 -103Z', LW + .5);
  sh(c, 'M-19 -138 L-22 -96 L2 -34 L26 -96 L22 -138Z', PAL.cream, 4.5); // shirt front
  form(c, 'M-15 -66 L2 -76 L19 -66 L11 -30 L2 -40 L-7 -30Z', PAL.mustard, 'M-15 -66 L2 -76 L2 -40 L-7 -30Z', undefined, 4);
  E(c, 2, -60, 3, 3, INK, 0); E(c, 2, -49, 3, 3, INK, 0);
  form(c, 'M-20 -138 L-40 -124 L-31 -106 L-38 -98 L-1 -32 C-8 -60 -20 -90 -20 -138Z', '#7a58bd', undefined, undefined, 4.5); form(c, 'M23 -138 L43 -124 L34 -106 L41 -98 L5 -32 C12 -60 23 -90 23 -138Z', '#7a58bd', undefined, undefined, 4.5);
  // notepad hand
  limb(c, -48, -106, -82, -84, nx + 2, ny + 8, 20, K, LW);
  c.save(); c.translate(nx - 6, ny - 6); c.rotate(-.16); form(c, 'M-22 -30 L20 -30 L20 26 L-22 26Z', PAL.cream, 'M-22 26 L-22 20 L20 20 L20 26Z', undefined, 4.5);
  ln(c, 'M-15 -30 L-15 -36 M-6 -30 L-6 -36 M3 -30 L3 -36 M12 -30 L12 -36', INK, 4); star(c, -11, -15, 8, PAL.tomato, 2.6); star(c, 5, -15, 6.5, 'rgba(0,0,0,0)', 2); ln(c, 'M-15 -1 L12 -1 M-15 7 L9 7 M-15 14 L3 14', PAL.tomato, 3); c.restore();
  E(c, nx + 10, ny + 12, 11, 10, '#fff', 4.5);
  // ---- head
  c.save(); c.translate(3, -160 + sin(p.t * 1.6) * 1.5); c.rotate(-.05 + te * .08);
  sh(c, 'M-14 14 L-16 32 L20 32 L18 14Z', dk(SK), 4.5);
  E(c, -31, 2, 8, 11, SK, LW - .5);
  form(c, 'M-31 4 C-34 -26 -20 -46 2 -46 C26 -46 36 -28 33 0 C36 22 20 32 0 31 C-20 32 -30 24 -31 4Z', SK, 'M-31 4 C-30 24 -20 32 0 31 C20 32 36 22 33 0 C28 18 -12 28 -24 -18Z', undefined, LW + .5);
  // slicked wings of hair, single comb-over
  sh(c, 'M-32 2 C-48 -14 -40 -44 -12 -48 C-20 -36 -22 -18 -24 -8Z', '#3a2b6b', 4.5); sh(c, 'M-14 -47 C0 -62 28 -58 36 -38 C24 -50 10 -46 -2 -40Z', '#3a2b6b', 4.5); sh(c, 'M34 -4 C44 -18 40 -32 32 -38 C32 -26 30 -16 29 -10Z', '#3a2b6b', 4);
  // brows, eyes
  const mood = p.mood === 'open' ? 'narrow' : p.mood;
  eye(c, -7, -9, 9, p.lx, p.ly, mood, false, .22, dk(SK, .12)); eye(c, 21, -10, 11, p.lx, p.ly, p.mood === 'narrow' ? 'narrow' : p.mood, false, -.4, SK);
  c.beginPath(); c.arc(21, -10, 14, 0, PI * 2); c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4; c.strokeStyle = col(PAL.mustard); c.stroke();
  ln(c, 'M33 0 C42 20 40 40 28 56', INK, 5); ln(c, 'M33 0 C42 20 40 40 28 56', PAL.mustard, 2.2);
  ln(c, 'M-18 -22 L1 -18', INK, 6.5); ln(c, 'M12 -31 Q22 -38 33 -29', INK, 6.5);
  if (te > .2) star(c, 31, -21, 15 * te, '#ffffff', 3, 4, .25, -PI / 2 + p.stT * 2);
  // the nose arrives first
  form(c, 'M5 -10 C10 -4 24 2 33 9 C38 15 30 21 22 18 C12 17 2 15 1 6Z', SK, 'M1 6 C2 15 12 17 22 18 C30 21 38 15 33 9 C28 14 12 12 1 6Z', undefined, 4.5);
  ln(c, 'M-10 19 Q-2 16 4 18 M12 19 Q20 21 25 24', '#3a2b6b', 5.5); ln(c, te > .3 || p.charge ? 'M-3 27 Q8 20 18 28' : 'M-4 26 Q8 22 17 27', INK, 4);
  c.restore();
  // bow tie, enormous
  c.save(); c.translate(3, -126); c.rotate(sin(p.t * 2.4) * .05);
  form(c, 'M0 -4 C-14 -20 -36 -22 -42 -14 C-38 -4 -38 6 -42 16 C-34 22 -14 18 0 6 C14 18 34 22 42 16 C38 6 38 -4 42 -14 C36 -22 14 -20 0 -4Z', PAL.tomato, 'M0 6 C-14 18 -34 22 -42 16 C-40 12 -39 8 -38.6 4 C-26 8 -12 6 0 1 C12 6 26 8 38.6 4 C39 8 40 12 42 16 C34 22 14 18 0 6Z', undefined, LW);
  for (const [x, y] of [[-28, -9], [-22, 6], [24, -8], [30, 6]]) E(c, x, y, 3.2, 3.2, PAL.cream, 0); form(c, 'M-8 -9 L8 -9 L9 10 L-9 10Z', dk(PAL.tomato, .15), undefined, undefined, 4.5); c.restore();
  // quill hand
  const scr = p.st === 'roam' ? sin(p.t * 16) * 3 * max(0, sin(p.t * 1.3)) : 0, qx = 62 + te * 8 + jab * 36 + scr, qy = -82 - te * 52 + jab * 6;
  limb(c, 48, -106, 84, -88 - te * 10, qx, qy, 20, K, LW); E(c, qx + 1, qy - 2, 11, 10.5, '#fff', 4.5);
  c.save(); c.translate(qx + 2, qy - 6); c.rotate(.42 - te * 1.0 + jab * 1.7 + scr * .03);
  form(c, 'M0 8 C-10 -8 -16 -44 6 -76 C20 -52 20 -14 4 8Z', PAL.sky, 'M0 8 C-10 -8 -16 -44 6 -76 C-2 -50 -2 -20 2 8Z', undefined, 4.5); ln(c, 'M2 16 C0 -10 0 -40 5 -66', PAL.cream, 3); ln(c, 'M-10 -30 L-3 -26 M15 -34 L8 -28', INK, 3); sh(c, 'M-1 10 L5 10 L2 26Z', PAL.mustard, 3.4); c.restore();
}
