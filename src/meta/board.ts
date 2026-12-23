import type { RunSummary } from '../types';
import { dailyFor, dateKey } from './daily';
import { getSave, setSave, type Save } from './save';
import { handleOf } from './username';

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

/** The server said no, and sending the same again will not help. `why` is its reason. */
export class Refused extends Error { constructor(public status: number, public why: string) { super(why); } }
async function post<T>(path: string, body: object): Promise<T> {
  // Sent as plain text, which spares the browser a permission request before each call.
  const r = await fetch(SERVER + path, { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  if (r.status >= 400 && r.status < 500 && r.status !== 429) throw new Refused(r.status, String(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? ''));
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
      try {
        const { you } = await post<{ you: Standing | null }>('/score', e);
        if (you) got[e.day] = you;
      } catch (err) {
        if (!(err instanceof Refused)) throw err;
        if (err.status === 401) setSave((s) => ({ ...s, rider: null })); // the account was deleted on another device
      }
    }
    setQueue(queue.filter((o) => o !== e));
  }
  return got;
}
let line: Promise<unknown> = Promise.resolve();
/** One at a time, so that nothing is sent twice or overtakes a change of account. */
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
  const b = await post<Board>('/board', { day, key: getSave().rider?.key }), now = b.you?.name;
  // renamed on another device
  if (now) setSave((s) => (s.rider && s.rider.name !== now ? { ...s, rider: { ...s.rider, name: now } } : s));
  return b;
}

const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
/** What the server gets instead of the password: slow to work back from, and different for every name. */
async function derive(name: string, password: string): Promise<string> {
  const text = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', text.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: text.encode(`ringleader:${handleOf(name)}`), iterations: 300_000 }, base, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function enter(key: string, name: string) {
  setSave((s) => ({ ...s, rider: { key, name } }));
  for (const e of bests(getSave())) enqueue({ ...e, key });
}
// Each of these rejects, changing nothing, if the server refused or could not be reached.
export async function signUp(name: string, password: string): Promise<void> {
  const key = newKey(), pass = await derive(name, password);
  await inTurn(() => post('/account', { key, name, pass }));
  enter(key, name);
}
export async function logIn(name: string, password: string): Promise<void> {
  const key = newKey(), pass = await derive(name, password);
  enter(key, (await inTurn(() => post<{ name: string }>('/login', { key, name, pass }))).name);
}
/** A new name, a new password, or both. Being logged in is proof enough, which also rescues a forgotten password. */
export async function changeAccount(name: string, password: string): Promise<void> {
  const rider = getSave().rider, pass = await derive(name, password);
  if (!rider) return;
  await inTurn(async () => {
    await post('/account', { key: rider.key, name, pass });
    setSave((s) => ({ ...s, rider: { ...rider, name } }));
  });
}
async function leaveBy(path: '/logout' | '/forget'): Promise<void> {
  const rider = getSave().rider;
  if (!rider) return;
  await inTurn(async () => {
    await sendAll().catch(() => {});
    await post(path, { key: rider.key }).catch((e) => { if (!(e instanceof Refused && e.status === 401)) throw e; }); // 401: already gone
    setSave((s) => ({ ...s, rider: null }));
  });
}
/** Tells whoever runs the game that a name is offensive. */
export const report = (name: string) => post('/report', { name });
export const logOut = () => leaveBy('/logout');
/** Deletes the account and every score in it. */
export const deleteAccount = () => leaveBy('/forget');

export function ordinal(n: number): string {
  const t = n % 100, u = n % 10;
  return n.toLocaleString('en-US') + (t > 10 && t < 14 ? 'th' : u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th');
}
