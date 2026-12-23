import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { RunSummary } from '../types';
import { BILLINGS } from '../content';
import { bests, ordinal, retire, ride, submit } from './board';
import { exportCode, freshSave, getSave, importCode, parseSave, resetSave, setSave } from './save';

const rider = { key: 'a'.repeat(32), name: 'Velvet Walrus' };
const run = (score: number, more = {}) => ({ score, act: 3, char: 'barnaby', billing: 0, daily: null, ...more }) as RunSummary;
let sent: { path: string; score?: number; name?: string }[], up: boolean;
beforeEach(() => {
  sent = []; up = true;
  setSave({ ...freshSave(), rider });
  vi.stubGlobal('fetch', async (url: string, o: { body: string }) => {
    if (!up) throw new TypeError('offline');
    const b = JSON.parse(o.body);
    sent.push({ path: url, ...b });
    return Response.json({ you: { rank: 1, count: 1, score: b.score } });
  });
});
afterEach(() => vi.unstubAllGlobals());

it('sends nothing for a player who has not signed up, or for a crew', async () => {
  expect(await submit(run(50, { party: 2 }))).toBeNull();
  expect(await submit(run(50, { place: 'lake' }))).toBeNull(); // paid by the job, not by the hand
  setSave(freshSave());
  expect(await submit(run(50))).toBeNull();
  expect(sent).toEqual([]);
});

it('keeps the best score played offline and sends it once the server is back', async () => {
  up = false;
  await expect(submit(run(300))).rejects.toThrow();
  await expect(submit(run(200))).rejects.toThrow();
  up = true;
  expect(await submit(run(100))).toMatchObject({ score: 300 });
  expect(sent.map((s) => s.score)).toEqual([300]);
});

it('stays signed up when leaving did not get through', async () => {
  up = false;
  await expect(retire()).rejects.toThrow();
  expect(getSave().rider).toEqual(rider);
  await expect(ride('Dizzy Otter')).rejects.toThrow();
  expect(getSave().rider).toEqual(rider);
  up = true;
  await ride('Dizzy Otter');
  expect(getSave().rider!.name).toBe('Dizzy Otter');
  await retire();
  expect(getSave().rider).toBeNull();
});

it('brings along the records from before signing up', () => {
  const s = freshSave();
  expect(bests(s)).toEqual([]);
  s.best.score = BILLINGS.map((_, i) => (i === 1 ? 800 : 5));
  s.daily['2026-12-23'] = { score: 90, act: 2, won: false, tries: 1 };
  expect(bests(s, '2026-12-23')).toMatchObject([{ day: '2026-12-23', score: 90, act: 2 }, { day: 'all', score: 800, billing: 1, act: 0, char: '' }]);
});

it('keeps the leaderboard name in a save, and through an erased or older career', () => {
  expect(parseSave(JSON.stringify(getSave())).rider).toEqual(rider);
  for (const bad of [{ ...rider, key: 'x' }, { ...rider, name: 'Rude Word' }, 'x']) expect(parseSave(JSON.stringify({ ...freshSave(), rider: bad })).rider).toBeNull();
  setSave(freshSave());
  const old = exportCode();
  setSave((s) => ({ ...s, rider }));
  expect(importCode(old)).toBe(true);
  expect(getSave().rider).toEqual(rider);
  resetSave();
  expect(getSave().rider).toEqual(rider);
});

it('says places properly', () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 102, 1112].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '102nd', '1,112th']);
});
