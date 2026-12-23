import { useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode, type Ref } from 'react';
import { audio } from '../audio/audio';
import { drawEmblem, drawHat, drawHeldIcon, drawPortrait, drawPropIcon } from '../art/index';
import type { CharacterId, CritterKind, HatId, HeldId, Look, PropId } from '../types';
import { getSave } from '../meta/save';

export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
export const calm = () => getSave().settings.reducedFx || matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Btn({ className = '', onClick, sound = 'click', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { sound?: 'click' | 'card' | 'none'; ref?: Ref<HTMLButtonElement> }) {
  return (
    <button type="button" className={`btn ${className}`} {...rest}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !rest.disabled) audio.play('hover'); }}
      onClick={(e) => { if (sound !== 'none') audio.play(sound); onClick?.(e); }} />
  );
}

type Draw = (c: CanvasRenderingContext2D, size: number, t: number) => void;
/** A bad drawing should cost us a picture, not the whole interface. */
function paintSafely(draw: Draw, ctx: CanvasRenderingContext2D, size: number, t: number) {
  ctx.save();
  try { draw(ctx, size, t); } catch (e) { console.error(e); }
  ctx.restore();
}

/** A square canvas painted by one of the art functions. Animates only while on screen. */
export function Sprite({ draw, size, live = false, className, label }: { draw: Draw; size: number; live?: boolean; className?: string; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fn = useRef(draw);
  fn.current = draw;
  useEffect(() => {
    const cv = ref.current!, ctx = cv.getContext('2d')!;
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = cv.height = Math.round(size * dpr);
    const paint = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      paintSafely(fn.current, ctx, size, t);
    };
    paint(0.6);
    if (!live || calm()) return;
    let raf = 0, on = true;
    const loop = (ms: number) => { paint(ms / 1000); if (on) raf = requestAnimationFrame(loop); };
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (on) raf = requestAnimationFrame(loop);
    });
    io.observe(cv);
    return () => { on = false; cancelAnimationFrame(raf); io.disconnect(); };
  }, [size, live]);
  // Repaint still images when what they show changes.
  useEffect(() => {
    if (live && !calm()) return;
    const cv = ref.current!, ctx = cv.getContext('2d')!, k = cv.width / size;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, size, size);
    paintSafely(fn.current, ctx, size, 0.6);
  });
  return <canvas ref={ref} className={className} style={{ width: size, height: size }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}

export const Portrait = ({ kind, look, ...p }: { kind: CritterKind | CharacterId; look?: Look; size: number; live?: boolean; className?: string; label?: string }) =>
  <Sprite {...p} draw={(c, s, t) => drawPortrait(c, kind, s, t, look)} />;
export const PropIcon = ({ id, ...p }: { id: PropId; size: number; className?: string; label?: string }) =>
  <Sprite {...p} draw={(c, s) => drawPropIcon(c, id, s)} />;
export const HeldIcon = ({ id, ...p }: { id: HeldId; size: number; className?: string; label?: string }) =>
  <Sprite {...p} draw={(c, s) => drawHeldIcon(c, id, s)} />;
export const Emblem = (p: { size: number; live?: boolean; className?: string }) => <Sprite {...p} draw={(c, s, t) => drawEmblem(c, s, t)} />;
export const Hat = ({ hat, ...p }: { hat?: HatId; size: number; className?: string }) => <Sprite {...p} draw={(c, s) => drawHat(c, s / 2, s / 2, 0, s / 37, hat)} />;

/** Wood type set to a curve: letters hang from a flat top and stretch toward the edges. */
export function Lockup({ words, className = '' }: { words: string[]; className?: string }) {
  const all = words.join('').length;
  let i = 0;
  return (
    <span className={`lockup ${className}`} aria-hidden="true">
      {words.map((w) => (
        <span className="lockup-word" key={w}>
          {[...w].map((ch, j) => {
            const bend = (k: number, n: number) => ((k - (n - 1) / 2) / ((n - 1) / 2)) ** 2;
            const style = { '--whole': bend(i, all), '--word': bend(j, w.length), '--i': i } as CSSProperties;
            i++;
            return <span className="lockup-letter" key={j} style={style}><i>{ch}</i></span>;
          })}
        </span>
      ))}
    </span>
  );
}

/** Rule with a star in the middle, straight off a playbill. */
export const Rule = () => (
  <div className="rule" aria-hidden="true"><svg viewBox="0 0 20 20" width="18" height="18"><path d="M10 0l2.6 6.7L20 7.6l-5.500 4.600L16.200 20 10 15.800 3.800 20l1.700-7.800L0 7.600l7.400-.9z" fill="currentColor" /></svg></div>
);

export const Ticket = ({ n, children }: { n?: number; children?: ReactNode }) => (
  <span className="ticket"><svg viewBox="0 0 26 18" width="26" height="18" aria-hidden="true"><path d="M1 1h24v5a3 3 0 0 0 0 6v5H1v-5a3 3 0 0 0 0-6z" fill="#ffb81f" stroke="#1a1230" strokeWidth="2" strokeLinejoin="round" /><path d="M17 3v12" stroke="#1a1230" strokeWidth="1.600" strokeDasharray="2.500 2" /></svg>{n !== undefined && <b>{fmt(n)}</b>}{children}<span className="sr"> tickets</span></span>
);

export const Meter = ({ have, need, label }: { have: number; need: number; label: string }) => (
  <span className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={need} aria-valuenow={Math.round(have)}><i style={{ transform: `scaleX(${Math.min(1, have / need)})` }} /></span>
);

/** Counts up from zero without re-rendering. */
export function CountUp({ to, ms = 900, delay = 0, className }: { to: number; ms?: number; delay?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (calm()) { el.textContent = fmt(to); return; }
    let raf = 0;
    const t0 = performance.now() + delay;
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / ms));
      el.textContent = fmt(to * (1 - (1 - p) ** 3));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, ms, delay]);
  return <span ref={ref} className={className} aria-label={fmt(to)}>0</span>;
}

const KEY_NAMES: Record<string, string> = { Space: 'Space', Escape: 'Esc', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', ShiftLeft: 'Left shift', ShiftRight: 'Right shift', ControlLeft: 'Left ctrl', ControlRight: 'Right ctrl', AltLeft: 'Left alt', AltRight: 'Right alt', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`' };
export const keyName = (code: string) => KEY_NAMES[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
