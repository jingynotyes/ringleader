// The leaderboard's score server: a Cloudflare Worker with a D1 database. See "Leaderboard" in the README.
import { handleOf, validName } from '../src/meta/username';
import { isRude } from './filter';

interface Statement { bind(...v: unknown[]): Statement; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> }
interface Limiter { limit(o: { key: string }): Promise<{ success: boolean }> }
export interface Env {
  DB: { prepare(sql: string): Statement; batch(s: Statement[]): Promise<unknown> };
  /** requests from one address */
  LIMIT?: Limiter;
  /** password attempts on one account */
  LOGIN?: Limiter;
}

const TOP = 50, DAY = 86_400_000;
type Obj = Record<string, unknown>;

class Refusal extends Error { constructor(public status: number, message: string) { super(message); } }
const need = (ok: boolean, what: string) => { if (!ok) throw new Refusal(400, what); };
const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v));
/** Players' days are local, so at any moment up to three dates are "today" or have only just ended somewhere. */
const isOpen = (day: string, now: number) => [-1, 0, 1].some((n) => new Date(now + n * DAY).toISOString().slice(0, 10) === day);

async function sha(text: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function keyHash(key: unknown): Promise<string> {
  need(typeof key === 'string' && /^[0-9a-f]{32}$/.test(key), 'key');
  return sha(key as string);
}
const playerWith = async (env: Env, hash: string) => (await env.DB.prepare('SELECT player FROM keys WHERE key = ?').bind(hash).first<{ player: string }>())?.player ?? null;
/** Whoever is logged in with this key. */
async function player(env: Env, key: unknown): Promise<string> {
  const id = await playerWith(env, await keyHash(key));
  if (!id) throw new Refusal(401, 'logged out');
  return id;
}
const isBanned = async (env: Env, handle: string) => !!await env.DB.prepare('SELECT 1 FROM banned WHERE handle = ?').bind(handle).first();
/** Whoever is logged in with this key, unless they were taken off the board. */
async function goodPlayer(env: Env, key: unknown): Promise<string> {
  const id = await player(env, key);
  if (await env.DB.prepare('SELECT 1 FROM players p JOIN banned b ON b.handle = p.handle WHERE p.id = ?').bind(id).first()) throw new Refusal(403, 'banned');
  return id;
}
/** The game sends 64 hex digits made from the password by a slow hash, so this quick one is enough. The id is the salt. */
const passHash = (id: string, pass: unknown) => {
  need(typeof pass === 'string' && /^[0-9a-f]{64}$/.test(pass), 'password');
  return sha(id + pass);
};

/** What everyone sees leaves out banned players, in the list and in the counting. */
const ROW = (s: string) => `scores ${s} JOIN players p${s} ON p${s}.id = ${s}.player AND p${s}.handle NOT IN (SELECT handle FROM banned)`;

const standing = (env: Env, day: string, id: string) => env.DB.prepare(`
  SELECT ps.name, s.score, s.act, s.char, s.billing,
    1 + (SELECT COUNT(*) FROM ${ROW('o')} WHERE o.day = s.day AND (o.score > s.score OR (o.score = s.score AND o.at < s.at))) AS rank,
    (SELECT COUNT(*) FROM ${ROW('c')} WHERE c.day = s.day) AS count
  FROM ${ROW('s')} WHERE s.day = ? AND s.player = ?`).bind(day, id).first<Obj>();

const ROUTES: Record<string, (b: Obj, env: Env, now: number) => Promise<unknown>> = {
  /** Opens an account, or changes the name and password of the one this key is logged in to. */
  async '/account'(b, env) {
    const hash = await keyHash(b.key), { name } = b;
    if (!validName(name)) throw new Refusal(400, 'name');
    if (isRude(name)) throw new Refusal(422, 'rude');
    const old = await playerWith(env, hash);
    if (old) await goodPlayer(env, b.key);
    const id = old ?? hash, handle = handleOf(name), pass = await passHash(id, b.pass);
    const taken = await env.DB.prepare('SELECT id FROM players WHERE handle = ? AND id <> ?').bind(handle, id).first();
    if (taken) throw new Refusal(409, 'taken');
    if (await isBanned(env, handle)) throw new Refusal(422, 'rude');
    try {
      if (old) await env.DB.prepare('UPDATE players SET name = ?, handle = ?, pass = ? WHERE id = ?').bind(name, handle, pass, id).all();
      else await env.DB.batch([
        env.DB.prepare('INSERT INTO players (id, name, handle, pass) VALUES (?, ?, ?, ?)').bind(id, name, handle, pass),
        env.DB.prepare('INSERT INTO keys (key, player) VALUES (?, ?)').bind(hash, id),
      ]);
    } catch (e) {
      if (/UNIQUE/.test(String(e))) throw new Refusal(409, 'taken'); // someone was a moment faster
      throw e;
    }
    return { name };
  },

  /** Logs a new key in to an existing account. */
  async '/login'(b, env) {
    const hash = await keyHash(b.key), { name } = b;
    if (!validName(name)) throw new Refusal(403, 'login');
    const handle = handleOf(name);
    if (env.LOGIN && !(await env.LOGIN.limit({ key: handle })).success) throw new Refusal(429, 'slow down');
    const p = await env.DB.prepare('SELECT id, name, pass FROM players WHERE handle = ?').bind(handle).first<{ id: string; name: string; pass: string }>();
    // The same answer for a wrong name and a wrong password.
    if (!p || p.pass !== await passHash(p.id, b.pass)) throw new Refusal(403, 'login');
    await env.DB.prepare('INSERT OR REPLACE INTO keys (key, player) VALUES (?, ?)').bind(hash, p.id).all();
    return { name: p.name };
  },

  async '/logout'(b, env) {
    await env.DB.prepare('DELETE FROM keys WHERE key = ?').bind(await keyHash(b.key)).all();
    return {};
  },

  /** Keeps the score if it beats the player's best on that board. Answers with where their best stands. */
  async '/score'(b, env, now) {
    const id = await goodPlayer(env, b.key), { day, score, act, char, billing } = b;
    need(day === 'all' || (isDay(day) && isOpen(day, now)), 'day');
    need(whole(score, 1, 1e12), 'score');
    need(whole(act, 0, 9999), 'act'); // 0: a record from before the leaderboard, act unknown
    need(typeof char === 'string' && /^[A-Za-z]{0,24}$/.test(char), 'char');
    need(whole(billing, 0, 99), 'billing');
    await env.DB.prepare(`
      INSERT INTO scores (day, player, score, act, char, billing, at) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (day, player) DO UPDATE SET score = excluded.score, act = excluded.act, char = excluded.char, billing = excluded.billing, at = excluded.at
      WHERE excluded.score > scores.score`).bind(day, id, score, act, char, billing, now).all();
    return { you: await standing(env, day as string, id) };
  },

  async '/board'(b, env) {
    const { day } = b;
    need(day === 'all' || isDay(day), 'day');
    const id = b.key == null ? null : await playerWith(env, await keyHash(b.key));
    const { results } = await env.DB.prepare(`SELECT s.player, ps.name, s.score, s.act, s.char, s.billing
      FROM ${ROW('s')} WHERE s.day = ? ORDER BY s.score DESC, s.at LIMIT ${TOP}`).bind(day).all<Obj>();
    const n = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${ROW('s')} WHERE s.day = ?`).bind(day).first<{ n: number }>();
    return {
      count: n?.n ?? 0,
      top: results.map(({ player, ...r }, i) => ({ ...r, rank: i + 1, you: player === id })),
      you: id && await standing(env, day as string, id),
    };
  },

  /** Notes that someone found a name offensive. A person decides what to do about it. */
  async '/report'(b, env, now) {
    if (!validName(b.name)) throw new Refusal(400, 'name');
    await env.DB.prepare(`INSERT INTO reports (handle, name, times, last) SELECT handle, name, 1, ? FROM players WHERE handle = ?
      ON CONFLICT (handle) DO UPDATE SET name = excluded.name, times = times + 1, last = excluded.last`).bind(now, handleOf(b.name)).all();
    return {};
  },

  /** Deletes the account and everything in it. */
  async '/forget'(b, env) {
    const id = await player(env, b.key);
    await env.DB.batch([env.DB.prepare('DELETE FROM scores WHERE player = ?').bind(id), env.DB.prepare('DELETE FROM keys WHERE player = ?').bind(id), env.DB.prepare('DELETE FROM players WHERE id = ?').bind(id)]);
    return {};
  },
};

export async function handle(req: Request, env: Env, now = Date.now()): Promise<Response> {
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'cache-control': 'no-store' };
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  try {
    const path = new URL(req.url).pathname;
    const route = Object.hasOwn(ROUTES, path) ? ROUTES[path] : null;
    if (!route || req.method !== 'POST') throw new Refusal(404, 'nothing here');
    // The address is only used to count requests, and is not kept with the scores.
    if (path !== '/board' && env.LIMIT && !(await env.LIMIT.limit({ key: req.headers.get('cf-connecting-ip') ?? '' })).success) throw new Refusal(429, 'slow down');
    const text = await req.text();
    need(text.length < 1000, 'size');
    let body: unknown;
    try { body = JSON.parse(text); } catch { /* refused below */ }
    need(!!body && typeof body === 'object', 'json');
    return Response.json(await route(body as Obj, env, now), { headers });
  } catch (e) {
    if (e instanceof Refusal) return Response.json({ error: e.message }, { status: e.status, headers });
    console.error(e);
    return Response.json({ error: 'server' }, { status: 500, headers });
  }
}

export default { fetch: (req: Request, env: Env) => handle(req, env) };
