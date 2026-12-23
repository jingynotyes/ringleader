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

it('keeps a world out of the Big Top records, and gives its hat', () => {
  const s = new Sim(config({ place: 'lake' }), 690, 392, quietHost());
  s.startAct(5); s.hud.score = 9000; s.won = s.sum.won = true;
  const before = freshSave(), { save, newFeats, newUnlocks } = applyRun(before, s.summary());
  expect(save.places.lake).toEqual({ score: 9000, night: 5, won: true, tries: 1 });
  expect(save.best.score).toEqual(before.best.score);
  expect([save.best.act, save.life.wins, save.maxBilling]).toEqual([before.best.act, 0, before.maxBilling]);
  expect(newFeats.map((f) => f.id)).toContain('lake1');
  expect(newFeats.map((f) => f.id)).not.toContain('win1');
  expect(newUnlocks.looks).toContainEqual({ slot: 'hat', id: 'bobble' });
  expect(ownsLook(save, 'hat', 'bobble')).toBe(true);
  expect(parseSave(JSON.stringify(save)).places).toEqual(save.places);
});

it('drops worlds it does not know from a save, and refuses a run in one', () => {
  const s = { ...freshSave(), places: { moon: { score: 1, night: 1, won: true, tries: 1 } }, crewPlace: 'moon' };
  const back = parseSave(JSON.stringify(s));
  expect(back.places).toEqual({});
  expect(back.crewPlace).toBeNull();
  const run = saved();
  expect(parseRun(JSON.stringify({ ...run, cfg: { ...run.cfg, place: 'moon' } }))).toBeNull();
});

it('continues a run in the same world', () => {
  const s = new Sim(config({ place: 'garden' }), 690, 392, quietHost());
  s.startAct(2);
  const run = parseRun(JSON.stringify(s.checkpoint('draft')))!;
  const back = new Sim(run.cfg, 690, 392, quietHost());
  back.restore(run); back.rollDraft();
  expect(back.take(back.options[0].id)).toBe(true);
  expect([back.hud.place, back.hud.act]).toEqual(['garden', 3]);
  expect(back.errand!.lamps).toHaveLength(back.hud.quota);
});
