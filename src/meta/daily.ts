import type { CharacterId, MutatorId, PropId, RunConfig } from '../types';
import { CHARACTERS, CHARACTER_IDS, MUTATOR_IDS, PROP_IDS } from '../content';
import type { Save } from './save';

export const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export interface Daily { date: string; seed: number; char: CharacterId; mutators: [MutatorId, MutatorId]; prop: PropId }

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
function rng(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pairs that cancel out, or stack into something unfair. */
const CLASH: [MutatorId, MutatorId][] = [['giants', 'tiny'], ['dark', 'speedy'], ['oneHat', 'speedy']];

export function dailyFor(date = dateKey()): Daily {
  const seed = hash(`ringleader ${date}`), r = rng(seed);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const char = pick(CHARACTER_IDS);
  // A shortage of hats means nothing to someone who only owns one.
  const a = pick(MUTATOR_IDS.filter((m) => m !== 'oneHat' || CHARACTERS[char].hats > 1));
  const b = pick(MUTATOR_IDS.filter((m) => m !== a && (m !== 'oneHat' || CHARACTERS[char].hats > 1) && !CLASH.some(([x, y]) => (x === a && y === m) || (y === a && x === m))));
  const prop = pick(PROP_IDS.filter((p) => p !== 'wildCard' || (a !== 'wilds' && b !== 'wilds')));
  return { date, seed, char, mutators: [a, b], prop };
}

export const dailyConfig = (d: Daily, s: Save): RunConfig => ({
  char: d.char, ribbon: s.ribbon, look: s.look, billing: 0, pool: [...PROP_IDS], seed: d.seed, daily: d.date, mutators: d.mutators, startProps: [d.prop], tutorial: false,
});

/** Consecutive days played, ending today, or yesterday if today is still to come. */
export function dailyStreak(s: Save, now = new Date()): number {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  if (!s.daily[dateKey(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (s.daily[dateKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
