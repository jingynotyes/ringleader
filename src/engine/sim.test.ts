import { describe, expect, it } from 'vitest';
import { PROPS, PROP_IDS } from '../content';
import type { PropId } from '../types';
import { Sim, type Shot } from './sim';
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
