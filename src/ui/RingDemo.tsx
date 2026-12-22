import { useEffect, useRef } from 'react';
import { drawPortrait } from '../art/index';
import { PAL } from '../content';
import type { CritterKind } from '../types';
import { calm } from './bits';

const W = 460, H = 280, CX = 236, CY = 138, R = 92, LOOP = 4.6, CLOSE = 0.6;
const IN: [CritterKind, number, number][] = [['seal', 200, 112], ['seal', 272, 118], ['seal', 236, 178]];
const OUT: [CritterKind, number, number][] = [['bear', 408, 74], ['honk', 60, 66]];

/** Rides in along the floor, goes once around, crosses its own ribbon, leaves. */
function at(p: number): [number, number] {
  const base = CY + R;
  if (p < 0.2) return [-30 + (CX + 30) * (p / 0.2), base];
  if (p < CLOSE) { const a = Math.PI / 2 - ((p - 0.2) / (CLOSE - 0.2)) * Math.PI * 2; return [CX + Math.cos(a) * R, CY + Math.sin(a) * R]; }
  return [CX + ((p - CLOSE) / 0.28) * (W - CX + 60), base];
}

export function RingDemo() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!, c = cv.getContext('2d')!, dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    const sprite = (k: Parameters<typeof drawPortrait>[1], x: number, y: number, s: number, t: number) => {
      if (s < 2) return;
      c.save(); c.translate(x - s / 2, y - s / 2); drawPortrait(c, k, s, t); c.restore();
    };
    const type = (s: string, x: number, y: number, size: number, fill: string) => {
      c.font = `${size}px Ultra, serif`; c.textAlign = 'center'; c.lineJoin = 'round';
      c.lineWidth = 8; c.strokeStyle = PAL.ink; c.strokeText(s, x, y + 2); c.fillStyle = fill; c.fillText(s, x, y);
    };
    const paint = (t: number) => {
      const p = (t % LOOP) / LOOP, after = (p - CLOSE) * LOOP;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = PAL.floor; c.fillRect(0, 0, W, H);
      c.strokeStyle = PAL.floorLit; c.lineWidth = 3;
      for (const r of [60, 130, 200, 270]) { c.beginPath(); c.arc(W / 2, H / 2, r, 0, 7); c.stroke(); }
      if (after >= 0) {
        c.globalAlpha = Math.max(0, 1 - after / 1.300); c.fillStyle = PAL.mustard;
        c.beginPath(); c.arc(CX, CY, R, 0, 7); c.fill(); c.globalAlpha = 1;
      }
      const from = after >= 0 ? CLOSE : 0;
      c.lineCap = 'round'; c.lineJoin = 'round';
      const trail = () => { c.beginPath(); for (let i = from; i <= p; i += 0.004) c.lineTo(...at(i)); c.stroke(); };
      c.strokeStyle = PAL.ink; c.lineWidth = 15; trail();
      c.strokeStyle = PAL.cream; c.lineWidth = 9; trail();
      c.setLineDash([12, 16]); c.strokeStyle = PAL.tomato; trail(); c.setLineDash([]);
      const s = after < 0 ? 1 : Math.max(0, 1 - after / 0.35);
      for (const [k, x, y] of OUT) sprite(k, x, y, 70, t);
      for (const [k, x, y] of IN) sprite(k, x + Math.sin(t * 2 + x) * 5, y, 66 * (after > 0 && s > 0 ? s + 0.3 * Math.sin(s * 3.14) : s), t);
      const [x, y] = at(p);
      sprite('barnaby', x, y - 16, 84, t);
      if (after > 0.3 && after < 1.700) {
        type('Triple Threat', CX, CY - 12, 34, PAL.cream);
        type('30 × 4 = 120', CX, CY + 28, 28, PAL.mustard);
      }
    };
    if (calm()) { paint(LOOP * CLOSE - 0.12); return; }
    let raf = requestAnimationFrame(function loop(ms) { paint(ms / 1000); raf = requestAnimationFrame(loop); });
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="demo" role="img" aria-label="A unicyclist circles three seals, crosses the ribbon, and scores a Triple Threat" />;
}
