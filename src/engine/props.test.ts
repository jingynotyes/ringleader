import { describe, expect, it } from 'vitest';
import { FAME_CAP, PARADE_CAP } from '../content';
import type { CritterKind, HandResult, PropId } from '../types';
import { parseRun } from '../meta/save';
import { circlePoly } from './math';
import { Sim } from './sim';
import { config, quietHost } from './stress';

/** An empty stage mid-act, with a way to put critters in a ring and score it. */
function stage(props: PropId[], act = 4) {
  const hands: HandResult[] = [];
  const s = new Sim(config({ props }), 690, 392, quietHost({ emit: (e) => { if (e.type === 'hand') hands.push(e.result); } }));
  s.startAct(act);
  s.beasts = []; s.p.x = -500; s.p.y = 0; s.p.invuln = 0; s.hud.quota = 1e9;
  const place = (kinds: CritterKind[], x = 200, y = 0) => {
    return kinds.map((kind) => {
      const b = { ...template(), kind, x, y };
      s.beasts.push(b);
      return b;
    });
  };
  /** Rings exactly these critters. A sliver is never a perfect ring. */
  const ring = (kinds: CritterKind[], tag: Parameters<Sim['closeRing']>[1] = 'ring') => {
    s.beasts = []; place(kinds); place(['snip'], -200, 200); // someone outside, so it is never a clean sweep
    s.closeRing([{ x: 150, y: 0 }, { x: 200, y: -20 }, { x: 250, y: 0 }, { x: 200, y: 20 }], tag);
    return hands[hands.length - 1];
  };
  /** The same, with the combo forgotten first. */
  const fresh = (kinds: CritterKind[], tag?: Parameters<Sim['closeRing']>[1]) => { s.hud.combo = 0; s.hud.comboT = 0; return ring(kinds, tag); };
  return { s, place, ring, fresh, hands };
}
let made = 1e6;
const template = () => ({
  id: made++, x: 0, y: 0, vx: 0, vy: 0, r: 26, t: 0, seed: 0.5, state: 'roam' as const, stateT: 0, flash: 0, squash: 0, scale: 1, face: 0,
  march: null, near: 0, hold: 9, marked: false, rattled: false,
});
const hit = (s: Sim) => { s.p.invuln = 0; s.shots = [{ type: 'tomato', x: s.p.x, y: s.p.y, fx: 0, fy: 0, t: 1, dur: 1, r: 44 }]; s.update(1 / 120); };
/** Rides straight past a critter, close enough to count. */
const brush = (s: Sim, place: (k: CritterKind[], x: number, y: number) => unknown) => {
  s.beasts = []; s.p.invuln = 0; s.want = s.p.angle = 0; s.p.x = 0; s.p.y = 100;
  place(['goose'], -300, 0); place(['honk'], 4, 100 + 26 * 0.62 + 11 + 8);
  s.update(1 / 120);
};

describe('Specialist', () => {
  it('Cattle Call sends in more of a species that had the ring to itself', () => {
    const { s, fresh } = stage(['cattleCall', 'cattleCall']);
    fresh(['seal', 'seal']);
    expect(s.beasts.filter((b) => b.kind === 'seal')).toHaveLength(4);
    fresh(['seal', 'honk']);
    expect(s.beasts.filter((b) => b.kind === 'seal')).toHaveLength(0);
    fresh(['seal']);
    expect(s.beasts.filter((b) => b.kind === 'seal')).toHaveLength(0);
    fresh(['seal', 'seal'], 'echo');
    expect(s.beasts.filter((b) => b.kind === 'seal')).toHaveLength(0);
  });
  it('Star Treatment pays from the next ring on, for that species only, up to a limit', () => {
    const { s, fresh } = stage(['starTreatment']);
    expect(fresh(['bear', 'bear']).chips).toBe(20);
    expect(fresh(['bear', 'bear']).chips).toBe(30);
    expect(fresh(['honk', 'honk']).chips).toBe(20);
    for (let i = 0; i < 30; i++) fresh(['bear', 'wild']);
    expect(fresh(['bear']).chips).toBe(10 + FAME_CAP);
    expect(s.hud.tally.starTreatment).toBe(`+${FAME_CAP}`);
  });
  it('Typecast needs a majority, and leaves Snips and friends out of it', () => {
    const { fresh } = stage(['typecast', 'carrot']);
    expect(fresh(['rabbit', 'rabbit', 'rabbit', 'honk', 'seal'])).toMatchObject({ hand: 'quints', chips: 150 });
    expect(fresh(['rabbit', 'rabbit', 'honk', 'honk']).hand).toBe('doubleDate');
    expect(fresh(['rabbit', 'honk']).hand).toBe('oddCouple');
    expect(fresh(['rabbit', 'rabbit', 'snip'])).toMatchObject({ hand: 'doubleAct', chips: 80 });
  });
});

describe('Variety', () => {
  it('Mixed Nuts adds mult for each species after the first', () => {
    const { fresh } = stage(['mixedNuts', 'mixedNuts']);
    expect(fresh(['honk', 'honk']).mult).toBe(2);
    expect(fresh(['honk', 'seal']).mult).toBe(1.5 + 4);
    expect(fresh(['honk', 'seal', 'bear', 'mime', 'wild']).mult).toBe(10 + 16);
  });
  it('Open Auditions sends four different species at a time, from the first act', () => {
    for (let seed = 1; seed < 20; seed++) {
      const s = new Sim({ ...config({ props: ['openAuditions'] }), seed }, 690, 392, quietHost());
      s.startAct(1);
      expect(s.beasts).toHaveLength(12);
      for (let i = 0; i < 12; i += 4) expect(new Set(s.beasts.slice(i, i + 4).map((b) => b.kind)).size).toBe(4);
    }
  });
  it('The Long Parade grows with each big mixed hand and carries between acts', () => {
    const { s, fresh } = stage(['longParade']);
    const parade: CritterKind[] = ['honk', 'seal', 'bear', 'mime'];
    expect([fresh(parade).mult, fresh(parade).mult, fresh(['honk', 'honk']).mult]).toEqual([5, 7, 2]);
    s.startAct(5);
    expect(fresh(parade).mult).toBe(9);
    for (let i = 0; i < 20; i++) fresh(parade);
    expect(fresh(parade).mult).toBe(5 + PARADE_CAP);
  });
});

describe('Daredevil', () => {
  it('Close Shave saves up to three near misses for the next ring you draw', () => {
    const { s, place, fresh } = stage(['closeShave']);
    for (let i = 0; i < 4; i++) brush(s, place);
    expect(s.sum.closeCalls).toBe(4);
    expect(s.hud.tally.closeShave).toBe('+6');
    expect(fresh(['honk', 'honk'], 'echo').mult).toBe(2);
    expect(fresh(['honk', 'honk']).mult).toBe(2 + 6);
    expect(fresh(['honk', 'honk']).mult).toBe(2);
  });
  it('No Net climbs to triple and is lost to a hit or a new act', () => {
    const { s, place, fresh } = stage(['noNet']);
    brush(s, place);
    expect(fresh(['honk', 'honk']).mult).toBe(2.8);
    for (let i = 0; i < 9; i++) brush(s, place);
    expect(fresh(['honk', 'honk']).mult).toBe(6);
    hit(s);
    expect(s.sum.hatsLost).toBe(1);
    expect(fresh(['honk', 'honk']).mult).toBe(2);
    brush(s, place); s.startAct(5); s.hud.quota = 1e9;
    expect(fresh(['honk', 'honk']).mult).toBe(2);
  });
  it('Excuse Me counts each critter once a dash, pays triple, and does not refill the dash', () => {
    const { s, place } = stage(['excuseMe']);
    s.beasts = []; s.want = s.p.angle = 0; s.p.x = 0; s.p.y = 0;
    const [b] = place(['honk'], 40, 0) as { rattled: boolean }[];
    s.dash();
    for (let i = 0; i < 12; i++) s.update(1 / 120);
    expect(b.rattled).toBe(true);
    expect(s.sum.closeCalls).toBe(1);
    expect(s.hud.dash).toBeLessThan(0.1);
    expect(s.sum.hatsLost).toBe(0);
    let chips = 0;
    const paid = stage(['excuseMe']);
    paid.place(['honk', 'honk'])[0].rattled = true;
    paid.s.closeRing(circlePoly(200, 0, 60), 'echo');
    chips = paid.hands[0].chips;
    expect(chips).toBe(40);
  });
});

describe('Small rings', () => {
  it('Short Attention Span adds a combo step to rings of three or fewer that you draw', () => {
    const { ring } = stage(['shortSpan']);
    expect([ring(['honk']), ring(['honk']), ring(['honk', 'honk', 'honk', 'seal']), ring(['honk'], 'dash'), ring(['honk'])].map((r) => r.combo)).toEqual([2, 4, 5, 6, 8]);
  });
  it('Peanut Gallery adds mult for each combo after the first, up to five', () => {
    const { s, ring } = stage(['peanutGallery']);
    const at = (combo: number, kinds: CritterKind[]) => { s.hud.combo = combo - 1; s.hud.comboT = 1; return ring(kinds).mult; };
    expect(at(3, ['honk'])).toBe(Math.round((1 + 2) * 1.2 * 10) / 10);
    expect(at(41, ['honk'])).toBe((1 + 5) * 3);
    expect(at(41, ['honk', 'honk', 'honk', 'honk'])).toBe(8 * 3);
  });
  it('Clown Car triples every third small ring', () => {
    const { s, fresh } = stage(['clownCar']);
    expect(s.hud.tally.clownCar).toBe('1/3');
    fresh(['honk']); fresh(['honk', 'honk', 'honk', 'honk']); fresh(['honk']);
    expect(s.hud.tally.clownCar).toBe('3/3');
    expect(fresh(['honk'])).toMatchObject({ hand: 'triple', chips: 30, count: 1 });
    expect(fresh(['honk']).hand).toBe('solo');
  });
});

it('keeps what was built up when a run is continued', () => {
  const { s, fresh } = stage(['starTreatment', 'longParade']);
  fresh(['bear', 'bear']); fresh(['honk', 'seal', 'bear', 'mime']);
  const saved = JSON.stringify(s.checkpoint('act')), run = parseRun(saved)!;
  const b = new Sim(run.cfg, 690, 392, quietHost());
  b.restore(run); b.startAct(run.act);
  expect(b.hud.tally).toEqual({ starTreatment: '+5', longParade: '+2' });
  // runs saved before these props existed, or tampered with
  const old = JSON.parse(saved); delete old.fame; delete old.parades;
  expect(parseRun(JSON.stringify(old))).toMatchObject({ parades: 0, fame: { bear: 0 } });
  expect(parseRun(JSON.stringify({ ...old, fame: { bear: 1e9, honk: 'x' }, parades: -4 }))).toMatchObject({ parades: 0, fame: { bear: FAME_CAP, honk: 0 } });
});
