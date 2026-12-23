// Draws the link preview and the app icons from the game's own art. Dev only: `npm run dev`, then open
// /tools/share-art/ and download each picture into public/. Nothing here ships with the game.
import '@fontsource/ultra/latin-400.css';
import '@fontsource/barlow-condensed/latin-700.css';
import { PAL } from '../../src/content';
import { drawArena, drawCritter, drawEmblem, drawPlayer, drawRibbon } from '../../src/art';
import type { Critter, CritterKind, Player } from '../../src/types';

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** The title screen's arched RINGLEADER, measured to fit `width`. Mirrors .lockup in title.css. */
function lockup(c: C, cx: number, top: number, width: number) {
  const word = [...'RINGLEADER'], mid = (word.length - 1) / 2;
  c.font = '100px Ultra';
  const fs = 100 * width / word.reduce((w, ch) => w + c.measureText(ch).width, 0);
  c.font = `${fs}px Ultra`; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.lineJoin = 'round'; c.lineWidth = fs * .075;
  const cap = c.measureText('E').actualBoundingBoxAscent;
  const each = (paint: (ch: string) => void) => {
    let x = cx - width / 2;
    word.forEach((ch, i) => { c.save(); c.translate(x, top); c.scale(1, .92 + .5 * ((i - mid) / mid) ** 2); c.translate(0, cap); paint(ch); c.restore(); x += c.measureText(ch).width; });
  };
  const slab = (color: string, dy: number) => each((ch) => { c.fillStyle = c.strokeStyle = color; c.strokeText(ch, 0, dy * fs); c.fillText(ch, 0, dy * fs); });
  slab(PAL.ink, .13);
  for (const dy of [.075, .06, .045, .03, .015]) slab(PAL.tomato, dy);
  each((ch) => { c.strokeStyle = PAL.ink; c.strokeText(ch, 0, 0); });
  each((ch) => { c.fillStyle = PAL.cream; c.fillText(ch, 0, 0); });
}

/** Striped valance across the top, as on the title screen. */
function valance(c: C, w: number) {
  const s = 48;
  for (let x = 0, i = 0; x < w; x += s, i++) { c.fillStyle = i % 2 ? PAL.cream : PAL.tomato; c.fillRect(x, 0, s, 14); c.beginPath(); c.arc(x + s / 2, 13, 22, 0, Math.PI); c.fill(); }
}

/** One frame of the game at its best moment: the ribbon about to close round a crowd. */
function preview(c: C) {
  const W = 1200, H = 630, time = 2.05;
  c.save(); c.translate(W / 2, 385);
  drawArena(c, { rx: 545, ry: 265, time, excite: .6, spin: 0, viewW: W + 80, viewH: 860 });

  const rx = 330, ry = 128, cy = 28, at = (a: number) => ({ x: Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  const pts: { x: number; y: number }[] = [];
  const from = .8, sweep = TAU - .72;
  // the loose end trails off to the right, straight across the rider's path
  for (let i = 24; i > 0; i--) { const p = at(from), u = i * 9; pts.push({ x: p.x + u, y: p.y - u * .37 + u * u * .0011 }); }
  for (let i = 0; i <= 160; i++) pts.push(at(from + sweep * i / 160));
  const end = pts[pts.length - 1];
  drawRibbon(c, pts, [PAL.tomato, PAL.cream], { width: 22, time, hot: .25 });

  const critter = (kind: CritterKind, x: number, y: number, face: number, seed: number, r = 42) => (): void => {
    const k: Critter = { id: 0, kind, x, y, vx: 0, vy: 0, r, t: 1, seed, state: 'roam', stateT: 9, flash: 0, squash: 0, scale: 1, face };
    drawCritter(c, k, time);
  };
  const rider: Player = { x: 0, y: 0, vx: 200, vy: -60, angle: 0, lean: .5, wheel: 1, hats: 2, invuln: 0, dashT: 0, squash: 0, t: 1, char: 'barnaby', dead: false };
  const cast: [number, () => void][] = [
    [0, critter('rabbit', -30, -8, 0, .3)], [1, critter('bear', 130, 12, Math.PI, .5)], [2, critter('seal', -190, 22, 0, .1)],
    [3, critter('honk', -85, 84, 0, .4)], [4, critter('honk', 45, 92, 0, .9)],
    [5, () => { c.save(); c.translate(end.x, end.y); c.scale(1.7, 1.7); drawPlayer(c, rider, time); c.restore(); }],
  ];
  for (const [, draw] of cast) draw();
  c.restore();

  valance(c, W);
  lockup(c, W / 2, 56, 1090);
  c.font = "700 40px 'Barlow Condensed'"; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 11; c.strokeStyle = PAL.ink; c.fillStyle = PAL.cream;
  const line = 'The animals are out. You cannot stop.'; c.strokeText(line, W / 2, 604); c.fillText(line, W / 2, 604);
}

/** The emblem on tent-dark. `fill` is how much of the square it takes; phones round or crop the rest. */
const icon = (size: number, fill: number, solid: boolean) => (c: C) => {
  if (solid) { c.fillStyle = PAL.plum; c.fillRect(0, 0, size, size); }
  const s = size * fill; c.translate((size - s) / 2, (size - s) / 2); drawEmblem(c, s, 0);
};

/** The app's launch screen. Phones crop the sides, so the emblem keeps to the middle. */
const splash = (c: C) => { c.fillStyle = PAL.ink; c.fillRect(0, 0, 1366, 1366); c.translate(533, 533); drawEmblem(c, 300, 0); };

// The preview is a JPEG because some chat apps skip preview images over about 600 KB.
const FILES: [name: string, w: number, h: number, draw: (c: C) => void][] = [
  ['preview.jpg', 1200, 630, preview],
  ['favicon-32.png', 32, 32, icon(32, .97, false)],
  ['favicon-96.png', 96, 96, icon(96, .97, false)],
  ['apple-touch-icon.png', 180, 180, icon(180, .9, true)],
  ['icon-192.png', 192, 192, icon(192, .97, false)],
  ['icon-512.png', 512, 512, icon(512, .97, false)],
  ['icon-maskable-512.png', 512, 512, icon(512, .76, true)],
  // for the iPhone app: these two go into ios/App/App/Assets.xcassets
  ['AppIcon-512@2x.png', 1024, 1024, icon(1024, .9, true)],
  ['splash.png', 1366, 1366, splash],
];

await Promise.all([document.fonts.load('100px Ultra'), document.fonts.load("700 40px 'Barlow Condensed'")]);
for (const [name, w, h, draw] of FILES) {
  const fig = document.createElement('figure'), cv = document.createElement('canvas'), a = document.createElement('a');
  cv.width = w; cv.height = h; draw(cv.getContext('2d')!);
  a.download = a.textContent = name; a.href = name.endsWith('.jpg') ? cv.toDataURL('image/jpeg', .92) : cv.toDataURL('image/png');
  fig.append(cv, a); document.body.append(fig);
}
document.body.dataset.ready = '';
