import type { HeldId } from '../types';
import { PAL } from '../content';
import { hatShape } from './things';
import { type C, E, PI, TAU, ball, cos, dk, form, lerp, ln, lt, outBack, sh, sin, star } from './util';

const { tomato: T, mustard: M, butter: B, cream: CR, mint: G, sky: S, pink: K, ink: I } = PAL;
const W = 5, N = '#4b3a86', STEEL = '#cfd6ea', WOOD = '#b9763c', WHITE = '#fffaf0';
const at = (c: C, x: number, y: number, s: number, rot: number, f: () => void) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); f(); c.restore(); };

const ICON: Record<HeldId, (c: C) => void> = {
  spareSpool: c => at(c, 50, 50, 1, -.18, () => {
    ln(c, 'M22 14 C44 20 26 34 44 40', I, 15); ln(c, 'M22 14 C44 20 26 34 44 40', G, 6.5);
    form(c, 'M-24 -24 L24 -24 L24 26 L-24 26Z', G, 'M-24 -24 L-10 -24 L-10 26 L-24 26Z', undefined, W); ln(c, 'M-22 -13 L22 -9 M-22 -1 L22 3 M-22 11 L22 15', CR, 4.5); ln(c, 'M-24 -24 L-24 26 M24 -24 L24 26', I, W);
    form(c, 'M-34 -36 L34 -36 L30 -23 L-30 -23Z', WOOD, 'M-34 -36 L-12 -36 L-12 -23 L-30 -23Z', undefined, W); form(c, 'M-30 24 L30 24 L34 38 L-34 38Z', WOOD, 'M-30 24 L-12 24 L-12 38 L-34 38Z', undefined, W);
  }),
  swivelSeat: c => {
    ln(c, 'M50 46 L50 82', I, 17); ln(c, 'M50 46 L50 82', STEEL, 7.5);
    form(c, 'M12 34 C10 18 30 20 50 24 C70 20 92 16 90 34 C88 48 64 50 50 50 C36 50 14 50 12 34Z', T, 'M12 34 C14 50 36 50 50 50 C64 50 88 48 90 34 C76 44 28 44 12 34Z', 'M24 27 C32 25 40 27 46 29 L45 32 C38 30 31 29 25 31Z', W + .5);
    E(c, 50, 58, 12, 5, M, W);
    ln(c, 'M22 68 C22 88 78 88 78 68', I, 15); ln(c, 'M22 68 C22 88 78 88 78 68', M, 6); sh(c, 'M12 70 L22 54 L33 69Z', M, W); sh(c, 'M67 69 L78 54 L89 70Z', M, W);
  },
  pocketWatch: c => {
    c.beginPath(); c.arc(76, 14, 9, 0, TAU); c.lineWidth = 11; c.strokeStyle = I; c.stroke(); c.lineWidth = 4; c.strokeStyle = M; c.stroke();
    sh(c, 'M58 18 L66 12 L74 22 L66 28Z', M, W); ball(c, 47, 57, 37, 37, M, W + .5); E(c, 47, 57, 26, 26, WHITE, W);
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; E(c, 47 + cos(a) * 20, 57 + sin(a) * 20, i % 3 ? 1.5 : 2.8, i % 3 ? 1.5 : 2.8, I, 0); }
    sh(c, 'M47 57 L47 34 A23 23 0 0 1 67 46Z', T, 0); ln(c, 'M47 57 L47 38 M47 57 L61 49', I, 5); E(c, 47, 57, 3.6, 3.6, I, 0);
  },
  smellingSalts: c => {
    ln(c, 'M20 24 C12 16 28 12 20 3 M37 18 C30 11 44 8 38 1', G, 6);
    form(c, 'M42 40 L42 48 C20 52 18 62 18 72 C18 90 26 94 50 94 C74 94 82 90 82 72 C82 62 80 52 58 48 L58 40Z', S, 'M42 48 C20 52 18 62 18 72 C18 90 26 94 50 94 C30 86 28 62 42 48Z', 'M68 58 C74 62 75 68 75 74 L70 74 C70 68 69 63 65 60Z', W + .5);
    sh(c, 'M26 64 L74 64 L74 84 L26 84Z', WHITE, 4); ln(c, 'M36 70 L46 79 M46 70 L36 79 M55 70 L65 79 M65 70 L55 79', I, 3.8);
    sh(c, 'M38 32 L62 32 L62 42 L38 42Z', M, W); at(c, 73, 25, 1, .7, () => { form(c, 'M-9 -9 L9 -9 L6 12 L-6 12Z', WOOD, 'M-9 -9 L-2 -9 L-2 12 L-6 12Z', undefined, W); });
  },
  blackBook: c => at(c, 50, 50, 1, -.1, () => {
    sh(c, 'M-26 -36 L34 -36 L34 40 L-26 40Z', WHITE, W); ln(c, 'M29 -30 L29 34', dk('#ffffff', .3), 3);
    form(c, 'M-34 -42 L22 -42 Q28 -42 28 -36 L28 30 Q28 36 22 36 L-34 36Z', N, 'M-34 -42 L-22 -42 L-22 36 L-34 36Z', undefined, W + .5); ln(c, 'M-22 -40 L-22 34', I, 3.5);
    star(c, 4, -8, 17, M, 4); sh(c, 'M-10 18 L18 18 L18 25 L-10 25Z', M, 0); sh(c, 'M8 34 L8 52 L14 46 L20 52 L20 34Z', T, 4.5);
  }),
  luckyPenny: c => {
    ball(c, 50, 52, 39, 39, '#e08a4a', W + .5); c.beginPath(); c.arc(50, 52, 29, 0, TAU); c.lineWidth = 3.4; c.strokeStyle = dk('#e08a4a', .45); c.stroke();
    for (let i = 0; i < 4; i++) at(c, 50, 50, 1, i * PI / 2, () => form(c, 'M0 0 C-14 -8 -13 -22 -5 -21 Q-1 -20 0 -16 Q1 -20 5 -21 C13 -22 14 -8 0 0Z', '#3fae6e', undefined, undefined, 3.8));
    ln(c, 'M51 52 Q54 64 62 69', I, 7.5); ln(c, 'M51 52 Q54 64 62 69', '#3fae6e', 3); star(c, 86, 16, 11, B, 3, 4, .4); star(c, 14, 22, 8, B, 2.8, 4, .4);
  },
  hatBox: c => {
    at(c, 52, 37, 1.75, .1, () => hatShape(c, T, N));
    form(c, 'M12 50 L88 50 L84 86 Q50 98 16 86Z', K, 'M12 50 L16 86 Q26 91 38 92 L34 50Z', undefined, W + .5);
    sh(c, 'M44 50 L58 50 L57 93 L45 93Z', CR, 4); sh(c, 'M8 42 Q50 52 92 42 L91 54 Q50 65 9 54Z', K, W); at(c, 51, 72, 1, 0, () => { sh(c, 'M0 0 C-16 -14 -22 -4 -20 4 C-18 12 -8 8 0 0 C8 8 18 12 20 4 C22 -4 16 -14 0 0Z', T, 4); E(c, 0, 0, 5, 5, M, 3.6); });
  },
  starterPistol: c => at(c, 48, 54, 1, -.2, () => {
    star(c, 38, -22, 19, T, W, 9, .55); star(c, 38, -22, 9, B, 0, 9, .55);
    form(c, 'M-20 -4 L-2 2 L-10 38 Q-22 42 -34 36Z', WOOD, 'M-20 -4 L-12 -2 L-22 39 Q-29 39 -34 36Z', undefined, W + .5);
    c.beginPath(); c.arc(4, 8, 9, 0, PI); c.lineWidth = 9; c.strokeStyle = I; c.stroke(); c.lineWidth = 2.6; c.strokeStyle = M; c.stroke();
    form(c, 'M-28 -24 L22 -30 L24 -14 L14 -10 L14 4 L-22 4 Q-32 -8 -28 -24Z', STEEL, 'M-29 -10 L14 -12 L14 4 L-22 4Z', undefined, W + .5); E(c, -4, -9, 8, 8, M, 4.5); ln(c, 'M-26 -24 L-36 -32', I, 8);
  }),
  travelTrunk: c => {
    c.beginPath(); c.arc(50, 26, 13, PI, TAU); c.lineWidth = 14; c.strokeStyle = I; c.stroke(); c.lineWidth = 5.5; c.strokeStyle = M; c.stroke();
    form(c, 'M8 32 Q8 26 14 26 L86 26 Q92 26 92 32 L92 82 Q92 88 86 88 L14 88 Q8 88 8 82Z', '#2f8f96', 'M8 58 L92 58 L92 82 Q92 88 86 88 L14 88 Q8 88 8 82Z', undefined, W + .5);
    sh(c, 'M20 26 L31 26 L31 88 L20 88Z M69 26 L80 26 L80 88 L69 88Z', WOOD, 4); ln(c, 'M8 52 L92 52', I, W); sh(c, 'M42 45 L58 45 L58 62 L42 62Z', M, W); E(c, 50, 53, 2.6, 3.6, I, 0);
    at(c, 50, 76, 1, -.12, () => { sh(c, 'M-13 -7 L13 -7 L13 7 L-13 7Z', T, 3.4); star(c, 0, 0, 5.5, CR, 0); });
  },
  megaphone: c => at(c, 46, 54, 1, -.28, () => {
    ln(c, 'M42 -18 L54 -26 M46 0 L58 0 M42 18 L54 26', M, 6);
    form(c, 'M-12 14 L2 16 L6 38 Q-2 42 -8 38Z', N, undefined, undefined, W);
    form(c, 'M-34 -11 L26 -32 L26 32 L-34 11Z', T, 'M-34 0 L26 4 L26 32 L-34 11Z', undefined, W + .5); sh(c, 'M-6 -20.8 L8 -25.700 L8 25.700 L-6 20.8Z', CR, 4);
    E(c, 27, 0, 9, 34, dk(T, .55), W); sh(c, 'M-43 -10 L-33 -13 L-33 13 L-43 10Z', M, W);
  }),
  safetyNet: c => {
    ln(c, 'M10 30 L10 92 M90 30 L90 92', I, 15); ln(c, 'M10 30 L10 92 M90 30 L90 92', M, 6);
    const net = 'M10 46 Q50 98 90 46 L90 34 Q50 72 10 34Z'; c.fillStyle = '#d6f3ee'; c.fill(new Path2D(net));
    c.save(); c.clip(new Path2D(net)); ln(c, 'M0 40 L50 90 M14 36 L66 88 M30 38 L80 88 M48 44 L90 84 M100 40 L50 90 M86 36 L34 88 M70 38 L20 88 M52 44 L10 84', '#2f8f96', 3.2); c.restore(); ln(c, net, I, W);
    E(c, 10, 27, 7, 7, T, W); E(c, 90, 27, 7, 7, T, W); at(c, 50, 45, 1.65, -.16, () => hatShape(c, T, N)); ln(c, 'M22 18 L22 8 M78 18 L78 8 M50 2 L50 -2', I, W);
  },
  goldenCane: c => {
    at(c, 50, 52, 1, .5, () => {
      const d = 'M0 46 L0 -22 C0 -46 -32 -46 -32 -22'; ln(c, d, I, 21); ln(c, d, M, 11); ln(c, 'M2.500 40 L2.500 -20', B, 3.5);
      sh(c, 'M-7 -14 L7 -14 L7 -5 L-7 -5Z', T, 4.5); sh(c, 'M-7 36 L7 36 L6 49 L-6 49Z', N, 4.5); E(c, -32, -20, 7.5, 6, T, 4.5);
    });
    star(c, 80, 24, 15, B, 3, 4, .38); star(c, 22, 72, 11, B, 3, 4, .38); star(c, 88, 58, 8, B, 2.8, 4, .38);
  },
};

export function drawHeldIcon(ctx: C, id: HeldId, size: number): void {
  const f = ICON[id]; if (!f) return;
  ctx.save(); ctx.scale(size / 100, size / 100); ctx.translate(50, 50); ctx.scale(.94, .94); ctx.translate(-50, -50); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; f(ctx); ctx.restore();
}

/** A prop crate, 200 units square with room above for the lid. `open` 0..1 throws the lid back; `shake` 0..1 rattles it. */
export function drawCrate(c: C, size: number, t: number, open = 0, shake = 0): void {
  c.save(); c.scale(size / 200, size / 200); c.lineJoin = 'round'; c.lineCap = 'round';
  c.globalAlpha = .3; E(c, 100, 184, 80, 10, I, 0); c.globalAlpha = 1;
  c.translate(100 + sin(t * 47) * 5 * shake, 182 - Math.abs(sin(t * 23)) * 9 * shake); c.rotate(sin(t * 31) * .06 * shake); c.translate(-100, -182);
  const k = outBack(open), dark = dk(WOOD, .3);
  if (open > .02) { // the inside, and a glow from whatever is in there
    sh(c, 'M30 88 L170 88 L160 72 L40 72Z', '#2c1a3a', 6);
    c.save(); c.globalAlpha = open * (.8 + sin(t * 5) * .1); const g = c.createLinearGradient(0, 90, 0, -10); g.addColorStop(0, B); g.addColorStop(1, 'rgba(255,217,113,0)'); c.fillStyle = g; c.fill(new Path2D('M40 86 L160 86 L198 -10 L2 -10Z')); c.restore();
  }
  form(c, 'M28 86 L172 86 L172 180 L28 180Z', WOOD, 'M28 86 L50 86 L50 180 L28 180Z', undefined, 0);
  ln(c, 'M50 117 L150 117 M50 149 L150 149', dark, 4);
  sh(c, 'M52 164 L136 102 L148 118 L64 180Z', lt(WOOD, .2), 5);
  sh(c, 'M28 86 L50 86 L50 180 L28 180Z M150 86 L172 86 L172 180 L150 180Z', lt(WOOD, .12), 6); ln(c, 'M28 86 L172 86 L172 180 L28 180Z', I, 7);
  for (const [x, y] of [[39, 98], [39, 168], [161, 98], [161, 168]]) E(c, x, y, 3.4, 3.4, I, 0);
  ball(c, 100, 137, 25, 25, T, 6, false); star(c, 100, 138, 17, M, 4);
  c.save(); c.translate(lerp(100, 154, k), lerp(78, 86, k)); c.rotate(k * 1.25); // the lid
  form(c, 'M-82 -11 L82 -11 L82 11 L-82 11Z', lt(WOOD, .2), 'M-82 2 L82 2 L82 11 L-82 11Z', undefined, 7); sh(c, 'M-60 -11 L-44 -11 L-44 11 L-60 11Z M44 -11 L60 -11 L60 11 L44 11Z', M, 5);
  c.restore();
  c.restore();
}
