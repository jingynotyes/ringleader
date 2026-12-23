import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { RunSummary } from '../types';
import { BILLINGS } from '../content';
import { bests, changeAccount, deleteAccount, logIn, logOut, ordinal, signUp, submit } from './board';
import { exportCode, freshSave, getSave, importCode, parseSave, resetSave, setSave } from './save';

const rider = { key: 'a'.repeat(32), name: 'VelvetWalrus' };
const run = (score: number, more = {}) => ({ score, act: 3, char: 'barnaby', billing: 0, daily: null, ...more }) as RunSummary;
let sent: { path: string; key: string; score?: number; name?: string; pass?: string }[], up: boolean, refuse: number;
beforeEach(() => {
  sent = []; up = true; refuse = 0;
  setSave({ ...freshSave(), rider });
  vi.stubGlobal('fetch', async (url: string, o: { body: string }) => {
    if (!up) throw new TypeError('offline');
    const b = JSON.parse(o.body);
    sent.push({ path: url, ...b });
    if (refuse) return Response.json({ error: 'rude' }, { status: refuse });
    return Response.json({ name: 'VelvetWalrus', you: { rank: 1, count: 1, score: b.score } });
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

it('stays logged in when leaving or a change did not get through', async () => {
  up = false;
  for (const f of [deleteAccount, logOut, () => changeAccount('DizzyOtter', 'secret1')]) await expect(f()).rejects.toThrow();
  expect(getSave().rider).toEqual(rider);
  up = true;
  await changeAccount('DizzyOtter', 'secret1');
  expect(getSave().rider).toEqual({ ...rider, name: 'DizzyOtter' });
  await deleteAccount();
  expect(getSave().rider).toBeNull();
});

it('never sends the password, and makes the same thing of it on every device', async () => {
  setSave(freshSave());
  await signUp('Velvet_Walrus', 'hunter22');
  const [first] = sent;
  expect(first.pass).toMatch(/^[0-9a-f]{64}$/);
  expect(JSON.stringify(sent)).not.toContain('hunter22');
  expect(getSave().rider).toEqual({ key: first.key, name: 'Velvet_Walrus' });
  setSave(freshSave());
  await logIn('velvetwalrus', 'hunter22');
  expect(sent[1].pass).toBe(first.pass);
  expect(sent[1].key).not.toBe(first.key);
  expect(getSave().rider!.name).toBe('VelvetWalrus'); // as the server spells it
});

it('stays out when the server refuses the name', async () => {
  setSave(freshSave()); refuse = 422;
  await expect(signUp('Whatever', 'hunter22')).rejects.toMatchObject({ why: 'rude' });
  expect(getSave().rider).toBeNull();
});

it('logs out here when the account was deleted elsewhere', async () => {
  refuse = 401;
  expect(await submit(run(50))).toBeNull();
  expect(getSave().rider).toBeNull();
  setSave((s) => ({ ...s, rider }));
  await logOut();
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
