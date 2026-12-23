import { expect, it } from 'vitest';
import { BILLINGS } from '../content';
import { Sim } from '../engine/sim';
import { config, quietHost } from '../engine/stress';
import { applyRun, freshSave, parseRun } from './save';

function saved() {
  const s = new Sim(config({ props: ['soreLoser'] }), 690, 392, quietHost());
  s.startAct(5);
  return s.checkpoint('draft');
}

it('continues a saved run', () => {
  const run = parseRun(JSON.stringify(saved()))!;
  const s = new Sim(run.cfg, 690, 392, quietHost());
  s.restore(run);
  s.rollDraft();
  expect(s.take(s.options[0].id)).toBe(true);
  expect(s.hud.act).toBe(6);
  expect(s.hud.props[0]).toBe('soreLoser');
});

it('drops props and mutators it does not know from a saved run', () => {
  const run = saved() as unknown as { cfg: { pool: string[]; mutators: string[] } };
  run.cfg.pool.push('jetpack'); run.cfg.mutators.push('zeroGravity');
  const back = parseRun(JSON.stringify(run))!;
  expect(back.cfg.pool).not.toContain('jetpack');
  expect(back.cfg.mutators).toEqual([]);
});

it('refuses a run it cannot read', () => {
  for (const raw of [null, '', '{', '[]', '{"v":1}', JSON.stringify({ ...saved(), hats: 0 })]) expect(parseRun(raw)).toBeNull();
});

it('never unlocks a billing that does not exist', () => {
  // the career was erased from settings during a run at the top billing
  const s = new Sim(config({ billing: BILLINGS.length - 1 }), 690, 392, quietHost());
  s.won = true;
  const r = applyRun(freshSave(), s.summary());
  expect(BILLINGS[r.newUnlocks.billing!]).toBeDefined();
  expect(r.save.maxBilling).toBe(BILLINGS.length - 1);
});
