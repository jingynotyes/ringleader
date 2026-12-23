import type { Sfx } from '../types';
import { Voice, clamp, hz, type Kit } from './synth';

/** i = raw intensity, x = squashed to 0..1, r = small random pitch ratio */
type Recipe = (v: Voice, i: number, x: number, r: number) => void;

const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
/** nth note of G lydian (the show's home key), endless */
const step = (n: number, base = 67) => base + 12 * Math.floor(n / 7) + LYDIAN[((n % 7) + 7) % 7];

const bell = (v: Voice, t: number, m: number, g: number, d = 0.7, r = 1) => {
  const f = hz(m) * r;
  v.tone({ t, f, d, g, attack: 0.002, fm: [3.51, 1.1] });
  v.tone({ t, f: f * 2.01, d: d * 0.45, g: g * 0.3, attack: 0.002 });
};
const brass = (v: Voice, t: number, m: number, d: number, g: number, r = 1) => {
  const f = hz(m) * r;
  for (const det of [-7, 7]) {
    v.tone({ t, f: [[0, f * 0.97], [0.03, f]], d, g: g * 0.5, w: 'sawtooth', detune: det, attack: 0.018, hold: d * 0.65,
      flt: { f: [[0, f * 1.5], [0.05, f * 5 + 600], [d, f * 1.8]], q: 0.9 } });
  }
};
const thump = (v: Voice, t: number, from: number, to: number, d: number, g: number) =>
  v.tone({ t, f: [[0, from], [d * 0.6, to]], d, g, attack: 0.002 });
const crash = (v: Voice, t: number, d: number, g: number) =>
  v.hiss({ t, d, g, flt: { type: 'highpass', f: 4200 }, flt2: { type: 'peaking', f: 7800, q: 1 } });
const crowd = (v: Voice, t: number, d: number, g: number, attack: number, hold: number, bend: [number, number]) => {
  for (const [f, k, q] of [[520, 1, 1.6], [1050, 0.8, 2.2], [2300, 0.35, 2]]) {
    v.hiss({ t: t + Math.random() * 0.03, d, g: g * k, attack, hold, flt: { type: 'bandpass', q, f: [[0, f * bend[0]], [d * 0.6, f * bend[1]], [d, f * bend[1] * 0.85]] } });
  }
};
const clack = (v: Voice, t: number, f: number, g: number, d = 0.05) =>
  v.tone({ t, f: [[0, f * 1.3], [0.008, f]], d, g, attack: 0.001 }).hiss({ t, d: 0.012, g: g * 0.5, flt: { type: 'bandpass', f: f * 2.5, q: 1 } });
const horn = (v: Voice, t: number, f: number, d: number, g: number, form: number) => {
  // reed in a rubber bulb: buzzy, nasal, sags as the air runs out
  const line: [number, number][] = [[0, f * 0.85], [0.025, f], [d * 0.7, f * 0.98], [d, f * 0.72]];
  v.tone({ t, f: line, d, g, w: 'sawtooth', attack: 0.008, hold: d * 0.7, flt: { type: 'bandpass', f: form, q: 1.6 } });
  v.tone({ t, f: line, d, g: g * 0.35, w: 'square', detune: 14, attack: 0.008, hold: d * 0.7, flt: { f: form * 1.6 } });
};

const R: Record<Sfx, Recipe> = {
  catch(v, i, _x, r) {
    const m = step(Math.min(Math.max(0, Math.round(i)), 15), 67);
    const f = hz(m) * (1 + (r - 1) * 0.15); // keep the scale in tune
    v.tone({ f: [[0, f * 0.7], [0.03, f]], d: 0.2, g: 0.3, w: 'triangle' });
    v.tone({ f: f * 2, d: 0.26, g: 0.11, fm: [2, 0.6] });
    v.tone({ f: [[0, 380 * r], [0.05, 1300 * r]], d: 0.055, g: 0.13 });
    v.hiss({ d: 0.02, g: 0.12, flt: { type: 'highpass', f: 3000 } });
  },
  loop(v, _i, x, r) {
    v.hiss({ d: 0.2, g: 0.42, attack: 0.09, flt: { type: 'bandpass', q: 1.4, f: [[0, 450], [0.13, 3600 * r], [0.2, 1500]] } });
    v.tone({ f: [[0, 200 * r], [0.11, 780 * r]], d: 0.13, g: 0.15, w: 'triangle', attack: 0.03 });
    clack(v, 0.11, 1500 * r, 0.16);
    thump(v, 0.11, 190, 62, 0.18, 0.4);
    const up = Math.round(x * 5);
    [0, 2, 4, 8].forEach((n, k) => v.tone({ t: 0.115 + k * 0.012, f: hz(step(n + up, 67)), d: 0.38 + x * 0.15, g: 0.1, w: 'triangle' }));
  },
  loopBig(v, _i, x, r) {
    v.hiss({ d: 0.34, g: 0.5, attack: 0.16, flt: { type: 'bandpass', q: 1.2, f: [[0, 280], [0.17, 4600 * r], [0.34, 900]] } });
    v.tone({ f: [[0, 130 * r], [0.16, 880 * r]], d: 0.18, g: 0.16, w: 'triangle', attack: 0.06 });
    clack(v, 0.16, 1250 * r, 0.22);
    thump(v, 0.16, 170, 40, 0.42, 0.6);
    crash(v, 0.16, 0.7, 0.1 + x * 0.05);
    [55, 62, 67].forEach((m) => brass(v, 0.16, m, 0.42, 0.13));
    [0, 2, 4, 7, 9, 11].forEach((n, k) => bell(v, 0.17 + k * 0.032, step(n, 79), 0.055, 0.6));
  },
  perfect(v, i, _x, r) {
    const up = clamp(Math.round(i), 0, 5);
    [0, 4, 8, 11, 14].forEach((n, k) => bell(v, k * 0.048, step(n + (up > 1 ? up : 0), 79), 0.13 - k * 0.012, 0.95, 1 + (r - 1) * 0.1));
    v.hiss({ t: 0.05, d: 0.6, g: 0.05, attack: 0.12, flt: { type: 'highpass', f: 8000 } });
  },
  empty(v, _i, _x, r) {
    v.tone({ f: [[0, 260 * r], [0.12, 210 * r], [0.36, 82 * r]], d: 0.38, g: 0.36, w: 'triangle', vib: [11, 60] });
    v.hiss({ d: 0.3, g: 0.16, attack: 0.03, flt: { type: 'bandpass', q: 1, f: [[0, 1400], [0.3, 300]] } });
  },
  tick(v, i, _x, r) { clack(v, 0, 1150 * r * (1 + clamp(i, 0, 10) * 0.05), 0.3); },
  dash(v, _i, _x, r) {
    v.hiss({ d: 0.3, g: 0.42, attack: 0.03, flt: { type: 'bandpass', q: 0.9, f: [[0, 700], [0.09, 4200 * r], [0.3, 700]] } });
    v.tone({ f: [[0, 480 * r], [0.13, 1500 * r]], d: 0.17, g: 0.13, attack: 0.02, vib: [24, 25] });
    thump(v, 0, 150, 60, 0.1, 0.3);
  },
  hurt(v, _i, _x, r) {
    thump(v, 0, 240, 50, 0.16, 0.55);
    v.hiss({ d: 0.07, g: 0.35, flt: { f: [[0, 3500], [0.07, 400]] } });
    const wah = (t: number, a: number, b: number, d: number) => {
      for (const det of [-6, 6]) v.tone({ t, f: [[0, a], [d * 0.35, a * 0.985], [d, b]], d, g: 0.17, w: 'sawtooth', detune: det, attack: 0.02, hold: d * 0.7, vib: [6, d > 0.4 ? 28 : 0],
        flt: { q: 4, f: [[0, 320], [d * 0.3, 1500], [d * 0.6, 520], [d, 260]] } });
    };
    wah(0.06, 233 * r, 220 * r, 0.2);
    wah(0.27, 208 * r, 131 * r, 0.52);
  },
  snip(v, _i, _x, r) {
    for (const [t, f, g] of [[0, 2500, 0.6], [0.075, 3500, 1]]) {
      v.hiss({ t, d: 0.045, g: 0.5 * g, flt: { type: 'bandpass', f: f * 1.7 * r, q: 2 } });
      v.tone({ t, f: f * r, d: 0.09, g: 0.09 * g, w: 'square', fm: [1.41, 0.7] });
    }
    v.tone({ t: 0.09, f: [[0, 900 * r], [0.09, 240 * r]], d: 0.1, g: 0.13, w: 'triangle' });
  },
  boom(v, _i, x, r) {
    v.hiss({ d: 0.75 + x * 0.25, g: 0.75, flt: { f: [[0, 4200], [0.09, 1100], [0.7, 90]] } });
    thump(v, 0, 165 * r, 34, 0.6, 0.8);
    v.tone({ f: [[0, 95 * r], [0.3, 40]], d: 0.35, g: 0.25, w: 'sawtooth', flt: { f: 420 } });
    for (let k = 0; k < 4; k++) v.hiss({ t: 0.12 + Math.random() * 0.35, d: 0.03, g: 0.16, flt: { type: 'bandpass', f: 1200 + Math.random() * 2500, q: 2 } });
  },
  honk(v, _i, _x, r) {
    horn(v, 0, 330 * r, 0.1, 0.5, 1150);
    horn(v, 0.12, 392 * r, 0.2, 0.55, 1250);
  },
  squeak(v, _i, _x, r) {
    v.tone({ f: [[0, 850 * r], [0.05, 2150 * r], [0.12, 1450 * r]], d: 0.14, g: 0.24, attack: 0.008, hold: 0.07 });
    v.tone({ f: [[0, 1700 * r], [0.05, 4300 * r], [0.12, 2900 * r]], d: 0.12, g: 0.05, w: 'triangle', attack: 0.008 });
  },
  growl(v, _i, _x, r) {
    v.tone({ f: [[0, 74 * r], [0.18, 104 * r], [0.5, 62 * r]], d: 0.52, g: 0.5, w: 'sawtooth', attack: 0.07, hold: 0.3, vib: [27, 170], flt: { q: 3, f: [[0, 260], [0.2, 900], [0.5, 240]] } });
    v.hiss({ d: 0.48, g: 0.3, attack: 0.09, hold: 0.25, flt: { type: 'bandpass', q: 1.5, f: [[0, 260], [0.2, 720], [0.48, 240]] } });
  },
  goose(v, _i, _x, r) {
    horn(v, 0, 560 * r, 0.12, 0.42, 1500);
    horn(v, 0.15, 500 * r, 0.24, 0.5, 1350);
    bell(v, 0.05, 91, 0.06, 0.5); bell(v, 0.2, 95, 0.06, 0.5);
  },
  jackpot(v, _i, _x, r) {
    for (let k = 0; k < 13; k++) bell(v, k * 0.055, step(k + (k % 2 ? 3 : 0), 74), 0.085, 0.4, 1 + (r - 1) * 0.1);
    for (let k = 0; k < 8; k++) v.tone({ t: 0.1 + k * 0.085 + Math.random() * 0.03, f: 3800 + Math.random() * 2200, d: 0.09, g: 0.045, fm: [1.7, 0.5] });
    [67, 71, 74].forEach((m) => brass(v, 0.72, m, 0.5, 0.12));
    crash(v, 0.72, 0.8, 0.1);
  },
  whistle(v, _i, _x, r) {
    for (const [t, d] of [[0, 0.11], [0.15, 0.34]]) {
      v.tone({ t, f: 2250 * r, d, g: 0.15, attack: 0.012, hold: d * 0.8, vib: [31, 90] });
      v.tone({ t, f: 2460 * r, d, g: 0.08, attack: 0.012, hold: d * 0.8, vib: [37, 70] });
      v.hiss({ t, d, g: 0.14, attack: 0.01, hold: d * 0.8, flt: { type: 'bandpass', f: 2700, q: 3 } });
    }
  },
  cannon(v, _i, _x, r) {
    v.hiss({ d: 0.3, g: 0.7, flt: { f: [[0, 5500], [0.05, 1300], [0.3, 140]] } });
    thump(v, 0, 230 * r, 45, 0.34, 0.8);
    v.tone({ t: 0.05, f: [[0, 650 * r], [0.42, 2100 * r]], d: 0.44, g: 0.08, attack: 0.05, vib: [18, 20] });
  },
  splat(v, _i, _x, r) {
    v.hiss({ d: 0.17, g: 0.6, flt: { q: 3, f: [[0, 3400 * r], [0.05, 900], [0.17, 260]] } });
    thump(v, 0, 310 * r, 75, 0.14, 0.45);
    for (let k = 0; k < 3; k++) { const f = (320 + Math.random() * 350) * r; v.tone({ t: 0.09 + k * 0.05, f: [[0, f], [0.04, f * 2.1]], d: 0.045, g: 0.12 }); }
  },
  pop(v, i, x, r) {
    const b = 340 * r * (1 + x * 0.5 + clamp(i, 0, 1) * 0.1);
    v.tone({ f: [[0, b], [0.045, b * 3.4]], d: 0.06, g: 0.4 });
    v.hiss({ d: 0.018, g: 0.28, flt: { type: 'bandpass', f: 2600, q: 0.8 } });
  },
  ticket(v, i, _x, r) {
    for (let k = 0; k < 4; k++) v.hiss({ t: k * 0.022, d: 0.02, g: 0.3, flt: { type: 'bandpass', f: (3200 + k * 500) * r, q: 1.6 } });
    bell(v, 0.09, step(clamp(Math.round(i), 0, 10), 86), 0.11, 0.35);
  },
  actStart(v) {
    [[0, 0.1], [0.12, 0.1], [0.24, 0.1], [0.38, 0.62]].forEach(([t, d], k) => (k < 3 ? [62, 67, 71] : [67, 71, 74, 79]).forEach((m) => brass(v, t, m, d, k < 3 ? 0.11 : 0.12)));
    for (let k = 0; k < 8; k++) v.hiss({ t: k * 0.045, d: 0.05, g: 0.08 + k * 0.018, flt: { type: 'bandpass', f: 2200, q: 0.6 } });
    thump(v, 0.38, 130, 49, 0.5, 0.6); crash(v, 0.38, 1.1, 0.16);
  },
  actClear(v) {
    [[67, 0], [71, 0.1], [74, 0.2], [79, 0.3]].forEach(([m, t]) => { brass(v, t, m, 0.12, 0.17); brass(v, t, m - 5 + (m === 71 ? 1 : 0), 0.12, 0.08); });
    [67, 74, 79, 83].forEach((m) => brass(v, 0.44, m, 0.75, 0.12));
    thump(v, 0.44, 120, 49, 0.5, 0.55); crash(v, 0.44, 1.2, 0.15);
    [0, 2, 4, 7, 9, 11, 14].forEach((n, k) => bell(v, 0.5 + k * 0.05, step(n, 79), 0.06, 0.6));
  },
  bossIn(v, _i, _x, r) {
    for (let k = 0; k < 14; k++) thump(v, k * 0.05, 82 + (k % 2) * 4, 60, 0.12, 0.1 + k * 0.025);
    [36, 43, 48, 51, 54].forEach((m) => brass(v, 0.72, m, 1.05, 0.17, r));
    v.tone({ t: 0.72, f: 92, d: 1.5, g: 0.22, fm: [1.47, 2.2] }); // gong
    v.hiss({ t: 0.72, d: 1.2, g: 0.2, flt: { f: [[0, 2600], [1.2, 200]] } });
    thump(v, 0.72, 120, 34, 0.7, 0.6);
  },
  bossHit(v, _i, x, r) {
    thump(v, 0, 210 * r, 48, 0.26, 0.7);
    v.hiss({ d: 0.1, g: 0.5, flt: { f: [[0, 5200], [0.1, 500]] } });
    v.tone({ f: hz(55 + Math.round(x * 5)) * r, d: 0.34, g: 0.2, fm: [2.76, 2.4] });
    v.tone({ t: 0.03, f: [[0, 190 * r], [0.2, 92 * r]], d: 0.22, g: 0.2, w: 'sawtooth', vib: [30, 120], flt: { f: 750, q: 2 } });
  },
  bossDown(v, _i, _x, r) {
    v.tone({ f: [[0, 1300 * r], [0.62, 95 * r]], d: 0.64, g: 0.24, w: 'triangle', attack: 0.02, hold: 0.5, vib: [9, 45] });
    v.hiss({ t: 0.62, d: 0.95, g: 0.7, flt: { f: [[0, 4200], [0.12, 900], [0.95, 80]] } });
    thump(v, 0.62, 170, 30, 0.8, 0.8); crash(v, 0.66, 1.3, 0.14);
    [55, 62, 67, 71, 76].forEach((m) => brass(v, 0.86, m, 0.9, 0.12));
    crowd(v, 0.8, 1.4, 0.2, 0.2, 0.7, [0.9, 1.25]);
  },
  overtime(v) {
    for (let k = 0; k < 6; k++) { bell(v, k * 0.085, k % 2 ? 80 : 86, 0.15, 0.28); clack(v, k * 0.085, 900, 0.1); }
    [50, 56, 62].forEach((m) => brass(v, 0.52, m, 0.45, 0.15));
    thump(v, 0.52, 140, 45, 0.4, 0.5);
  },
  hook(v, _i, _x, r) {
    v.tone({ f: [[0, 520 * r], [0.12, 1650 * r], [0.48, 210 * r]], d: 0.5, g: 0.27, attack: 0.015, hold: 0.38, vib: [8, 30] });
    v.hiss({ t: 0.12, d: 0.36, g: 0.32, attack: 0.2, flt: { type: 'bandpass', q: 1.1, f: [[0, 3200], [0.36, 450]] } });
    v.tone({ t: 0.48, f: [[0, 125 * r], [0.07, 250 * r], [0.35, 165 * r]], d: 0.4, g: 0.33, w: 'triangle', vib: [17, 190] });
    clack(v, 0.48, 620, 0.35, 0.08);
  },
  gasp(v) { crowd(v, 0, 0.5, 0.55, 0.26, 0.3, [0.75, 1.5]); v.tone({ t: 0.05, f: [[0, 340], [0.35, 690]], d: 0.4, g: 0.05, attack: 0.2, w: 'triangle', vib: [7, 40] }); },
  cheer(v, _i, x, r) {
    crowd(v, 0, 1.15 + x * 0.5, 0.4 + x * 0.12, 0.13, 0.5, [0.85, 1.2]);
    for (let k = 0; k < 16; k++) v.hiss({ t: 0.05 + Math.random() * 0.9, d: 0.03, g: 0.11 + Math.random() * 0.12, flt: { type: 'bandpass', f: 1000 + Math.random() * 1200, q: 1.4 } });
    v.tone({ t: 0.22, f: [[0, 1350 * r], [0.12, 2300 * r], [0.2, 1750 * r], [0.38, 2550 * r]], d: 0.42, g: 0.035, attack: 0.03, hold: 0.3 });
  },
  crickets(v, _i, _x, r) {
    for (let c = 0; c < 3; c++) for (let k = 0; k < 4; k++) {
      const t = c * 0.42 + k * 0.042;
      v.tone({ t, f: 4350 * r + c * 40, d: 0.036, g: 0.1, attack: 0.01, hold: 0.018 });
    }
    // one person, at the back, clears their throat
    for (const t of [1.28, 1.44]) v.hiss({ t, d: 0.11, g: 0.26, attack: 0.012, flt: { type: 'bandpass', q: 1.8, f: [[0, 700], [0.11, 380]] } });
  },
  hover(v, _i, _x, r) { v.tone({ f: [[0, 620 * r], [0.02, 740 * r]], d: 0.045, g: 0.13, w: 'triangle' }); },
  click(v, _i, _x, r) { clack(v, 0, 760 * r, 0.32, 0.06); v.tone({ t: 0.03, f: [[0, 500 * r], [0.04, 1000 * r]], d: 0.06, g: 0.15 }); },
  card(v, i, _x, r) {
    v.hiss({ d: 0.1, g: 0.32, attack: 0.03, flt: { type: 'bandpass', q: 1, f: [[0, 1500], [0.08, 5200 * r]] } });
    v.tone({ t: 0.07, f: hz(step(clamp(Math.round(i), 0, 7) * 2, 62)), d: 0.2, g: 0.24, w: 'triangle', flt: { f: [[0, 2600], [0.2, 400]] } });
    v.hiss({ t: 0.075, d: 0.025, g: 0.25, flt: { type: 'bandpass', f: 1500, q: 1 } });
  },
  legendary(v) {
    for (let k = 0; k < 15; k++) v.tone({ t: k * 0.034, f: hz(step(k, 62)), d: 0.55, g: 0.085, w: 'triangle' });
    [0, 4, 8, 11, 16].forEach((n, k) => bell(v, 0.52 + k * 0.07, step(n, 79), 0.085, 1.2));
    [55, 62, 66, 71, 73].forEach((m) => v.tone({ t: 0.5, f: hz(m), d: 1.5, g: 0.06, w: 'triangle', attack: 0.12, hold: 0.5, vib: [5.5, 10] }));
    thump(v, 0.5, 110, 49, 0.6, 0.45);
    v.hiss({ t: 0.1, d: 1.5, g: 0.07, attack: 0.45, flt: { type: 'highpass', f: 7500 } });
  },
  unlock(v) {
    clack(v, 0, 480, 0.35, 0.07); clack(v, 0.09, 900, 0.3);
    [0, 4, 2, 7, 11].forEach((n, k) => bell(v, 0.17 + k * 0.085, step(n, 74), 0.13, 0.7));
  },
  victory(v) {
    const line: [number, number, number][] = [[67, 0, 0.12], [71, 0.15, 0.12], [74, 0.3, 0.12], [76, 0.45, 0.26], [74, 0.75, 0.12], [78, 0.9, 0.26], [79, 1.2, 1.2]];
    for (const [m, t, d] of line) { brass(v, t, m, d, 0.19); brass(v, t, m - 12, d, 0.1); }
    [55, 62, 71, 74].forEach((m) => brass(v, 1.2, m, 1.2, 0.1));
    [[0, 55], [0.45, 48], [0.9, 50], [1.2, 43]].forEach(([t, m]) => thump(v, t, hz(m) * 1.6, hz(m) * 0.6, 0.4, 0.4));
    crash(v, 0, 0.6, 0.09); crash(v, 1.2, 1.7, 0.16);
    for (let k = 0; k < 9; k++) bell(v, 1.25 + k * 0.06, step(k * 2, 74), 0.06, 0.7);
    crowd(v, 1.1, 1.9, 0.17, 0.3, 1, [0.9, 1.2]);
  },
  comboUp(v, i) {
    const n = clamp(Math.round(i), 0, 14);
    [0, 4].forEach((k, j) => v.tone({ t: j * 0.055, f: hz(step(n + k, 67)), d: 0.15, g: 0.24, w: 'triangle', flt: { f: [[0, 4500], [0.15, 700]] } }));
    v.tone({ t: 0.055, f: hz(step(n + 4, 79)), d: 0.25, g: 0.06, fm: [3.5, 0.6] });
  },
  firework(v, _i, _x, r) {
    thump(v, 0, 210 * r, 48, 0.3, 0.6);
    v.hiss({ d: 0.42, g: 0.5, flt: { f: [[0, 6000], [0.08, 1700], [0.42, 200]] } });
    for (let k = 0; k < 9; k++) v.hiss({ t: 0.1 + Math.random() * 0.5, d: 0.022, g: 0.1 + Math.random() * 0.12, flt: { type: 'bandpass', f: 3000 + Math.random() * 4200, q: 2.5 } });
    bell(v, 0.03, step(Math.floor(Math.random() * 7), 86), 0.05, 0.5);
  },
  fanfare(v, i) {
    const up = clamp(Math.round(i), 0, 3) * 2;
    [0, 2, 4].forEach((n, k) => brass(v, k * 0.085, Math.round(step(n + up, 62)), 0.09, 0.15));
    [0, 2, 4, 7].forEach((n) => brass(v, 0.27, Math.round(step(n + up, 62)), 0.5, 0.11));
    thump(v, 0.27, 140, 45, 0.35, 0.5); crash(v, 0.27, 0.9, 0.12);
    crowd(v, 0.2, 0.9, 0.25, 0.14, 0.5, [0.9, 1.25]);
  },
  dance(v) {
    // two bars of oom-pah
    for (let b = 0; b < 4; b++) {
      thump(v, b * 0.3, b % 2 ? 98 : 131, b % 2 ? 73 : 98, 0.16, 0.4);
      [67, 71, 74].forEach((m) => brass(v, b * 0.3 + 0.15, m, 0.07, 0.08));
    }
    [4, 5, 6, 7, 6, 4, 2, 4].forEach((n, k) => bell(v, k * 0.15, step(n, 79), 0.1, 0.3));
  },
  comboLost(v, _i, _x, r) {
    [[0, 311], [0.12, 277], [0.24, 233]].forEach(([t, f]) => v.tone({ t, f: [[0, f * r], [0.16, f * 0.93 * r]], d: 0.17, g: 0.24, w: 'triangle', flt: { q: 3, f: [[0, 1400], [0.16, 350]] } }));
    v.hiss({ t: 0.24, d: 0.14, g: 0.1, flt: { f: [[0, 1500], [0.14, 200]] } });
  },
};

const LONG: Partial<Record<Sfx, number>> = {
  cheer: 0.5, gasp: 0.4, crickets: 1.2, victory: 1.5, bossIn: 1, bossDown: 0.8, jackpot: 0.4, legendary: 0.5, actStart: 0.5, actClear: 0.5,
  overtime: 0.5, unlock: 0.15, hurt: 0.15, growl: 0.12, honk: 0.09, goose: 0.15, boom: 0.07, cannon: 0.07, whistle: 0.2, loopBig: 0.08, hook: 0.2, firework: 0.09, fanfare: 0.4, dance: 1,
};
/** moments that push the band back for a second */
const DIPS: Partial<Record<Sfx, number>> = {
  loopBig: 0.35, jackpot: 1, actStart: 1, actClear: 1.3, bossIn: 1.8, bossDown: 2, hurt: 0.6, boom: 0.4, victory: 2.7, legendary: 1.4, overtime: 0.7, crickets: 1.4, unlock: 0.5, fanfare: 0.8, dance: 1.2,
};
const BIG = new Set<Sfx>(['actStart', 'actClear', 'bossIn', 'bossDown', 'victory', 'legendary', 'jackpot', 'hurt']);
/** per-id trim, tuned from rendered measurements */
const TRIM: Partial<Record<Sfx, number>> = {
  loop: 0.9, loopBig: 0.9, perfect: 1.3, empty: 1.9, catch: 2, tick: 2.2, dash: 2, hurt: 0.85, snip: 1.4, boom: 1.5,
  honk: 0.6, goose: 0.65, growl: 0.55, splat: 2.4, pop: 2.8, ticket: 2, cannon: 1.6, squeak: 1.1, jackpot: 0.9, whistle: 0.85,
  actStart: 0.65, actClear: 0.65, bossIn: 0.65, bossHit: 1.9, bossDown: 0.75, overtime: 0.8, hook: 0.75, gasp: 1.6, cheer: 1.8, crickets: 1.4,
  hover: 3, click: 2.5, card: 1.4, legendary: 0.65, victory: 0.6, comboUp: 1.3, firework: 1, fanfare: 0.8, dance: 0.9,
};
const MAX_VOICES = 18;

export class SfxDesk {
  private active: { v: Voice; big: boolean }[] = [];
  private last = new Map<Sfx, number>();
  private recent: number[] = [];

  constructor(private kit: Kit, private dests: AudioNode[], private dip?: (sec: number) => void) {}

  play(id: Sfx, intensity: number, now: number) {
    const recipe = R[id];
    if (!recipe) return;
    const i = Number.isFinite(intensity) ? Math.max(0, intensity) : 0;
    let at = now + 0.003;
    const prev = this.last.get(id) ?? -Infinity;
    if (id === 'catch') {
      // a big ring reports every catch on one frame; roll them out as a run
      if (at < prev + 0.036) at = prev + 0.036;
      if (at > now + 0.5) return;
    } else if (at - prev < (LONG[id] ?? 0.04)) return;
    this.last.set(id, at);

    this.recent = this.recent.filter((t) => now - t < 0.05);
    this.recent.push(now);
    const crowding = id === 'catch' ? 1 / Math.sqrt(1 + Math.min(4, this.recent.length * 0.12)) : 1 / Math.sqrt(1 + (this.recent.length - 1) * 0.35);

    this.active = this.active.filter((a) => !a.v.dead && a.v.end > now);
    if (this.active.length >= MAX_VOICES) {
      const k = this.active.findIndex((a) => !a.big);
      this.active.splice(Math.max(0, k), 1)[0].v.cut(now);
    }
    const x = 1 - Math.exp(-i / 2);
    const big = BIG.has(id);
    const v = new Voice(this.kit, this.dests, at, (TRIM[id] ?? 1) * (1 + x * 0.2) * (big ? 1 : crowding), big ? 0 : (Math.random() - 0.5) * 0.3);
    recipe(v, i, x, 2 ** ((Math.random() - 0.5) / 7));
    this.active.push({ v, big });
    const dip = DIPS[id];
    if (dip) this.dip?.(dip);
  }
}
