import type { RunSummary } from '../types';
import { HANDS, PLACES } from '../content';
import { dateKey } from './daily';

/** Always the public address, so a score shared from a local copy still leads somewhere. */
const HOME = 'https://jingynotyes.github.io/ringleader/';
const PARAM = 'daily', WORLD = 'world';
const num = (n: number) => Math.round(n).toLocaleString('en-US');

/** Null unless the key is a real calendar day. */
function parseDay(key: string): Date | null {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(key);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return dateKey(d) === key ? d : null; // 31 February rolls over, and gives itself away
}
const longDate = (d: Date) => d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

export function shareText(r: RunSummary): string {
  const day = r.daily ? parseDay(r.daily) : null;
  const hand = r.bestHand && HANDS[r.bestHand.hand];
  return [
    day ? `Ringleader daily show, ${longDate(day)}` : r.place ? `Ringleader: ${PLACES[r.place].name}` : 'Ringleader',
    `${num(r.score)} points${r.party ? ` with ${r.party} riders` : ''}, reached ${r.place ? 'night' : 'act'} ${r.act}`,
    // Secret hands stay secret until you make one.
    ...(r.bestHand && hand ? [`Best hand: ${hand.secret ? '? ? ?' : hand.name}, ${num(r.bestHand.total)}`] : []),
    day ? `${HOME}?${PARAM}=${r.daily}` : HOME,
  ].join('\n');
}

export interface Invite { note: string }

/** What a shared daily link should open. Null when there is no link, or its date is nonsense. */
export function readInvite(search = location.search, today = dateKey()): Invite | null {
  const key = new URLSearchParams(search).get(PARAM) ?? '', day = parseDay(key);
  if (!day) return null;
  if (key === today) return { note: '' };
  // Days are local, so a friend further east can send tomorrow's show.
  return { note: key < today ? `The ${longDate(day)} show has closed. Here is today’s.` : `The ${longDate(day)} show has not opened here yet. Here is today’s.` };
}

export const worldLink = (code: string) => `${HOME}?${WORLD}=${code}`;
/** The world a friend's link leads to, or null. */
export function readWorld(search = location.search): string | null {
  const code = (new URLSearchParams(search).get(WORLD) ?? '').toUpperCase();
  return /^[A-Z]{5}$/.test(code) ? code : null;
}

/** Drop the date or world from the address bar, so a reload or a bookmark does not keep reopening it. */
export function clearInvite() {
  const url = new URL(location.href);
  if (!url.searchParams.has(PARAM) && !url.searchParams.has(WORLD)) return;
  url.searchParams.delete(PARAM); url.searchParams.delete(WORLD);
  try { history.replaceState(history.state, '', url); } catch { /* some embeds forbid it; harmless */ }
}
