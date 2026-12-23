import { afterEach, expect, it, vi } from 'vitest';
import { Input } from './input';

afterEach(() => vi.unstubAllGlobals());

it('keeps steering on a page that forbids gamepads', () => {
  const getGamepads = vi.fn(() => { throw new DOMException('disallowed by permissions policy', 'SecurityError'); });
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', new EventTarget());
  vi.stubGlobal('navigator', { getGamepads });
  const canvas = Object.assign(new EventTarget(), { style: {} }) as unknown as HTMLCanvasElement;
  const input = new Input(canvas, () => {}, () => {}, () => {});
  input.moved = true; input.mx = 100; input.my = 0;
  expect(input.heading(0, 0)).toBe(0);
  expect(input.heading(0, 0)).toBe(0);
  expect(getGamepads).toHaveBeenCalledTimes(1);
});
