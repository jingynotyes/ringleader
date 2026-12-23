import { expect, it } from 'vitest';
import { BILLINGS, PLAIN } from '../content';
import { Sim } from '../engine/sim';
import { config, quietHost } from '../engine/stress';
import { applyRun, buyLook, freshSave, getSave, ownsLook, parseRun, parseSave, setSave } from './save';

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

it('keeps bought cosmetics and what is worn', () => {
  const s = freshSave();
  s.wardrobe.hat = ['fez']; s.look = { hat: 'fez', coat: 'footlights', wheel: 'own' };
  s.feats = { win1: 1 }; // the coat comes with the feat, also for careers that earned it before coats existed
  const back = parseSave(JSON.stringify(s));
  expect(back.wardrobe).toEqual({ hat: ['fez'], coat: [], wheel: [] });
  expect(back.look).toEqual(s.look);
  expect(ownsLook(back, 'coat', 'footlights')).toBe(true);
});

it('never wears what it does not own or know', () => {
  const { wardrobe: _w, look: _l, ...old } = freshSave();
  expect(parseSave(JSON.stringify(old)).look).toEqual(PLAIN);
  const odd = { ...old, wardrobe: { hat: ['jetpack', 'constructor'], coat: 'grape' }, look: { hat: 'crown', coat: 'toString', wheel: 7 } };
  const back = parseSave(JSON.stringify(odd));
  expect(back.look).toEqual(PLAIN);
  expect(back.wardrobe).toEqual({ hat: [], coat: [], wheel: [] });
});

it('sells a cosmetic once, for its price, and never one that must be earned', () => {
  setSave({ ...freshSave(), tickets: 100 });
  expect(buyLook('hat', 'fez')).toBe(true);
  expect(getSave().tickets).toBe(10);
  expect(getSave().look.hat).toBe('fez');
  expect(buyLook('hat', 'fez')).toBe(false);
  expect(buyLook('wheel', 'wagon')).toBe(false);
  setSave((s) => ({ ...s, tickets: 9999 }));
  expect(buyLook('hat', 'crown')).toBe(false);
  expect(getSave().tickets).toBe(9999);
});

it('loads a run saved before cosmetics', () => {
  expect(parseRun(JSON.stringify(saved()))!.cfg.look).toEqual(PLAIN);
});
