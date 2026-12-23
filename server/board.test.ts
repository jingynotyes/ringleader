/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, expect, it } from 'vitest';
import { FIRST, LAST, randomName, validName } from '../src/meta/names';
import { handle, type Env } from './board';

const NOW = Date.parse('2026-12-23T16:00:00Z'), TODAY = '2026-12-23';
const key = (n: number) => n.toString(16).padStart(32, '0');
let env: Env;

/** Just enough of D1 on top of Node's own SQLite. */
function memoryD1(): Env['DB'] {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const statement = (sql: string, args: never[] = []): ReturnType<Env['DB']['prepare']> => ({
    bind: (...v) => statement(sql, v as never[]),
    all: async <T>() => ({ results: db.prepare(sql).all(...args) as T[] }),
    first: async <T>() => (db.prepare(sql).get(...args) as T | undefined) ?? null,
  });
  return { prepare: (sql) => statement(sql), batch: async (s) => { for (const x of s) await x.all(); } };
}
async function call(path: string, body: unknown, now = NOW) {
  const r = await handle(new Request('https://board.test' + path, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }), env, now);
  return { status: r.status, body: await r.json() };
}
const show = (n: number, score: number, more = {}) => ({ key: key(n), name: 'Velvet Walrus', day: TODAY, score, act: 4, char: 'barnaby', billing: 0, ...more });
beforeEach(() => { env = { DB: memoryD1() }; });

it('ranks players by their best score, the earlier one first on a tie', async () => {
  await call('/score', show(1, 500));
  await call('/score', show(2, 900));
  await call('/score', show(3, 500), NOW + 1000);
  expect((await call('/score', show(1, 100))).body.you).toMatchObject({ rank: 2, count: 3, score: 500 });
  const { body } = await call('/board', { day: TODAY, key: key(3) });
  expect(body.top.map((r: { score: number; you: boolean }) => [r.score, r.you])).toEqual([[900, false], [500, false], [500, true]]);
  expect(body.you.rank).toBe(3);
});

it('keeps the boards apart', async () => {
  await call('/score', show(1, 500));
  await call('/score', show(1, 70, { day: 'all' }));
  expect((await call('/board', { day: 'all' })).body).toMatchObject({ count: 1, top: [{ score: 70 }], you: null });
  expect((await call('/board', { day: '2026-12-22' })).body).toEqual({ count: 0, top: [], you: null });
});

it('lists 50 and still tells number 60 where they are', async () => {
  for (let i = 1; i <= 60; i++) await call('/score', show(i, 10_000 - i));
  const { body } = await call('/board', { day: TODAY, key: key(60) });
  expect(body.top).toHaveLength(50);
  expect(body.you).toMatchObject({ rank: 60, count: 60 });
});

it('never gives out a key or an id', async () => {
  await call('/score', show(1, 500));
  const { body } = await call('/board', { day: TODAY });
  expect(Object.keys(body.top[0]).sort()).toEqual(['act', 'billing', 'char', 'name', 'rank', 'score', 'you']);
});

it('refuses what the game would never send', async () => {
  for (const bad of [{ name: 'Rude Word' }, { name: 'Velvet' }, { key: 'x' }, { score: 0 }, { score: 1.5 }, { score: '9' }, { score: 1e15 }, { act: -1 }, { char: '<b>' }, { billing: 'x' },
    { day: 'forever' }, { day: '2026-12-21' }, { day: '2026-12-25' }, { day: '2026-13-01' }]) expect((await call('/score', show(1, 500, bad))).status, JSON.stringify(bad)).toBe(400);
  expect((await call('/score', '{')).status).toBe(400);
  expect((await call('/score', 'null')).status).toBe(400);
  expect((await call('/score', ' '.repeat(5000))).status).toBe(400);
  expect((await call('/toString', {})).status).toBe(404);
  expect((await call('/board', { day: TODAY })).body.count).toBe(0);
});

it('takes a daily score from any time zone where the show is on', async () => {
  for (const day of ['2026-12-22', '2026-12-24']) expect((await call('/score', show(1, 5, { day }))).status).toBe(200);
});

it('renames and forgets a player, and nobody else', async () => {
  await call('/score', show(1, 500)); await call('/score', show(2, 400));
  await call('/rename', { key: key(1), name: 'Dizzy Otter' });
  await call('/forget', { key: key(2) });
  expect((await call('/board', { day: TODAY })).body.top).toMatchObject([{ name: 'Dizzy Otter', score: 500 }]);
});

it('slows down a flood', async () => {
  env.LIMIT = { limit: async () => ({ success: false }) };
  expect((await call('/score', show(1, 500))).status).toBe(429);
  expect((await call('/board', { day: TODAY })).status).toBe(200);
});

it('only makes names it accepts', () => {
  expect(new Set([...FIRST, ...LAST]).size).toBe(FIRST.length + LAST.length);
  for (let i = 0; i < 200; i++) expect(validName(randomName())).toBe(true);
});
