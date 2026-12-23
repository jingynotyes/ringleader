/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, expect, it } from 'vitest';
import { handle, type Env } from './board';
import { CORE } from './blocked';
import { isRude } from './filter';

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
const show = (n: number, score: number, more = {}) => ({ key: key(n), day: TODAY, score, act: 4, char: 'barnaby', billing: 0, ...more });
const PASS = 'a'.repeat(64), OTHER = 'b'.repeat(64);
const join = (n: number, name = `Rider${n}`, pass = PASS) => call('/account', { key: key(n), name, pass });
beforeEach(async () => { env = { DB: memoryD1() }; for (let i = 1; i <= 3; i++) await join(i); });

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
  for (let i = 4; i <= 60; i++) await join(i);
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
  for (const bad of [{ key: 'x' }, { score: 0 }, { score: 1.5 }, { score: '9' }, { score: 1e15 }, { act: -1 }, { char: '<b>' }, { billing: 'x' },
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

it('takes scores only from someone who is logged in', async () => {
  expect((await call('/score', { ...show(1, 500), key: key(99) })).status).toBe(401);
});

it('gives each name to one player, however it is written', async () => {
  await join(4, 'Dizzy_Otter');
  for (const name of ['Dizzy_Otter', 'dizzyotter', 'DIZZY__OTTER']) expect(await join(5, name)).toMatchObject({ status: 409, body: { error: 'taken' } });
  expect((await join(4, 'DizzyOtter')).status).toBe(200); // their own
});

it('refuses names that are badly formed or rude, on a change too', async () => {
  for (const name of ['ab', '1abc', 'has space', 'a'.repeat(17), 'naïve', '<b>hi', 7, null]) expect(await join(5, name as string), String(name)).toMatchObject({ status: 400 });
  expect(await join(5, CORE[0])).toMatchObject({ status: 422, body: { error: 'rude' } });
  expect((await join(1, CORE[0])).status).toBe(422);
  expect((await call('/score', show(1, 5))).body.you.name).toBe('Rider1');
});

it('logs in on another device with the right password only', async () => {
  await call('/score', show(1, 500));
  const login = (name: string, pass: string) => call('/login', { key: key(50), name, pass });
  const wrong = await login('Rider1', OTHER);
  expect(wrong.status).toBe(403);
  expect(await login('Nobody', PASS)).toEqual(wrong);
  expect(await login('rider1', PASS)).toMatchObject({ status: 200, body: { name: 'Rider1' } });
  expect((await call('/score', show(50, 900))).body.you).toMatchObject({ name: 'Rider1', score: 900, count: 1 });
  await call('/logout', { key: key(50) });
  expect((await call('/score', show(50, 950))).status).toBe(401);
  expect((await call('/score', show(1, 950))).status).toBe(200);
});

it('changes a password', async () => {
  await join(1, 'Rider1', OTHER);
  expect((await call('/login', { key: key(50), name: 'Rider1', pass: PASS })).status).toBe(403);
  expect((await call('/login', { key: key(50), name: 'Rider1', pass: OTHER })).status).toBe(200);
});

it('deletes one account whole, on every device, and frees its name', async () => {
  await call('/score', show(1, 500)); await call('/score', show(2, 400));
  await call('/login', { key: key(50), name: 'Rider2', pass: PASS });
  await call('/forget', { key: key(2) });
  expect((await call('/board', { day: TODAY })).body.top).toMatchObject([{ name: 'Rider1', score: 500 }]);
  expect((await call('/score', show(50, 5))).status).toBe(401);
  expect((await join(7, 'Rider2')).status).toBe(200);
});

it('hides a banned player everywhere and keeps the name from coming back', async () => {
  await call('/score', show(1, 900)); await call('/score', show(2, 500));
  await env.DB.prepare('INSERT INTO banned (handle) VALUES (?)').bind('rider1').all();
  expect((await call('/board', { day: TODAY, key: key(2) })).body).toMatchObject({ count: 1, top: [{ name: 'Rider2' }], you: { rank: 1, count: 1 } });
  expect((await call('/board', { day: TODAY, key: key(1) })).body.you).toBeNull();
  expect(await call('/score', show(1, 950))).toMatchObject({ status: 403, body: { error: 'banned' } });
  expect(await join(1, 'NewName')).toMatchObject({ status: 403, body: { error: 'banned' } });
  expect((await call('/forget', { key: key(1) })).status).toBe(200); // they may still delete everything
  expect((await join(8, 'Rider_1')).status).toBe(422);
});

it('counts reports of names that exist, without keeping who sent them', async () => {
  for (const name of ['Rider1', 'rider1', 'Nobody']) expect((await call('/report', { name })).status).toBe(200);
  const { results } = await env.DB.prepare('SELECT * FROM reports').all();
  expect(results).toEqual([{ handle: 'rider1', name: 'Rider1', times: 2, last: NOW }]);
});

it('slows down a flood', async () => {
  env.LIMIT = { limit: async () => ({ success: false }) };
  expect((await call('/score', show(1, 500))).status).toBe(429);
  expect((await call('/board', { day: TODAY })).status).toBe(200);
});

it('slows down password guessing on one account', async () => {
  const seen: string[] = [];
  env.LOGIN = { limit: async ({ key: k }) => { seen.push(k); return { success: false }; } };
  expect((await call('/login', { key: key(50), name: 'Rider_1', pass: PASS })).status).toBe(429);
  expect(seen).toEqual(['rider1']);
});

it('sees through disguises', () => {
  const digit: Record<string, string> = { a: '4', e: '3', i: '1', o: '0', s: '5', t: '7' };
  const disguises: ((w: string) => string)[] = [
    (w) => w, (w) => w.toUpperCase(), (w) => 'Mr_' + w, (w) => w + '69', (w) => [...w].join('_'), (w) => [...w].reverse().join(''),
    (w) => w.replace(/[aeiost]/g, (c) => digit[c]), (w) => w.replace(/[aeiou]/, '_'), (w) => w.replace(/[aeiou]/, '8'),
    (w) => w[0].repeat(4) + w.slice(1), (w) => w[0] + w[1].repeat(4) + w.slice(2), (w) => w[0] + w[2] + w[1] + w.slice(3), (w) => w.replace(/u/, 'v'),
  ];
  disguises.forEach((d, i) => expect(CORE.filter((w) => !isRude(d(w))).length, `disguise ${i}`).toBe(0));
});

it('leaves innocent names alone', () => {
  const fine = 'Mason DragonSlayer99 CoolKid2012 BassPlayer PixelFox Night_Knight GrassHopper ButterCup TitanMax Cassidy Nigel Hancock Peacock Dickens SniperWolf SkyScraper Essex Scunthorpe Hitchcock Kung_Fu Bubbles123 Isabella Rapunzel Priya Mohammed Nguyen Fatima Sukhdeep Naruto Minecrafter Analise Titus Phoebe Result Prepared Trapper Grape_Soda Class_Clown Dragging BadmintonPro';
  expect(fine.split(' ').filter(isRude)).toEqual([]);
});

it('refuses phone numbers and staff names', () => {
  for (const n of ['Call5551234', 'Admin', 'The_Ringleader', 'M0derator']) expect(isRude(n), n).toBe(true);
});
