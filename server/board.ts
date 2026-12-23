// The leaderboard's score server: a Cloudflare Worker with a D1 database. See "Leaderboard" in the README.
import { validName } from '../src/meta/names';

interface Statement { bind(...v: unknown[]): Statement; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> }
export interface Env {
  DB: { prepare(sql: string): Statement; batch(s: Statement[]): Promise<unknown> };
  LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> };
}

const TOP = 50, DAY = 86_400_000;
type Obj = Record<string, unknown>;

class Refusal extends Error { constructor(public status: number, message: string) { super(message); } }
const need = (ok: boolean, what: string) => { if (!ok) throw new Refusal(400, what); };
const whole = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v));
/** Players' days are local, so at any moment up to three dates are "today" or have only just ended somewhere. */
const isOpen = (day: string, now: number) => [-1, 0, 1].some((n) => new Date(now + n * DAY).toISOString().slice(0, 10) === day);

async function playerId(key: unknown): Promise<string> {
  need(typeof key === 'string' && /^[0-9a-f]{32}$/.test(key), 'key');
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key as string));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const setName = (env: Env, id: string, name: string) =>
  env.DB.prepare('INSERT INTO players (id, name) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name').bind(id, name);

const standing = (env: Env, day: string, id: string) => env.DB.prepare(`
  SELECT p.name, s.score, s.act, s.char, s.billing,
    1 + (SELECT COUNT(*) FROM scores o WHERE o.day = s.day AND (o.score > s.score OR (o.score = s.score AND o.at < s.at))) AS rank,
    (SELECT COUNT(*) FROM scores c WHERE c.day = s.day) AS count
  FROM scores s JOIN players p ON p.id = s.player WHERE s.day = ? AND s.player = ?`).bind(day, id).first<Obj>();

const ROUTES: Record<string, (b: Obj, env: Env, now: number) => Promise<unknown>> = {
  /** Keeps the score if it beats the player's best on that board. Answers with where their best stands. */
  async '/score'(b, env, now) {
    const id = await playerId(b.key), { name, day, score, act, char, billing } = b;
    need(validName(name), 'name');
    need(day === 'all' || (isDay(day) && isOpen(day, now)), 'day');
    need(whole(score, 1, 1e12), 'score');
    need(whole(act, 0, 9999), 'act'); // 0: a record from before the leaderboard, act unknown
    need(typeof char === 'string' && /^[A-Za-z]{0,24}$/.test(char), 'char');
    need(whole(billing, 0, 99), 'billing');
    await env.DB.batch([setName(env, id, name as string), env.DB.prepare(`
      INSERT INTO scores (day, player, score, act, char, billing, at) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (day, player) DO UPDATE SET score = excluded.score, act = excluded.act, char = excluded.char, billing = excluded.billing, at = excluded.at
      WHERE excluded.score > scores.score`).bind(day, id, score, act, char, billing, now)]);
    return { you: await standing(env, day as string, id) };
  },

  async '/board'(b, env) {
    const { day } = b;
    need(day === 'all' || isDay(day), 'day');
    const id = b.key == null ? null : await playerId(b.key);
    const { results } = await env.DB.prepare(`SELECT s.player, p.name, s.score, s.act, s.char, s.billing
      FROM scores s JOIN players p ON p.id = s.player WHERE s.day = ? ORDER BY s.score DESC, s.at LIMIT ${TOP}`).bind(day).all<Obj>();
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM scores WHERE day = ?').bind(day).first<{ n: number }>();
    return {
      count: n?.n ?? 0,
      top: results.map(({ player, ...r }, i) => ({ ...r, rank: i + 1, you: player === id })),
      you: id && await standing(env, day as string, id),
    };
  },

  async '/rename'(b, env) {
    const id = await playerId(b.key);
    need(validName(b.name), 'name');
    await env.DB.prepare('UPDATE players SET name = ? WHERE id = ?').bind(b.name, id).all();
    return {};
  },

  async '/forget'(b, env) {
    const id = await playerId(b.key);
    await env.DB.batch([env.DB.prepare('DELETE FROM scores WHERE player = ?').bind(id), env.DB.prepare('DELETE FROM players WHERE id = ?').bind(id)]);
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
