import type { Action, Settings } from '../types';

/** Turns mouse, keyboard, touch and gamepad into one desired heading. The last device used wins. */
export class Input {
  mode: 'mouse' | 'keys' | 'touch' | 'pad' = 'mouse';
  mx = 0; my = 0; moved = false;
  stick: { id: number; ax: number; ay: number; x: number; y: number } | null = null;
  bindings: Settings['bindings'] = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', dash: 'Space', pause: 'Escape' };
  /** true while the engine wants gameplay keys */
  active = false;
  private held = new Set<string>();
  private off: (() => void)[] = [];
  private padDash = false;
  private padOk = true;

  constructor(private canvas: HTMLCanvasElement, private onDash: () => void, private onPause: () => void, onBlur: () => void) {
    const on = (t: EventTarget, k: string, f: (e: never) => void, o?: AddEventListenerOptions) => { t.addEventListener(k, f as EventListener, o); this.off.push(() => t.removeEventListener(k, f as EventListener, o)); };
    on(window, 'keydown', (e: KeyboardEvent) => {
      if (!this.active || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      const a = this.actionFor(e.code);
      if (!a) return;
      e.preventDefault();
      if (e.repeat) return;
      this.held.add(e.code);
      if (a === 'dash') this.onDash(); else if (a === 'pause') this.onPause(); else this.mode = 'keys';
    });
    on(window, 'keyup', (e: KeyboardEvent) => { this.held.delete(e.code); });
    on(window, 'blur', () => { this.reset(); onBlur(); });
    on(document, 'visibilitychange', () => { if (document.hidden) { this.reset(); onBlur(); } });
    on(window, 'pointermove', (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        const s = this.stick;
        if (!s || s.id !== e.pointerId) return;
        s.x = e.clientX; s.y = e.clientY;
        const d = Math.hypot(s.x - s.ax, s.y - s.ay);
        if (d > 58) { s.ax += ((s.x - s.ax) * (d - 58)) / d; s.ay += ((s.y - s.ay) * (d - 58)) / d; }
        return;
      }
      if (Math.abs(e.movementX) + Math.abs(e.movementY) > 0 || !this.moved) { this.mode = 'mouse'; this.moved = true; }
      this.mx = e.clientX; this.my = e.clientY;
    });
    on(canvas, 'pointerdown', (e: PointerEvent) => {
      if (!this.active) return;
      if (e.pointerType === 'touch') {
        this.mode = 'touch';
        if (this.stick) this.onDash();
        else this.stick = { id: e.pointerId, ax: e.clientX, ay: e.clientY, x: e.clientX, y: e.clientY };
      } else { this.mx = e.clientX; this.my = e.clientY; this.mode = 'mouse'; this.moved = true; this.onDash(); }
    });
    const up = (e: PointerEvent) => { if (this.stick?.id === e.pointerId) this.stick = null; };
    on(window, 'pointerup', up); on(window, 'pointercancel', up);
    on(canvas, 'contextmenu', (e: Event) => e.preventDefault());
    canvas.style.touchAction = 'none';
  }
  private actionFor(code: string): Action | null {
    for (const k in this.bindings) if (this.bindings[k as Action] === code) return k as Action;
    return ({ ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Escape: 'pause' } as Record<string, Action>)[code] ?? null;
  }
  private down(a: Action) { for (const c of this.held) if (this.actionFor(c) === a) return true; return false; }
  reset() { this.held.clear(); this.stick = null; }

  /** Pages that embed the game can forbid gamepads, and then even asking throws. Ask once, then leave it. */
  private pad(): Gamepad | null {
    if (!this.padOk) return null;
    try { return navigator.getGamepads?.().find((g) => g) ?? null; } catch { this.padOk = false; return null; }
  }

  /** px,py = the player's position on screen */
  heading(px: number, py: number): number | null {
    const pad = this.pad();
    if (pad) {
      const x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0, b = !!pad.buttons[0]?.pressed;
      if (b && !this.padDash) this.onDash();
      this.padDash = b;
      if (Math.hypot(x, y) > 0.35) { this.mode = 'pad'; return Math.atan2(y, x); }
    }
    if (this.mode === 'keys') {
      const x = +this.down('right') - +this.down('left'), y = +this.down('down') - +this.down('up');
      return x || y ? Math.atan2(y, x) : null;
    }
    if (this.mode === 'touch') {
      const s = this.stick;
      return s && Math.hypot(s.x - s.ax, s.y - s.ay) > 9 ? Math.atan2(s.y - s.ay, s.x - s.ax) : null;
    }
    if (this.mode === 'mouse' && this.moved) {
      const dx = this.mx - px, dy = this.my - py;
      return Math.hypot(dx, dy) > 16 ? Math.atan2(dy, dx) : null;
    }
    return null;
  }
  destroy() { this.off.forEach((f) => f()); }
}
