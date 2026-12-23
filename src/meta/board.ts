import type { RunSummary } from '../types';
import { dailyFor, dateKey } from './daily';
import { randomName } from './names';
import { getSave, setSave, type Save } from './save';

/** Where the score server lives (server/board.ts). Empty hides the leaderboard. */
const URL_LIVE = 'https://ringleader-board.ringleader-game.workers.dev';
const SERVER: string = import.meta.env.VITE_BOARD ?? URL_LIVE;
export const hasBoard = !!SERVER;

/** A daily show's date, or 'all' for the best ordinary show ever. */
export type BoardId = string;
export interface Entry { day: BoardId; score: number; act: number; char: string; billing: number }
export interface Row extends Omit<Entry, 'day'> { name: string; rank: number; you?: boolean }
export interface Standing extends Row { count: number }
export interface Board { count: number; top: Row[]; you: Standing | null }

class Refused extends Error {}
async function post<T>(path: string, body: object): Promise<T> {
  // Sent as plain text, which spares the browser a permission request before each call.
  const r = await fetch(SERVER + path, { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  if (r.status >= 400 && r.status < 500 && r.status !== 429) throw new Refused(`${path} ${r.status}`);
  if (!r.ok) throw new Error(`${path} ${r.status}`);
  return r.json() as Promise<T>;
}

// ---- scores on their way ----
// They wait here until the server has them, so a show played offline still counts later.
const QUEUE = 'ringleader.board';
type Waiting = Entry & { key: string };
let queue: Waiting[] = (() => { try { const q: unknown = JSON.parse(localStorage.getItem(QUEUE) ?? '[]'); return Array.isArray(q) ? q.filter((e) => e && typeof e === 'object') : []; } catch { return []; } })();
function setQueue(q: Waiting[]) {
  queue = q;
  try { localStorage.setItem(QUEUE, JSON.stringify(q)); } catch { /* wait in memory instead */ }
}
function enqueue(e: Waiting) {
  const same = queue.find((o) => o.day === e.day && o.key === e.key);
  if (same && same.score >= e.score) return;
  setQueue([...queue.filter((o) => o !== same), e]);
}

async function sendAll(): Promise<Record<BoardId, Standing>> {
  const got: Record<BoardId, Standing> = {};
  for (const e of queue) {
    const rider = getSave().rider;
    if (rider && e.key === rider.key) {
      try { const { you } = await post<{ you: Standing | null }>('/score', { ...e, name: rider.name }); if (you) got[e.day] = you; } catch (err) { if (!(err instanceof Refused)) throw err; }
    }
    setQueue(queue.filter((o) => o !== e));
  }
  return got;
}
let line: Promise<unknown> = Promise.resolve();
/** One at a time, so that nothing is sent twice or overtakes a change of name. */
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const p = line.then(job);
  line = p.catch(() => {});
  return p;
}

// ---- what counts ----
/** A crew's score is not one rider's. */
export const counts = (r: RunSummary) => !r.party && !r.place && r.score > 0;

/** The records a career already holds, for someone who signs up later. */
export function bests(s: Save, today = dateKey()): Entry[] {
  const out: Entry[] = [], d = s.daily[today];
  if (d && d.score > 0) out.push({ day: today, score: d.score, act: d.act, char: dailyFor(today).char, billing: 0 });
  const score = Math.max(...s.best.score), billing = s.best.score.indexOf(score);
  if (score > 0) {
    const run = s.runs.find((r) => !r.daily && r.score === score && r.billing === billing);
    out.push({ day: 'all', score, act: run?.act ?? 0, char: run?.char ?? '', billing });
  }
  return out;
}

// ---- what the screens call ----
/** Sends a finished show. Resolves to where the player's best on that board stands, or null if that board has closed. */
export async function submit(r: RunSummary): Promise<Standing | null> {
  const rider = getSave().rider, day = r.daily ?? 'all';
  if (!rider || !counts(r)) return null;
  const e = { key: rider.key, day, score: r.score, act: r.act, char: r.char, billing: r.billing };
  enqueue(e); // kept even if the page closes now
  // Whoever is ahead in the line may have sent it already. Sending it again is harmless, and brings the answer here.
  return (await inTurn(() => { enqueue(e); return sendAll(); }))[day] ?? null;
}

export async function fetchBoard(day: BoardId): Promise<Board> {
  await inTurn(sendAll).catch(() => {}); // the board can still be read
  return post<Board>('/board', { day, key: getSave().rider?.key });
}

const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
/** Signs up, or changes name. Rejects, changing nothing, if a new name could not be sent. */
export async function ride(name: string): Promise<void> {
  const rider = getSave().rider;
  if (rider) {
    await inTurn(async () => {
      await post('/rename', { key: rider.key, name });
      setSave((s) => ({ ...s, rider: { ...rider, name } }));
    });
  } else {
    const key = newKey();
    setSave((s) => ({ ...s, rider: { key, name } }));
    for (const e of bests(getSave())) enqueue({ ...e, key });
  }
}
/** Takes every score off the server. Rejects, changing nothing, if it could not be reached. */
export async function retire(): Promise<void> {
  const rider = getSave().rider;
  if (!rider) return;
  await inTurn(async () => {
    await post('/forget', { key: rider.key });
    setSave((s) => ({ ...s, rider: null }));
  });
}
export const suggestName = () => randomName();

export function ordinal(n: number): string {
  const t = n % 100, u = n % 10;
  return n.toLocaleString('en-US') + (t > 10 && t < 14 ? 'th' : u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th');
}
