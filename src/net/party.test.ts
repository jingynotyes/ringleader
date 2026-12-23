import { beforeAll, expect, it, vi } from 'vitest';
import type { PartyMember } from '../types';

let net: typeof import('./party'), share: typeof import('../meta/share');
beforeAll(async () => {
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('document', { addEventListener: () => {} });
  net = await import('./party'); share = await import('../meta/share');
});
const rider = (ribbon: PartyMember['ribbon']): PartyMember => ({ char: 'barnaby', ribbon, pool: ['longRibbon'] });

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
it('reads the world out of a link', () => {
  expect(share.readWorld(new URL(share.worldLink('BCDFG')).search)).toBe('BCDFG');
  expect(share.readWorld('?world=bcdfg')).toBe('BCDFG');
  for (const s of ['', '?world=', '?world=TOOLONG', '?world=a-b-c']) expect(share.readWorld(s)).toBeNull();
});
