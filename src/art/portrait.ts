import type { CharacterId, Critter, CritterKind, Look, Player } from '../types';
import { CHARACTERS, PAL } from '../content';
import { drawCritter } from './critters';
import { drawPlayer } from './players';
import { type C, E, INK, PI, TAU, P, cos, leg, mix, sin, star } from './util';

/** Measured extents at native radius: [x0, y0, x1, y1] over the whole idle loop. */
const BOX: Record<CritterKind | CharacterId, [number, number, number, number]> = {
  honk:[-40,-78,43,24], seal:[-52,-53,54,24], rabbit:[-30,-99,34,24], mime:[-26,-64,45,24], bear:[-41,-57,41,24], wild:[-47,-81,47,24], snip:[-47,-54,49,24], bomb:[-29,-69,45,24], goose:[-47,-72,46,25], partyLion:[-57,-91,45,22], wisp:[-34,-86,34,20], bertha:[-128,-169,118,62], twinA:[-68,-114,68,39], twinB:[-68,-113,68,39], critic:[-103,-189,116,62], barnaby:[-40,-115,40,12], twyla:[-40,-117,68,12], fuse:[-58,-121,40,12], marcel:[-40,-116,40,12], pigeons:[-47,-121,47,12],
};

const crit = new Map<string, Critter>(), play = new Map<string, Player>();
/** idle subject at the origin, native scale */
export function drawSubject(ctx: C, kind: CritterKind | CharacterId, time: number, look?: Look): void {
  if (kind in CHARACTERS) {
    let p = play.get(kind);
    if (!p) { p = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, lean: 0, wheel: 0, hats: 1, invuln: 0, dashT: 0, squash: 0, t: 0, char: kind as CharacterId, dead: false }; play.set(kind, p); }
    p.look = look; p.t = time; p.wheel = time * 3.4; p.lean = sin(time * 1.4) * .35; drawPlayer(ctx, p, time);
  } else {
    let c = crit.get(kind);
    if (!c) { const r = kind === 'twinA' || kind === 'twinB' ? 44 : kind === 'bertha' || kind === 'critic' ? 70 : 26; c = { id: -1, kind: kind as CritterKind, x: 0, y: 0, vx: 0, vy: 0, r, t: 0, seed: .3, state: 'roam', stateT: 9, flash: 0, squash: 0, scale: 1, face: 0 }; crit.set(kind, c); }
    c.t = kind === 'bomb' ? 1.4 + sin(time * .8) * .6 : time; drawCritter(ctx, c, time);
  }
}
export function drawPortrait(ctx: C, kind: CritterKind | CharacterId, size: number, time: number, look?: Look): void {
  const [x0, y0, x1, y1] = BOX[kind], s = size * .94 / Math.max(x1 - x0, y1 - y0);
  ctx.save(); ctx.translate(size / 2, size / 2); ctx.scale(s, s); ctx.translate(-(x0 + x1) / 2, -(y0 + y1) / 2); drawSubject(ctx, kind, time, look); ctx.restore();
}

/** open, spread-limbed cut-out: every limb has air round it so it reads at favicon size. Wheel contact near y = 55 */
function silhouette(c: C, time: number) {
  const L = (x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, w: number) => { c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(cx, cy, x2, y2); c.lineWidth = w; c.stroke(); };
  c.save(); c.translate(0, 55); c.rotate(-.06 + sin(time * 1.5) * .07); c.strokeStyle = c.fillStyle = INK; c.lineCap = c.lineJoin = 'round';
  const a = time * 2.4, cy = -20, px = cos(a) * 9, py = sin(a) * 9;
  c.beginPath(); c.arc(0, cy, 17, 0, TAU); c.lineWidth = 6; c.stroke(); c.lineWidth = 1.8; c.beginPath(); for (let i = 0; i < 5; i++) { const q = a + i * PI / 5; c.moveTo(cos(q) * 16, cy + sin(q) * 16); c.lineTo(-cos(q) * 16, cy - sin(q) * 16); } c.stroke();
  L(0, cy, 0, -40, 0, -54, 5); c.lineWidth = 5; c.beginPath(); c.moveTo(px, cy + py); c.lineTo(-px, cy - py); c.stroke();
  leg(c, 0, -56, px + 3, cy + py - 2, 21, 22, 1, 8, INK, 0); leg(c, 0, -56, -px + 3, cy - py - 2, 21, 22, 1, 8, INK, 0);
  for (const [x, y] of [[px, py], [-px, -py]]) L(x + 1, cy + y, x + 5, cy + y - 1, x + 9, cy + y, 6);
  const w = sin(time * 5) * 3, b = sin(time * 1.5 + .6) * 4;
  c.beginPath(); c.moveTo(-6, -78); c.quadraticCurveTo(-16, -62, -33, -52 + w); c.lineTo(-25, -50 + w * .6); c.lineTo(-24, -42 + w); c.quadraticCurveTo(-10, -48, 7, -54); c.quadraticCurveTo(12, -68, 7, -80); c.closePath(); c.fill(); c.lineWidth = 2; c.stroke();
  L(-4, -78, -20, -80, -37, -88 + b, 7); L(4, -78, 20, -76, 36, -84 - b, 7); L(36, -84 - b, 43, -92 - b, 50, -106 - b, 3.6); c.beginPath(); c.arc(51, -108 - b, 4, 0, TAU); c.fill();
  c.beginPath(); c.arc(2, -91, 9.5, 0, TAU); c.fill(); L(3, -86, 12, -80, 19, -88, 4); L(3, -86, -6, -80, -13, -88, 4);
  c.translate(1, -98); c.rotate(-.1); c.scale(1.12, 1.12); c.beginPath(); c.ellipse(0, 0, 17, 3.6, 0, 0, TAU); c.fill(); c.fill(P('M-10 0 L-12 -22 Q0 -26 12 -22 L10 0Z')); c.fillStyle = PAL.tomato; c.fill(P('M-10.3 -3.4 L-10.9 -8.6 Q0 -5.6 10.9 -8.6 L10.3 -3.4 Q0 -.6 -10.3 -3.4Z'));
  c.restore();
}
/** Ribbon ring round a rising-sun disc with the ringleader in silhouette. Origin top-left of a size x size box. */
export function drawEmblem(ctx: C, size: number, time: number): void {
  ctx.save(); ctx.scale(size / 200, size / 200); ctx.translate(100, 97); ctx.lineJoin = 'round';
  // sunburst
  const R = 68; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fillStyle = PAL.mustard; ctx.fill();
  ctx.save(); ctx.rotate(time * .12); ctx.beginPath(); for (let i = 0; i < 20; i += 2) { ctx.moveTo(0, 0); ctx.arc(0, 0, R, i / 20 * TAU, (i + 1) / 20 * TAU); ctx.closePath(); } ctx.fillStyle = PAL.butter; ctx.fill(); ctx.restore();
  // ribbon tails cross behind the knot
  for (const s of [-1, 1]) {
    ctx.save(); ctx.scale(s, 1); const f = sin(time * 2.4 + s) * 2.5;
    ctx.beginPath(); ctx.moveTo(-14, 68); ctx.bezierCurveTo(10, 78, 26, 70 + f, 44, 82 + f); ctx.lineTo(66, 78 + f * 1.4); ctx.lineTo(60, 89 + f * 1.2); ctx.lineTo(68, 100 + f); ctx.bezierCurveTo(44, 102 + f, 24, 88, -14, 86); ctx.closePath();
    ctx.fillStyle = s < 0 ? PAL.tomato : PAL.rust; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
  }
  // ring
  const r = 78, w = 18, n = 28, a0 = time * .22;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.lineWidth = w + 10; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = w; ctx.strokeStyle = PAL.cream; ctx.stroke();
  ctx.beginPath(); for (let i = 0; i < n; i += 2) { const a = a0 + i / n * TAU, b = a0 + (i + 1) / n * TAU; ctx.moveTo(cos(a) * r, sin(a) * r); ctx.arc(0, 0, r, a, b); } ctx.strokeStyle = PAL.tomato; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r - w / 2 + 2.5, PI * .1, PI * .9); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(74,16,64,.28)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r + w / 2 - 4.5, PI * 1.12, PI * 1.42); ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round'; ctx.stroke();
  // boards under the wheel, then the silhouette
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R - 4.6, 0, TAU); ctx.clip(); ctx.fillStyle = mix(PAL.tomato, PAL.mustard, .35); ctx.beginPath(); ctx.ellipse(0, 70, 82, 24, 0, 0, TAU); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
  silhouette(ctx, time);
  // knot
  E(ctx, 0, 78, 15, 15, PAL.mustard, 5); star(ctx, 0, 78.5, 9.5, PAL.tomato, 0);
  ctx.restore();
}
