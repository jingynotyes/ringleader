import type { PropId } from '../types';
import { PAL } from '../content';
import { drawPlayer } from './players';
import { hatShape } from './things';
import { type C, E, PI, TAU, ball, cos, dk, eye, form, ln, lt, setTint, sh, sin, star } from './util';

const { tomato: T, mustard: M, butter: B, cream: CR, mint: G, sky: S, pink: K, ink: I, rust: R } = PAL;
const W = 5, N = '#4b3a86', STEEL = '#cfd6ea', LEAF = '#3fae6e', WOOD = '#b9763c';
const at = (c: C, x: number, y: number, s: number, rot: number, f: () => void) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); f(); c.restore(); };
const drop = 'M0 -13 C6 -5 10 0 10 5 C10 12 5 15 0 15 C-5 15 -10 12 -10 5 C-10 0 -6 -5 0 -13Z';
/** hooped ring of ribbon */
function hoop(c: C, x: number, y: number, r: number, w: number, a: string, b: string, n = 10, rot = 0) {
  c.lineCap = 'butt'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.lineWidth = w + 9; c.strokeStyle = I; c.stroke(); c.lineWidth = w; c.strokeStyle = a; c.stroke();
  c.beginPath(); for (let i = 0; i < n; i += 2) { const q = rot + i / n * TAU, e = rot + (i + 1) / n * TAU; c.moveTo(x + cos(q) * r, y + sin(q) * r); c.arc(x, y, r, q, e); } c.strokeStyle = b; c.stroke();
}
const mask = (c: C, f: string, sad: boolean) => {
  form(c, 'M-20 -20 Q0 -27 20 -20 C22 4 14 22 0 25 C-14 22 -22 4 -20 -20Z', f, 'M-20 -20 C-22 4 -14 22 0 25 C-10 14 -14 0 -12 -22.4Z', undefined, W);
  ln(c, sad ? 'M-13 -5 L-5 -9 M13 -5 L5 -9' : 'M-13 -5 Q-9 -11 -5 -5 M13 -5 Q9 -11 5 -5', I, 4.5);
  sh(c, sad ? 'M-10 14 Q0 1 10 14 Q0 9 -10 14Z' : 'M-11 4 Q0 9 11 4 Q9 17 0 17 Q-9 17 -11 4Z', I, 2);
};

const ICON: Record<PropId, (c: C) => void> = {
  longRibbon: c => {
    form(c, 'M52 62 C70 62 60 82 74 84 C84 85 86 78 94 82 L90 90 L96 96 C82 98 70 100 60 92 C52 86 54 76 46 76Z', T, undefined, undefined, W);
    form(c, 'M22 30 L66 30 L66 74 L22 74Z', T, 'M22 30 L34 30 L34 74 L22 74Z', undefined, W); ln(c, 'M24 41 L64 41 M24 52 L64 52 M24 63 L64 63', CR, 4.5); ln(c, 'M22 30 L22 74 M66 30 L66 74', I, W);
    form(c, 'M14 22 C14 12 74 12 74 22 L74 30 C74 38 14 38 14 30Z', M, undefined, 'M20 20 C30 15 56 15 66 19 L64 22 C54 19 32 19 22 23Z', W); E(c, 44, 22, 8, 3.4, I, 0);
    form(c, 'M14 74 C14 82 74 82 74 74 L74 80 C74 90 14 90 14 80Z', M, undefined, undefined, W);
  },
  greasedWheel: c => {
    ln(c, 'M6 38 L20 38 M2 54 L16 54 M8 70 L20 70', I, W);
    c.beginPath(); c.arc(56, 54, 32, 0, TAU); c.fillStyle = CR; c.fill(); c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + .2; c.moveTo(56, 54); c.lineTo(56 + cos(a) * 30, 54 + sin(a) * 30); } c.lineWidth = 3.6; c.strokeStyle = I; c.stroke();
    c.beginPath(); c.arc(56, 54, 31, 0, TAU); c.lineWidth = 17; c.stroke(); c.lineWidth = 7.5; c.strokeStyle = M; c.stroke(); E(c, 56, 54, 8, 8, T, W);
    at(c, 80, 24, 1.15, .3, () => { form(c, drop, G, 'M-10 5 C-10 12 -5 15 0 15 C5 15 10 12 10 5 C6 10 -4 10 -10 5Z', undefined, 4.6); E(c, 3, 0, 2, 3.4, '#fff', 0, -.3); });
  },
  freshHat: c => { at(c, 48, 72, 2.45, -.12, () => hatShape(c, T, N)); star(c, 81, 26, 15, B, 3, 4, .4); star(c, 17, 28, 9, B, 2.8, 4, .4); },
  whistle: c => {
    form(c, 'M34 34 L92 30 L92 48 L68 52 C72 76 52 90 34 86 C10 82 4 52 18 40 C23 36 28 34 34 34Z', S, 'M8 60 C8 76 20 84 34 86 C52 90 72 76 68 52 C60 76 28 80 8 60Z', 'M36 40 L86 36 L86 40 L38 44Z', W + .5);
    E(c, 36, 60, 13, 12, I, 0); ball(c, 38, 63, 7, 7, M, 0); sh(c, 'M52 33 L66 32 L62 43 L54 43Z', I, 2);
    ln(c, 'M44 22 L40 10 M58 20 L60 7 M72 20 L80 9', T, 6); c.beginPath(); c.arc(10, 38, 8, 0, TAU); c.lineWidth = 4.5; c.strokeStyle = I; c.stroke();
  },
  tightTurns: c => {
    form(c, 'M20 90 L20 48 C20 6 80 6 80 48 L80 56 L94 56 L70 84 L46 56 L60 56 L60 48 C60 32 40 32 40 48 L40 90Z', T, 'M20 90 L20 48 C20 34 26 26 34 22 C30 32 29 40 29 48 L29 90Z', undefined, W + .5);
    ln(c, 'M28 48 C28 18 70 16 72 46', lt(T, .5), 3.5); ball(c, 50, 50, 8.5, 8.5, STEEL, 4.5);
  },
  bigTips: c => {
    const jar = 'M24 32 C12 40 14 50 14 62 C14 88 20 94 50 94 C80 94 86 88 86 62 C86 50 88 40 76 32Z'; c.fillStyle = '#d6f3ee'; c.fill(new Path2D(jar));
    for (const [x, y] of [[30, 82], [50, 84], [70, 82], [38, 70], [60, 71], [49, 59]]) { E(c, x, y, 12, 8, M, 4); E(c, x + 2, y - 1.5, 6, 3, B, 0); }
    ln(c, jar, I, W + .5); ln(c, 'M76 48 L76 66', '#fff', 5); form(c, 'M22 20 L78 20 L78 33 L22 33Z', T, 'M22 20 L34 20 L34 33 L22 33Z', undefined, W); E(c, 50, 8, 11, 7, M, W, .3); sh(c, 'M40 23 L60 23 L60 27 L40 27Z', I, 0);
  },
  twinBilling: c => { // the same fellow, twice
    for (const [x, f] of [[29, T], [71, S]] as const) at(c, x, 52, 1, x < 50 ? -.07 : .07, () => {
      form(c, 'M-20 40 C-22 24 -12 20 0 20 C12 20 22 24 20 40Z', f, undefined, undefined, W); ball(c, 0, 2, 19, 20, '#ffd2a8', W, false);
      form(c, 'M-14 -12 L-12 -34 L12 -34 L14 -12Z', f, 'M-14 -12 L-12 -34 L-5 -34 L-6 -12Z', undefined, W); sh(c, 'M-23 -14 L23 -14 L22 -8 L-22 -8Z', f, W);
      eye(c, -7, 0, 5, .3, 0); eye(c, 7, 0, 5, .3, 0); sh(c, 'M0 9 C5 5 10 12 16 8 C16 17 4 18 0 13 C-4 18 -16 17 -16 8 C-10 12 -5 5 0 9Z', '#6b2f1c', 3);
    });
  },
  crowdPleaser: c => {
    const hand = () => { form(c, 'M-11 34 L-14 6 C-20 -2 -24 -10 -20 -12 C-16 -14 -12 -6 -9 -4 L-9 -26 C-9 -32 -2 -32 -2 -26 L-1 -30 C-1 -36 7 -36 7 -30 L8 -26 C9 -31 16 -30 15 -24 L14 8 L11 34Z', '#ffffff', 'M-11 34 L-14 6 C-20 -2 -24 -10 -20 -12 C-14 -4 -6 6 -4 34Z', undefined, W); ln(c, 'M-2 -24 L-2 -8 M7 -24 L7 -8', I, 3.4); form(c, 'M-15 24 L14 24 L14 40 L-15 40Z', T, undefined, undefined, W); };
    at(c, 68, 58, .98, .34, () => { c.scale(-1, 1); hand(); }); at(c, 36, 60, .98, .3, hand);
    ln(c, 'M40 12 L36 3 M58 10 L60 1 M76 14 L84 6', M, 6.5);
  },
  carrot: c => at(c, 50, 50, 1, .6, () => {
    form(c, 'M-2 -24 C-16 -30 -20 -44 -14 -48 C-8 -46 -4 -40 -2 -34 C-4 -46 2 -54 6 -52 C10 -48 8 -40 6 -34 C12 -42 20 -42 20 -38 C18 -30 10 -26 4 -24Z', LEAF, undefined, undefined, W);
    form(c, 'M-18 -18 C-16 -30 18 -30 20 -18 C20 4 8 32 0 46 C-8 32 -20 4 -18 -18Z', '#ff8a2a', 'M-18 -18 C-20 4 -8 32 0 46 C0 26 -8 6 -8 -24 C-14 -23 -17 -21 -18 -18Z', undefined, W + .5); ln(c, 'M-17 -6 L-6 -5 M18 4 L7 5 M-10 16 L-2 16 M9 -14 L16 -14', I, 3.6);
  }),
  fishBucket: c => {
    const fish = (f: string) => { form(c, 'M-15 26 C-18 4 -14 -22 0 -30 C14 -22 18 4 15 26Z', f, 'M-15 26 C-18 4 -14 -22 0 -30 C-8 -16 -9 4 -6 26Z', undefined, W); eye(c, -5, -10, 5, 0, -.3); eye(c, 7, -10, 5, 0, -.3); ln(c, 'M-3 2 Q1 -2 5 2', I, 3.6); };
    at(c, 34, 34, .95, -.35, () => fish(S)); at(c, 64, 32, 1, .32, () => fish(K)); at(c, 49, 34, .9, .0, () => fish(G));
    form(c, 'M14 46 L86 46 L77 94 L23 94Z', STEEL, 'M14 46 L23 94 L38 94 L32 46Z', undefined, W + .5); ln(c, 'M18 64 L82 64', T, 9); ln(c, 'M16.5 58.5 L83.5 58.5 M19 69.5 L81 69.5', I, 3.4); sh(c, 'M9 40 L91 40 L91 50 L9 50Z', STEEL, W);
  },
  pieTin: c => {
    form(c, 'M10 60 L90 60 L78 86 L22 86Z', STEEL, 'M10 60 L22 86 L38 86 L30 60Z', undefined, W + .5); ln(c, 'M42 66 L44 80 M56 66 L56 80 M71 66 L68 80', I, 3.4);
    form(c, 'M12 58 C2 48 14 38 22 42 C20 26 36 22 42 30 C44 16 62 18 62 30 C74 22 84 34 78 44 C92 42 96 54 88 58Z', '#ffffff', 'M12 58 C2 48 14 38 22 42 C22 52 40 54 88 58Z', undefined, W + .5); sh(c, 'M4 56 L96 56 L93 65 L7 65Z', '#d98b3a', W);
    ln(c, 'M34 44 Q40 36 48 42 M58 42 Q64 36 70 44', dk('#ffffff', .25), 4); ball(c, 51, 19, 9.5, 9.5, T, W); ln(c, 'M52 10 Q54 3 63 4', I, 4.5);
  },
  honeyPot: c => {
    form(c, 'M24 34 C8 44 6 92 26 94 L74 94 C94 92 92 44 76 34Z', WOOD, 'M24 34 C8 44 6 92 26 94 L44 94 C24 84 26 50 36 34Z', undefined, W + .5);
    form(c, 'M16 24 C16 16 84 16 84 24 L84 36 C80 40 78 38 76 44 C76 58 66 58 65 46 C64 40 58 40 57 46 C57 70 44 70 43 48 C42 40 34 42 32 46 C28 52 22 48 22 40 L16 36Z', M, undefined, 'M24 24 C36 20 60 20 74 23 L73 27 C60 25 38 25 26 28Z', W);
    sh(c, 'M26 72 L74 72 L74 86 L26 86Z', CR, 4); at(c, 50, 79, .55, 0, () => star(c, 0, 0, 10, T, 0)); at(c, 72, 14, 1, .5, () => { ln(c, 'M0 8 L0 -16', I, 9); ln(c, 'M0 8 L0 -16', B, 3.4); });
  },
  invisibleBox: c => {
    c.fillStyle = 'rgba(127,224,192,.45)'; c.fill(new Path2D('M12 34 L34 12 L90 12 L90 68 L68 90 L12 90Z')); c.setLineDash([11, 9]); ln(c, 'M12 34 L68 34 L68 90 L12 90Z M12 34 L34 12 L90 12 L68 34 M90 12 L90 68 L68 90', I, W + .5); c.setLineDash([]);
    at(c, 41, 66, .82, -.12, () => { form(c, 'M-10 30 L-13 8 C-22 0 -26 -8 -21 -11 C-17 -12 -12 -5 -9 -3 L-10 -22 C-10 -29 -3 -29 -2 -22 L-1 -27 C0 -34 8 -33 8 -27 L9 -21 C11 -27 18 -25 17 -19 L14 10 L11 30Z', '#ffffff', undefined, undefined, 5.5); ln(c, 'M-2 -20 L-1 -6 M8 -20 L7 -6', I, 4); });
  },
  staticRibbon: c => {
    const d = 'M8 22 C34 8 46 30 30 44 C14 58 22 78 44 70 C62 64 74 72 92 86'; ln(c, d, I, 23); ln(c, d, S, 13); c.setLineDash([13, 21]); c.lineCap = 'butt'; c.lineWidth = 13; c.strokeStyle = CR; c.stroke(new Path2D(d)); c.setLineDash([]);
    form(c, 'M62 4 L38 48 L56 48 L46 82 L86 34 L66 34 L82 4Z', M, 'M62 4 L38 48 L48 48 L68 4Z', undefined, W + .5);
  },
  magnetFinish: c => at(c, 50, 52, 1, .5, () => {
    const d = 'M-36 34 L-36 -4 C-36 -52 36 -52 36 -4 L36 34 L14 34 L14 -2 C14 -22 -14 -22 -14 -2 L-14 34Z'; form(c, d, T, 'M-36 34 L-36 -4 C-36 -20 -28 -30 -18 -35 C-26 -20 -26 -10 -26 34Z', 'M8 -34 C18 -31 24 -24 27 -14 L23 -13 C20 -22 15 -27 7 -30Z', W + .5);
    sh(c, 'M-36 20 L-14 20 L-14 36 L-36 36Z M14 20 L36 20 L36 36 L14 36Z', '#ffffff', W); ln(c, 'M-6 42 L-10 50 M6 42 L10 50 M0 30 L0 42', M, 5);
  }),
  encoreEcho: c => { c.globalAlpha = .45; hoop(c, 64, 36, 25, 9, T, CR, 10); c.globalAlpha = 1; hoop(c, 41, 59, 29, 12, T, CR, 10, .3); star(c, 41, 60, 14, M, 4.5); ln(c, 'M84 66 L94 70 M78 78 L86 86 M66 88 L70 97', I, W); },
  hatTrick: c => { for (const [x, y, b, r] of [[50, 95, T, .03], [47, 68, M, -.05], [53, 41, G, .09]] as const) at(c, x, y, 1.75, r, () => hatShape(c, b, N)); star(c, 86, 22, 11, B, 3, 4, .4); star(c, 14, 40, 9, B, 2.8, 4, .4); },
  wildCard: c => { at(c, 41, 52, .92, -.28, () => sh(c, 'M-28 -40 L28 -40 L28 40 L-28 40Z', K, W)); at(c, 56, 52, 1, .12, () => {
    form(c, 'M-28 -36 Q-28 -42 -22 -42 L22 -42 Q28 -42 28 -36 L28 36 Q28 42 22 42 L-22 42 Q-28 42 -28 36Z', '#fffaf0', undefined, undefined, W);
    form(c, 'M-15 6 C-22 -6 -24 -14 -20 -20 C-14 -16 -10 -10 -7 -8 C-6 -20 -2 -26 0 -28 C2 -26 6 -20 7 -8 C10 -10 14 -16 20 -20 C24 -14 22 -6 15 6Z', T, 'M-15 6 C-22 -6 -24 -14 -20 -20 C-14 -12 -8 -4 -6 6Z', undefined, 4.5); for (const [x, y] of [[-20, -21], [0, -29], [20, -21]]) E(c, x, y, 4.4, 4.4, M, 3.4);
    form(c, 'M-15 7 L15 7 C15 24 6 28 0 28 C-6 28 -15 24 -15 7Z', CR, undefined, undefined, 4.5); ln(c, 'M-6 14 L-6 15 M6 14 L6 15 M-6 20 Q0 24 6 20', I, 4);
  }); },
  perfectionist: c => {
    c.beginPath(); c.ellipse(50, 82, 40, 12, 0, 0, TAU); c.lineWidth = 6; c.strokeStyle = T; c.stroke();
    form(c, 'M48 18 L22 84 L20 92 L27 87 L58 26Z', STEEL, 'M48 18 L22 84 L20 92 L30 66 L53 20Z', undefined, W); form(c, 'M52 18 L76 68 L84 64 L60 16Z', STEEL, undefined, undefined, W); at(c, 80, 72, 1, -.45, () => { form(c, 'M-6 -10 L6 -10 L6 8 L0 20 L-6 8Z', M, 'M-6 -10 L-1 -10 L-1 17 L-6 8Z', undefined, W); });
    ball(c, 54, 20, 11.5, 11.5, T, W); ln(c, 'M54 8 L54 3', I, 7); ln(c, 'M39 54 Q52 62 66 50', I, 4.5);
  },
  confettiCannon: c => {
    for (const [x, y, f, r] of [[76, 12, T, .4], [90, 26, S, 1], [60, 10, G, 2], [92, 44, K, .2], [78, 32, M, 1.4]] as const) at(c, x, y, 1, r, () => sh(c, 'M-6 -3.5 L6 -3.5 L6 3.5 L-6 3.5Z', f, 3.4)); star(c, 90, 8, 8, B, 3.4);
    at(c, 42, 56, 1, -.72, () => { form(c, 'M-26 -17 C-40 -14 -40 14 -26 17 L30 14 L30 -14Z', N, 'M-36 4 C-34 14 -30 16 -26 17 L30 14 L30 5Z', 'M-20 -11 L18 -9 L18 -5 L-20 -6Z', W + .5); sh(c, 'M28 -18 L38 -18 L38 18 L28 18Z', M, W); sh(c, 'M-10 -16.5 L0 -16 L0 16 L-10 16.5Z', M, 4); });
    E(c, 40, 76, 18, 18, T, W + .5); ln(c, 'M40 62 L40 90 M26 76 L54 76 M30 66 L50 86 M50 66 L30 86', CR, 3.6); E(c, 40, 76, 5.5, 5.5, M, 4);
  },
  soreLoser: c => { star(c, 50, 52, 49, M, W, 12, .72, .1); ball(c, 50, 54, 28, 27, T, W + .5); at(c, 50, 54, 1, 0, () => { eye(c, -10, -4, 8, .2, .3, 'narrow', false, .5, T); eye(c, 11, -4, 8, -.2, .3, 'narrow', false, -.5, T); sh(c, 'M-13 16 Q0 5 13 16 Q8 20 0 19 Q-8 20 -13 16Z', '#fff', 4); ln(c, 'M-5 11 L-5 18.6 M5 11 L5 18.6', I, 2.6); form(c, 'M-24 6 C-30 14 -30 20 -25 21 C-19 21 -19 14 -24 6Z', S, undefined, undefined, 3.4); }); at(c, 54, 26, 1.25, .28, () => hatShape(c, CR, N)); },
  dashRing: c => { // a pointed slipper inside its own ring
    c.save(); c.translate(50, 72); c.scale(1, .5); hoop(c, 0, 0, 37, 15, K, CR, 12); c.restore();
form(c, 'M36 2 L62 2 C64 20 59 28 60 38 L41 38 C41 26 34 18 36 2Z', '#ffe3ea', 'M36 2 C34 18 41 26 41 38 L48 38 C47 24 43 16 45 2Z', undefined, W);
    form(c, 'M40 36 Q50 42 61 36 C74 48 70 58 60 66 L55 82 Q49 87 43 82 L41 64 C35 54 36 44 40 36Z', T, 'M40 36 C36 44 35 54 41 64 L43 82 Q46 85 49 85 C50 66 44 54 48 39Z', 'M60 46 C65 50 64 55 59 60 L56 58 C59 54 60 51 57 47Z', W + .5); ln(c, 'M40 28 L61 14 M38 14 L62 28', T, 5.5);
    sh(c, 'M50 24 C42 14 34 18 36 26 C36 32 44 30 50 24 C56 32 66 32 65 25 C64 16 56 16 50 24Z', T, 4);
    c.save(); c.translate(50, 72); c.scale(1, .5); c.beginPath(); c.arc(0, 0, 37, .15, PI - .15); c.lineWidth = 24; c.strokeStyle = I; c.stroke(); c.lineWidth = 15; c.strokeStyle = K; c.stroke(); c.beginPath(); for (let i = 0; i < 6; i += 2) { const q = i / 12 * TAU + .3; c.moveTo(cos(q) * 37, sin(q) * 37); c.arc(0, 0, 37, q, q + TAU / 12); } c.strokeStyle = CR; c.stroke(); c.restore();
    ln(c, 'M12 40 Q8 48 14 54 M88 40 Q92 48 86 54', I, W);
  },
  mobius: c => {
    const a = 'M50 50 C34 26 8 24 8 50 C8 76 34 74 50 50', b = 'M50 50 C66 26 92 24 92 50 C92 76 66 74 50 50'; for (const [q, w] of [[I, 27], [T, 16]] as const) { ln(c, a, q, w); ln(c, b, q, w); }
    c.lineCap = 'butt'; c.setLineDash([12, 12]); c.lineWidth = 16; c.strokeStyle = CR; c.stroke(new Path2D(a)); c.stroke(new Path2D(b)); c.setLineDash([]);
    ln(c, 'M36 34 C44 40 56 60 64 66', I, 27); ln(c, 'M33 31.5 C44 38 56 62 67 68.5', M, 16); ln(c, 'M40 34 C47 40 54 52 62 60', lt(M, .5), 3.5); star(c, 50, 14, 9, B, 2.8, 4, .4); star(c, 50, 88, 9, B, 2.8, 4, .4);
  },
  blackTent: c => {
    const d = 'M50 14 C44 34 26 44 8 50 L14 92 L86 92 L92 50 C74 44 56 34 50 14Z'; form(c, d, '#2c2154', undefined, undefined, 0); sh(c, 'M50 14 C46 34 36 46 26 52 L28 92 L41 92 L42 54Z M50 14 C54 34 64 46 74 52 L72 92 L59 92 L58 54Z', '#5b3f96', 0); ln(c, d, I, W + 1);
    sh(c, 'M6 48 Q14 60 22 52 Q30 62 40 54 Q50 64 60 54 Q70 62 78 52 Q86 60 94 48 Q74 44 50 44 Q26 44 6 48Z', R, 4.5); sh(c, 'M36 92 C36 72 44 62 50 62 C56 62 64 72 64 92Z', '#0c0718', W); c.beginPath(); for (let i = 0; i < 30; i++) { const a = i * .42, q = 11 - i * .34; c.lineTo(50 + cos(a) * q * .8, 80 + sin(a) * q); } c.lineWidth = 3; c.strokeStyle = K; c.lineCap = 'round'; c.stroke(); ln(c, 'M50 14 L50 2', I, W); sh(c, 'M50 2 L68 7 L50 13Z', T, 4);
  },
  doubleFeature: c => { at(c, 66, 40, 1.12, .2, () => mask(c, S, true)); at(c, 35, 57, 1.28, -.16, () => mask(c, M, false)); ln(c, 'M12 34 C4 24 14 16 6 6 M88 64 C96 76 86 82 94 94', T, 6); },
  understudy: c => {
    const p = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, lean: 0, wheel: .6, hats: 1, invuln: 0, dashT: 0, squash: 0, t: 2, char: 'barnaby' as const, dead: false };
    c.save(); c.globalAlpha = .75; setTint(.62, '#58b9e8'); c.translate(72, 88); c.scale(.72, .72); drawPlayer(c, { ...p, angle: PI, x: 0 }, 1); setTint(); c.restore(); c.save(); c.translate(29, 93); c.scale(.79, .79); drawPlayer(c, { ...p }, 1); c.restore();
  },
  cattleCall: c => { // megaphone
    ln(c, 'M80 26 L92 18 M84 46 L98 46 M80 66 L92 74', T, 6.5);
    form(c, 'M30 58 L42 56 L48 82 C48 90 36 92 34 84Z', N, undefined, undefined, W);
    form(c, 'M14 36 L30 34 L70 12 C78 26 78 66 70 80 L30 60 L14 58 C8 54 8 40 14 36Z', M, 'M12 50 L30 50 L74 64 C73 72 72 76 70 80 L30 60 L14 58 C10 56 10 52 12 50Z', 'M34 38 L64 22 L65 27 L36 43Z', W + .5); ln(c, 'M30 34 L30 60', I, W);
    E(c, 70, 46, 9, 34, T, W); E(c, 71, 46, 3.4, 17, I, 0);
  },
  mixedNuts: c => { // a paper cone of assorted nuts
    ball(c, 30, 34, 13, 15, WOOD, W); sh(c, 'M16 30 C18 14 42 14 44 30 Q30 36 16 30Z', '#7a4726', 4); ln(c, 'M30 17 L31 10', I, 5);
    at(c, 70, 32, 1, .5, () => { form(c, 'M0 -21 C12 -21 12 -8 8 -2 C15 6 12 22 0 22 C-12 22 -15 6 -8 -2 C-12 -8 -12 -21 0 -21Z', '#e8b565', 'M0 -21 C-12 -21 -12 -8 -8 -2 C-15 6 -12 22 0 22 C-7 10 -4 -8 0 -21Z', undefined, W); ln(c, 'M2 -12 L4 -8 M3 6 L6 11 M-3 12 L0 16', I, 3); });
    ball(c, 51, 24, 13, 13, '#d08a4a', W); ln(c, 'M44 18 Q51 26 58 18', I, 3.4);
    form(c, 'M14 42 L86 42 L56 96 L44 96Z', CR, 'M14 42 L44 96 L50 96 L30 42Z', undefined, W + .5); sh(c, 'M32 42 L44 42 L49 94 L46 94Z M58 42 L70 42 L55 94 L52 94Z', T, 0); ln(c, 'M14 42 L86 42 L56 96 L44 96Z', I, W + .5);
  },
  closeShave: c => { // an open razor and the whisker it took
    at(c, 52, 50, 1, -.62, () => { form(c, 'M-42 -12 L22 -12 C28 -12 28 12 22 12 L-34 12 C-44 10 -46 -4 -42 -12Z', STEEL, 'M-42 -12 L22 -12 L22 -5 L-43 -5Z', 'M-32 6 L16 6 L16 9 L-31 9Z', W + .5); });
    at(c, 66, 38, 1, .72, () => { form(c, 'M-6 -8 L40 -7 C48 -6 48 8 40 9 L-6 8 C-12 6 -12 -6 -6 -8Z', T, 'M-6 8 L40 9 C46 8 47 4 46 1 L-10 1 C-10 5 -9 7 -6 8Z', undefined, W); E(c, 0, 0, 3.6, 3.6, M, 3); });
    ln(c, 'M12 36 Q22 26 18 14 M26 30 Q34 22 32 12', I, 5); star(c, 82, 14, 11, B, 3, 4, .4);
  },
  shortSpan: c => { // three little loops, one after another
    hoop(c, 28, 66, 17, 8, T, CR, 8); hoop(c, 56, 40, 14, 7.5, M, CR, 8, .3); hoop(c, 80, 20, 9, 6, G, CR, 6);
    ln(c, 'M56 82 L68 72 M72 60 L84 50', I, W); star(c, 28, 66, 8, M, 3); ln(c, 'M12 34 L22 40 M34 16 L40 24', S, 6);
  },
  starTreatment: c => { // dressing-room star
    form(c, 'M20 6 L80 6 L80 96 L20 96Z', N, 'M20 6 L32 6 L32 96 L20 96Z', undefined, W + .5); ln(c, 'M40 66 L70 66 M44 78 L66 78', lt(N, .4), 5); ball(c, 71, 56, 4.5, 4.5, STEEL, 3.4);
    star(c, 50, 36, 27, M, W + .5); star(c, 50, 36, 12, B, 0);
    for (const [x, y] of [[8, 20], [8, 44], [8, 68], [92, 20], [92, 44], [92, 68]]) ball(c, x, y, 6, 6, B, 3.8);
  },
  openAuditions: c => { // four different hopefuls behind the clapperboard
    ball(c, 20, 32, 13, 13, T, W); ball(c, 41, 24, 13, 13, S, W); ball(c, 62, 24, 13, 13, CR, W); ball(c, 82, 32, 13, 13, G, W);
    for (const [x, y] of [[20, 31], [41, 23], [62, 23], [82, 31]]) { E(c, x - 4, y, 2.2, 3.2, I, 0); E(c, x + 4, y, 2.2, 3.2, I, 0); }
    form(c, 'M12 58 L88 58 L88 95 L12 95Z', N, 'M12 58 L22 58 L22 95 L12 95Z', undefined, W + .5); ln(c, 'M28 72 L74 72 M28 83 L58 83', CR, 4.5);
    at(c, 50, 50, 1, -.06, () => { sh(c, 'M-39 -8 L39 -8 L39 7 L-39 7Z', CR, W); sh(c, 'M-30 -8 L-18 -8 L-26 7 L-38 7Z M-6 -8 L6 -8 L-2 7 L-14 7Z M18 -8 L30 -8 L22 7 L10 7Z', I, 0); });
  },
  excuseMe: c => { // straight through the double doors
    form(c, 'M8 10 L42 16 L42 86 L8 94Z', T, 'M8 10 L18 12 L18 92 L8 94Z', undefined, W + .5); form(c, 'M92 10 L58 16 L58 86 L92 94Z', T, 'M92 10 L82 12 L82 92 L92 94Z', undefined, W + .5);
    ball(c, 26, 38, 8, 9, CR, 4); ball(c, 74, 38, 8, 9, CR, 4);
    form(c, 'M50 8 L74 40 L60 40 L60 72 L40 72 L40 40 L26 40Z', M, 'M50 8 L26 40 L40 40 L40 72 L46 72 L46 32Z', undefined, W + .5); ln(c, 'M40 82 L40 94 M50 80 L50 98 M60 82 L60 94', M, 6);
  },
  peanutGallery: c => { // three peanuts in the cheap seats
    for (const [x, y, s] of [[24, 40, .92], [76, 40, .92], [50, 32, 1.08]]) at(c, x, y, s, (x - 50) * .006, () => {
      form(c, 'M0 -28 C17 -28 17 -10 11 -2 C20 8 18 32 0 32 C-18 32 -20 8 -11 -2 C-17 -10 -17 -28 0 -28Z', '#e8b565', 'M0 -28 C-17 -28 -17 -10 -11 -2 C-20 8 -18 32 0 32 C-9 18 -9 -14 0 -28Z', undefined, W);
      eye(c, -5, -12, 4.6, 0, .3); eye(c, 6, -12, 4.6, 0, .3); E(c, 0, 1, 4.6, 5.4, I, 0);
    });
    form(c, 'M4 62 L96 62 L92 94 L8 94Z', R, 'M4 62 L8 94 L20 94 L17 62Z', undefined, W + .5); sh(c, 'M2 54 L98 54 L98 66 L2 66Z', M, W); at(c, 50, 80, 1, 0, () => star(c, 0, 0, 10, M, 3.6));
  },
  typecast: c => { // one rubber stamp, the same star every time
    form(c, 'M38 12 C38 0 62 0 62 12 C62 24 56 26 57 40 L43 40 C44 26 38 24 38 12Z', WOOD, 'M38 12 C38 4 44 3 47 3 C44 14 50 26 48 40 L43 40 C44 26 38 24 38 12Z', undefined, W + .5);
    form(c, 'M22 40 L78 40 L78 56 L22 56Z', S, 'M22 40 L34 40 L34 56 L22 56Z', undefined, W + .5); sh(c, 'M26 56 L74 56 L74 63 L26 63Z', I, 0);
    for (const x of [18, 50, 82]) star(c, x, 82, 15, T, 4.5);
  },
  longParade: c => { // the big drum, and flags behind it
    for (const [x, f, k] of [[20, S, -.26], [44, G, 0], [66, K, .16]] as const) at(c, x, 48, 1, k, () => { ln(c, 'M0 10 L0 -40', I, 6); sh(c, 'M0 -42 L24 -33 L0 -22Z', f, W); ball(c, 0, -43, 4, 4, CR, 3); });
    form(c, 'M12 50 L88 50 L88 84 C88 98 12 98 12 84Z', T, 'M12 50 L26 50 L26 92 C16 90 12 88 12 84Z', undefined, W + .5); ln(c, 'M14 58 L30 86 L42 60 L56 90 L68 60 L80 86 L87 62', CR, 4.5);
    E(c, 50, 50, 38, 11, CR, W + .5); at(c, 36, 44, 1, .5, () => { ln(c, 'M0 0 L26 -20', I, 9); ln(c, 'M0 0 L26 -20', WOOD, 3.4); }); ball(c, 38, 46, 6, 5, M, 4);
  },
  noNet: c => { // the safety net, crossed out
    const net = 'M-105 -10 L15 110 M215 -10 L95 110 M-81 -10 L39 110 M191 -10 L71 110 M-57 -10 L63 110 M167 -10 L47 110 M-33 -10 L87 110 M143 -10 L23 110 M-9 -10 L111 110 M119 -10 L-1 110 M15 -10 L135 110 M95 -10 L-25 110 M39 -10 L159 110 M71 -10 L-49 110 M63 -10 L183 110 M47 -10 L-73 110 M87 -10 L207 110 M23 -10 L-97 110';
    c.beginPath(); c.arc(50, 50, 41, 0, TAU); c.fillStyle = N; c.fill(); c.save(); c.clip(); ln(c, net, CR, 4); c.restore();
    for (const [q, w] of [[I, 19], [T, 9]] as const) { c.beginPath(); c.arc(50, 50, 40, 0, TAU); c.moveTo(23, 23); c.lineTo(77, 77); c.lineWidth = w; c.strokeStyle = q; c.stroke(); }
  },
  clownCar: c => { // more clowns than seats
    for (const [x, y, f] of [[30, 26, G], [52, 18, T], [72, 28, S]] as const) { E(c, x - 11, y, 6, 7, f, 4); E(c, x + 11, y, 6, 7, f, 4); ball(c, x, y, 11, 12, '#ffe9d2', 4.5, false); E(c, x - 4, y - 3, 1.9, 2.8, I, 0); E(c, x + 4, y - 3, 1.9, 2.8, I, 0); ball(c, x, y + 3, 4, 4, T, 3); }
    form(c, 'M6 80 C2 62 10 56 22 54 L28 38 L74 38 L80 54 C94 56 98 64 94 80Z', M, 'M6 80 C2 62 10 56 22 54 L26 54 C16 60 14 70 16 80Z', undefined, W + .5); sh(c, 'M34 44 L49 44 L49 55 L30 55Z M54 44 L69 44 L73 55 L54 55Z', S, 4); ln(c, 'M51.5 58 L51.5 76', I, 3.6);
    for (const x of [26, 76]) { ball(c, x, 82, 12, 12, N, W, false); E(c, x, 82, 4, 4, CR, 0); } ball(c, 93, 66, 4.5, 4.5, CR, 3.4);
  },
};

export function drawPropIcon(ctx: C, id: PropId, size: number): void {
  const f = ICON[id]; if (!f) return;
  ctx.save(); ctx.scale(size / 100, size / 100); ctx.translate(50, 50); ctx.scale(.94, .94); ctx.translate(-50, -50); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; f(ctx); ctx.restore();
}

