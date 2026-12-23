import { expect, it } from 'vitest';
import { CRATE_ODDS, CRATE_PRICE, HELD, HELD_IDS } from '../content';
import { makeRng } from '../engine/math';
import { Sim } from '../engine/sim';
import { config, quietHost } from '../engine/stress';
import type { HeldId, Rarity } from '../types';
import { carried, crateEmpty, crateOdds, openCrate } from './crate';
import { dailyConfig, dailyFor } from './daily';
import { freshSave, parseRun, parseSave, type Save } from './save';

const rich = (over: Partial<Save> = {}): Save => ({ ...freshSave(), tickets: 100_000, ...over });
const top = (id: HeldId) => HELD[id].levels.length;
const show = (id: HeldId, level = 1) => new Sim(config({ held: { id, level } }), 690, 392, quietHost());

it('charges for a crate and puts the first prize in hand', () => {
  const r = openCrate(rich({ tickets: CRATE_PRICE }), () => 0.5)!;
  expect(r.save.tickets).toBe(0);
  expect(r.save.items).toEqual({ [r.prize.id]: 1 });
  expect(carried(r.save)).toEqual({ id: r.prize.id, level: 1 });
});

it('keeps the crate shut for someone who cannot pay', () => {
  expect(openCrate(rich({ tickets: CRATE_PRICE - 1 }))).toBeNull();
});

it('never wastes a crate, and closes once everything is at its top level', () => {
  let s = rich();
  const random = makeRng(4), need = HELD_IDS.reduce((n, id) => n + top(id), 0);
  for (let i = 0; i < need; i++) s = openCrate(s, random)!.save;
  for (const id of HELD_IDS) expect(s.items[id]).toBe(top(id));
  expect(s.crates).toBe(need);
  expect(crateEmpty(s)).toBe(true);
  expect(openCrate(s, random)).toBeNull();
});

it('pays out at the odds it shows', () => {
  const random = makeRng(9), won: Record<Rarity, number> = { common: 0, rare: 0, legendary: 0 }, N = 20_000;
  for (let i = 0; i < N; i++) won[HELD[openCrate(rich(), random)!.prize.id].rarity]++;
  for (const r of Object.keys(won) as Rarity[]) expect(Math.abs((won[r] / N) * 100 - CRATE_ODDS[r])).toBeLessThan(1.5);
  const noLegends = rich({ items: { safetyNet: top('safetyNet'), goldenCane: top('goldenCane') } });
  expect(crateOdds(noLegends).legendary).toBe(0);
  expect(crateOdds(noLegends).common + crateOdds(noLegends).rare).toBeCloseTo(100);
});

it('loads older saves, and distrusts odd ones', () => {
  const { items: _i, held: _h, crates: _c, ...old } = freshSave();
  expect(parseSave(JSON.stringify(old))).toMatchObject({ items: {}, held: null, crates: 0 });
  const s = parseSave(JSON.stringify({ ...freshSave(), items: { hatBox: 99, jetpack: 2, luckyPenny: 'x' }, held: 'jetpack' }));
  expect(s.items).toEqual({ hatBox: top('hatBox'), luckyPenny: 1 });
  expect(s.held).toBeNull();
});

it('leaves held items out of the daily show', () => {
  expect(dailyConfig(dailyFor('2026-12-23'), rich({ items: { hatBox: 2 }, held: 'hatBox' })).held ?? null).toBeNull();
});

it('catches the player once with the Safety Net, even across a saved run', () => {
  const s = show('safetyNet');
  s.startAct(4);
  const hit = (q: Sim) => { q.p.invuln = 0; q.shots = [{ type: 'tomato', x: q.p.x, y: q.p.y, fx: 0, fy: 0, t: 1, dur: 1, r: 60 }]; q.update(1 / 120); };
  s.p.hats = s.hud.hats = 1;
  hit(s);
  expect([s.state, s.hud.hats, s.hud.heldSpent]).toEqual(['act', 2, true]);
  const run = parseRun(JSON.stringify(s.checkpoint('act')))!;
  const back = new Sim(run.cfg, 690, 392, quietHost());
  back.restore(run);
  back.startAct(run.act);
  hit(back); hit(back);
  expect(back.state).toBe('dead');
});

it('packs the same trunk for the same show, and does not pack it again on continue', () => {
  const s = show('travelTrunk', 2);
  expect(s.hud.props).toHaveLength(2);
  expect(show('travelTrunk', 2).hud.props).toEqual(s.hud.props);
  s.startAct(2);
  const run = parseRun(JSON.stringify(s.checkpoint('act')))!, back = new Sim(run.cfg, 690, 392, quietHost());
  back.restore(run);
  expect(back.hud.props).toEqual(s.hud.props);
});

it('gives each boost what it says', () => {
  const plain = new Sim(config({}), 690, 392, quietHost());
  expect(show('hatBox', 2).hud.hats).toBe(plain.hud.hats + 2);
  expect(show('blackBook', 3).rerolls).toBe(plain.rerolls + 3);
  expect(show('spareSpool', 3).ribbonMax / plain.ribbonMax).toBeCloseTo(1.2);
  expect(show('swivelSeat').turn / plain.turn).toBeCloseTo(1.08);
  const watch = show('pocketWatch', 3); watch.startAct(2); plain.startAct(2);
  expect(watch.hud.timeLeft - plain.hud.timeLeft).toBe(7);
});
