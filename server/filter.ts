import { BLOCKED, CORE, INNOCENT } from './blocked';

/** Staff-sounding names, so nobody can pose as whoever runs the game. */
const RESERVED = ['admin', 'moderator', 'ringleader', 'official'];

const SHAPES: Record<string, string> = { 0: 'o', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g' };
const squeeze = (s: string) => s.replace(/(.)\1+/g, '$1');
const letters = (s: string) => s.replace(/[^a-z]/g, '');

/** A word with each pair of neighbours traded, the first letter staying put: how people misspell on purpose. */
const swaps = (w: string) => Array.from({ length: w.length - 2 }, (_, i) => w.slice(0, i + 1) + w[i + 2] + w[i + 1] + w.slice(i + 3));
const backwards = (w: string) => [...w].reverse().join('');
const unique = (a: string[]) => [...new Set(a)];

/** Twisted versions that are part of ordinary words, such as "result" and "prepare". Only caught as a whole name. */
const COMMON = ['sult', 'epar', 'pron', 'pensi', 'ponr', 'tuls', 'izan'];

const PLAIN = unique([...CORE, ...BLOCKED]);
const TWISTED = unique(CORE.flatMap((w) => [...swaps(w), backwards(w)])).filter((w) => w.length > 3 && !PLAIN.includes(w) && !COMMON.includes(w));
const WORDS = [...PLAIN, ...TWISTED];
/** For names with letters held down. Short words are left out: squeezed, they turn up everywhere. */
const SQUEEZED = unique(PLAIN.filter((w) => w.length > 3).map((w) => [w, squeeze(w)]).filter(([w, s]) => s.length > (w === s || CORE.includes(w) ? 3 : 4)).map(([, s]) => s));
// longest first, so that "grass" goes before "ass" can be seen in it
const SPARE = [...INNOCENT].sort((a, b) => b.length - a.length);
const SPARE_SQUEEZED = SPARE.map(squeeze).filter((s) => !SQUEEZED.some((w) => w.includes(s)));

function has(text: string, words: string[], spare: string[]): boolean {
  if (!words.some((w) => text.includes(w))) return false;
  let t = text;
  for (const s of spare) t = t.replaceAll(s, ' ');
  return words.some((w) => t.includes(w));
}

/** A gap or number standing in for a vowel, as in "d_mn". */
function gapped(raw: string): boolean {
  if (!/[_\d]/.test(raw)) return false;
  const t = raw.replace(/[_\d]+/g, '_');
  return PLAIN.some((w) => w.length > 3 && Array.from(t).some((_, i) => {
    let gap = false;
    for (let k = 0; k < w.length; k++) {
      const c = t[i + k];
      if (c === '_' && 'aeiou'.includes(w[k])) gap = true; else if (c !== w[k]) return false;
    }
    return gap;
  }));
}

/** True for a username nobody should have to see. It errs on the strict side: another name is easy to find. */
export function isRude(name: string): boolean {
  // Word by word as well, or "Big_Rapes" would pass for grapes.
  return check(name) || name.split(/_+|(?<=[a-z])(?=[A-Z])/).some((w) => w !== name && w.length > 2 && check(w));
}

function check(name: string): boolean {
  const raw = name.toLowerCase();
  if (COMMON.includes(raw)) return true;
  if ((raw.match(/\d/g) ?? []).length > 4) return true; // phone numbers and birthdays
  if (/(14|_)88|1488|^88$/.test(raw)) return true;
  const drawn = raw.replace(/[02-9]/g, (d) => SHAPES[d]);
  const looks = unique([raw, drawn.replace(/1/g, 'i'), drawn.replace(/1/g, 'l')].map(letters));
  return looks.concat(looks.map((s) => s.replace(/v/g, 'u'))).some((s) =>
    has(s, RESERVED, SPARE) || has(s, WORDS, SPARE) || has(s.replace(/(.)\1{2,}/g, '$1$1'), WORDS, SPARE) || has(squeeze(s), SQUEEZED, SPARE_SQUEEZED)) || gapped(raw);
}
