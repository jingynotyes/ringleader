import { beforeAll, expect, it, vi } from 'vitest';
import { PLAIN } from '../content';
import type { PartyMember } from '../types';

let net: typeof import('./party'), share: typeof import('../meta/share');
beforeAll(async () => {
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('document', { addEventListener: () => {} });
  net = await import('./party'); share = await import('../meta/share');
});
const rider = (ribbon: PartyMember['ribbon']): PartyMember => ({ char: 'barnaby', ribbon, look: { ...PLAIN }, held: null, pool: ['longRibbon'] });

it('lends a different ribbon to anyone who would match a friend', () => {
  const out = net.sortRibbons([rider('classic'), rider('classic'), rider('mustard'), rider('classic')]).map((m) => m.ribbon);
  expect(out[0]).toBe('classic');
  expect(out[2]).toBe('mustard');
  expect(new Set(out).size).toBe(4);
});
it('only lets in riders the game knows', () => {
  expect(net.readMember({ char: 'barnaby', ribbon: 'classic', pool: ['longRibbon', 'nonsense', 'longRibbon'] })).toEqual(rider('classic'));
  for (const bad of [null, 'x', { char: 'constructor', ribbon: 'classic', pool: ['longRibbon'] }, { char: 'barnaby', ribbon: 'classic', pool: [] }, { char: 'barnaby', ribbon: 'classic' }]) expect(net.readMember(bad)).toBeNull();
});
it('keeps what friends are wearing, and swaps anything unknown for the plain one', () => {
  const wear = (look: unknown) => net.readMember({ ...rider('classic'), look })!.look;
  expect(wear({ hat: 'fez', coat: 'grape', wheel: 'pizza' })).toEqual({ hat: 'fez', coat: 'grape', wheel: 'pizza' });
  expect(wear({ hat: 'constructor', coat: 7, wheel: 'pizza' })).toEqual({ ...PLAIN, wheel: 'pizza' });
  expect(net.sortRibbons([rider('classic'), { ...rider('classic'), look: { ...PLAIN, hat: 'fez' } }])[1].look!.hat).toBe('fez');
});
it('keeps the held item a friend brings, at a level it really has', () => {
  const bring = (held: unknown) => net.readMember({ ...rider('classic'), held })!.held;
  expect(bring({ id: 'hatBox', level: 2 })).toEqual({ id: 'hatBox', level: 2 });
  expect(bring({ id: 'hatBox', level: 999 })).toEqual({ id: 'hatBox', level: 2 });
  for (const bad of [undefined, 'hatBox', { id: 'constructor', level: 1 }]) expect(bring(bad)).toBeNull();
});
it('reads the world out of a link', () => {
  expect(share.readWorld(new URL(share.worldLink('BCDFG')).search)).toBe('BCDFG');
  expect(share.readWorld('?world=bcdfg')).toBe('BCDFG');
  for (const s of ['', '?world=', '?world=TOOLONG', '?world=a-b-c']) expect(share.readWorld(s)).toBeNull();
});
