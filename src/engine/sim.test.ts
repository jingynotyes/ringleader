import { describe, expect, it } from 'vitest';
import { PROPS, PROP_IDS } from '../content';
import type { PropId } from '../types';
import { circlePoly } from './math';
import { LION_STAY, Sim, SNIP_REST, type Shot } from './sim';
import { config, coverage, inspect, quietHost, stress } from './stress';

/** A show a couple of seconds in, with everyone on stage and the player able to be hit. */
function show(props: PropId[], act = 4) {
  const s = new Sim(config({ props }), 690, 392, quietHost());
  s.startAct(act);
  for (let i = 0; i < 120; i++) s.update(1 / 120);
  s.p.invuln = 0;
  return s;
}
const landing = (s: Sim): Shot => ({ type: 'tomato', x: s.p.x, y: s.p.y, fx: 0, fy: 0, t: 1, dur: 1, r: 44 });

describe('Sore Loser', () => {
  it('survives a landing shot that ends the act while others are in the air', () => {
    const s = show(['soreLoser']);
    // whoever is on stage is in reach, and one catch is enough
    for (const b of s.beasts) { b.kind = 'honk'; b.state = 'roam'; b.x = s.p.x + 120; b.y = s.p.y; b.vx = b.vy = 0; }
    s.hud.actScore = s.hud.quota - 1;
    s.shots = [landing(s), landing(s), landing(s)];
    s.update(1 / 120);
    expect(s.sum.hatsLost).toBe(1);
    expect(s.state).toBe('clearing');
    expect(s.shots).toEqual([]);
    for (let i = 0; i < 120; i++) { s.update(1 / 120); inspect(s); }
  });
});

describe('a turning stage', () => {
  it('keeps the ribbon the length it says it is', () => {
    const s = show(['mobius', 'encoreEcho', 'understudy']);
    s.startEvent('turntable');
    for (let i = 0; i < 120 * 8; i++) { s.p.hats = 4; s.want = s.p.angle + 1; s.update(1 / 120); inspect(s); }
    expect(s.sum.loops).toBeGreaterThan(0);
  });
});

describe('Snips', () => {
  /** a straight ribbon of 91 points, 10 apart, with a crab standing on each of the given ones */
  const crabs = (...at: number[]) => {
    const s = show([]);
    s.god = true; s.p.x = 450; s.p.y = 0; s.p.angle = 0;
    s.ribbon.pts = Array.from({ length: 91 }, (_, i) => ({ x: i * 10 - 450, y: 0 })); s.ribbon.len = 900;
    const b = s.beasts[0];
    s.beasts = at.map((i, id) => ({ ...b, id: 900 + id, kind: 'snip', state: 'roam', march: null, r: 24, x: i * 10 - 450, y: 0, vx: 0, vy: 0, stateT: 0 }));
    return s;
  };
  it('cuts the middle of a ribbon', () => {
    const s = crabs(45);
    s.update(1 / 120); inspect(s);
    expect(s.ribbon.len).toBeLessThan(600);
  });
  it('leaves both ends alone', () => {
    const s = crabs(5, 20, 70, 86);
    s.update(1 / 120);
    expect(s.ribbon.len).toBeGreaterThan(890);
  });
  it('shares one rest between every crab', () => {
    const s = crabs(40, 45, 50), was = s.ribbon.len;
    let cuts = 0, seen = was;
    const step = () => { s.update(1 / 120); if (s.ribbon.len < seen - 100) cuts++; seen = s.ribbon.len; };
    step();
    expect(cuts).toBe(1);
    // hold fresh crabs on the middle of the ribbon until the rest is over
    const hold = (seconds: number) => {
      for (let i = 0; i < seconds * 120; i++) {
        s.ribbon.pts = Array.from({ length: 91 }, (_, j) => ({ x: j * 10 - 450, y: 0 })); s.ribbon.len = seen = 900;
        s.p.x = 450; s.p.y = 0; s.p.angle = 0;
        for (const b of s.beasts) { b.state = 'roam'; b.stateT = 0; b.x = 0; b.y = 0; b.vx = b.vy = 0; }
        step();
      }
    };
    hold(SNIP_REST - 0.1);
    expect(cuts).toBe(1);
    hold(0.2);
    expect(cuts).toBe(2);
  });
});

describe('the Pink Party Lion', () => {
  const runs = Array.from({ length: 400 }, (_, seed) => seed);
  /** plays the first seconds of an act and says whether the lion came */
  const visits = (seed: number, act: number) => {
    const s = new Sim(config({ seed }), 690, 392, quietHost());
    s.god = true; s.startAct(act);
    for (let i = 0; i < 14 * 30; i++) { s.update(1 / 30); if (s.beasts.some((b) => b.kind === 'partyLion')) return true; }
    return false;
  };
  const party = () => {
    const s = show([]);
    s.crash();
    const lion = s.beasts.find((b) => b.kind === 'partyLion')!;
    s.beasts = [lion]; lion.state = 'roam'; lion.x = 0; lion.y = 0; s.p.x = 300; s.p.y = 0;
    return { s, lion };
  };

  it('turns up now and then, never in Act 1 or a boss act', () => {
    const n = runs.filter((seed) => visits(seed, 4)).length;
    expect(n).toBeGreaterThan(10);
    expect(n).toBeLessThan(50);
    for (const act of [1, 3]) expect(runs.slice(0, 120).some((seed) => visits(seed, act))).toBe(false);
  }, 30_000);
  it('warns, then pounces, and costs a hat', () => {
    const { s, lion } = party();
    lion.hold = 0;
    s.p.vx = s.p.vy = 0;
    s.update(1 / 120);
    expect(lion.state).toBe('tell');
    let charged = false;
    for (let i = 0; i < 100; i++) { s.p.x = 300; s.p.y = 200; s.update(1 / 120); charged ||= lion.state === 'charge'; }
    expect(charged).toBe(true);
    lion.state = 'roam'; s.p.invuln = 0; s.p.dashT = 0; lion.x = s.p.x; lion.y = s.p.y;
    s.update(1 / 120);
    expect(s.sum.hatsLost).toBe(1);
  });
  it('pays when ringed', () => {
    const { s } = party(), { tickets, score } = s.hud;
    s.closeRing(circlePoly(0, 0, 90), 'ring');
    expect(s.sum.caught.partyLion).toBe(1);
    expect(s.hud.tickets).toBeGreaterThan(tickets + 19);
    expect(s.hud.score).toBeGreaterThan(score + 149);
  });
  it('leaves if nobody rings it', () => {
    const { s, lion } = party();
    s.god = true;
    lion.t = LION_STAY; lion.hold = 9;
    s.update(1 / 120);
    expect(s.beasts).not.toContain(lion);
  });
});

describe('the prop pick', () => {
  it('always offers something, even to someone who owns everything', () => {
    const s = show(PROP_IDS.flatMap((id) => Array<PropId>(PROPS[id].max).fill(id)));
    s.rollDraft();
    expect(s.options.map((o) => o.id)).toEqual(['freshHat']);
    expect(s.take('freshHat')).toBe(true);
    expect(s.hud.act).toBe(5);
  });
});

describe('whole shows', () => {
  it.each(coverage())('%s', (_name, run) => {
    expect(stress(run).cleared).toBe(run.acts ?? 1);
  }, 30_000);
});
