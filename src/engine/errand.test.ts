import { describe, expect, it } from 'vitest';
import type { CritterKind, PlaceId } from '../types';
import { NEST, type Duck, type Lamp } from './errand';
import { circlePoly } from './math';
import { Sim } from './sim';
import { config, inspect, quietHost } from './stress';
import { Mirror, snapshot } from './wire';

/** A night a moment in, with an empty stage and nobody about to be hit. */
function night(place: PlaceId, act = 2, riders = 1, seed = 3) {
  const s = new Sim(config({ place, riders, seed }), 690, 392, quietHost());
  s.startAct(act);
  for (let i = 0; i < 90; i++) s.update(1 / 120);
  const spare = s.beasts[0];
  s.beasts = []; s.shots = [];
  const put = (kind: CritterKind, x: number, y: number) => { s.beasts.push(Object.assign(structuredClone(spare), { kind, x, y, vx: 0, vy: 0, state: 'roam' })); };
  return { s, job: s.errand!, put };
}

describe('the Night Ferry', () => {
  const ring = (extra: CritterKind[] = []) => {
    const { s, put } = night('harbour');
    s.hud.orders = [['seal', 'rabbit'], ['honk', 'honk', 'honk']];
    (['seal', 'rabbit', ...extra] as CritterKind[]).forEach((k, i) => put(k, i * 20, 0));
    const left = s.hud.timeLeft;
    s.closeRing(circlePoly(20, 0, 120), 'ring');
    return { s, gained: s.hud.timeLeft - left };
  };
  it('fills an order and asks for something else', () => {
    const { s, gained } = ring();
    expect(s.hud.actScore).toBe(1);
    expect(gained).toBeCloseTo(4);
    expect(s.hud.orders[1]).toEqual(['honk', 'honk', 'honk']);
    expect(s.hud.orders).toHaveLength(2);
  });
  it('takes extra guests, but only pays the bonus for exactly who was asked for', () => {
    const { s, gained } = ring(['mime']);
    expect(s.hud.actScore).toBe(1);
    expect(gained).toBe(0);
  });
  it('does not count a ring that fills nothing', () => {
    const { s, put } = night('harbour');
    s.hud.orders = [['seal', 'seal'], ['honk', 'honk']];
    put('seal', 0, 0); put('honk', 20, 0);
    s.closeRing(circlePoly(0, 0, 120), 'ring');
    expect(s.hud.actScore).toBe(0);
  });
  it('never opens with the same order twice', () => {
    for (let seed = 0; seed < 60; seed++) {
      const [a, b] = night('harbour', 1, 1, seed).s.hud.orders;
      expect(a.join()).not.toBe(b.join());
    }
  });
});

describe('Thin Ice', () => {
  const duck = (x: number, y: number, by: number): Duck => ({ x, y, vx: 0, vy: 0, t: 0, seed: 0.5, by, calm: 0 });
  it('brings home everyone in line when the nest is ringed', () => {
    const { s, job } = night('lake');
    job.ducks = [duck(300, 0, 0), duck(330, 0, 0), duck(360, 0, 0), duck(-400, 0, -1)];
    s.closeRing(circlePoly(NEST.x, NEST.y, 90), 'ring');
    expect(s.hud.actScore).toBe(3);
    expect(job.ducks).toHaveLength(1);
  });
  it('scatters the line from the duckling that was bumped', () => {
    const { s, job, put } = night('lake');
    s.p.x = 0; s.p.y = 200;
    job.ducks = [duck(0, 170, 0), duck(0, 140, 0), duck(0, 110, 0)];
    const [first, bumped, last] = job.ducks;
    put('seal', bumped.x, bumped.y);
    job.update(1 / 120);
    expect([first.by, bumped.by, last.by]).toEqual([0, -1, -1]);
  });
  it('only brings home the ducklings of whoever closed the ring', () => {
    const { s, job } = night('lake', 2, 2);
    job.ducks = [duck(300, 0, 0), duck(-300, 0, 1)];
    s.as(s.riders[1], () => s.closeRing(circlePoly(NEST.x, NEST.y, 90), 'ring'));
    expect(job.ducks.map((d) => d.by)).toEqual([0]);
  });
});

describe('the Dark Garden', () => {
  const light = (s: Sim, l: Lamp) => s.closeRing(circlePoly(l.x, l.y, 60), 'ring');
  it('is won when every lamp is lit at once', () => {
    const { s, job } = night('garden');
    for (const l of job.lamps.slice(1)) light(s, l);
    s.update(1 / 120);
    expect(s.state).toBe('act');
    light(s, job.lamps[0]);
    s.update(1 / 120);
    expect(s.state).toBe('clearing');
    inspect(s);
  });
  it('loses a lamp to a wisp left beside it', () => {
    const { s, job, put } = night('garden');
    const l = job.lamps[0];
    light(s, l);
    expect(s.hud.actScore).toBe(1);
    put('wisp', l.x, l.y);
    for (let i = 0; i < 120 * 2; i++) job.update(1 / 120);
    expect(l.lit).toBe(false);
    expect(s.hud.actScore).toBe(0);
  });
});

it.each(['harbour', 'lake', 'garden'] as const)('shows a friend the same job in %s', (place) => {
  const { s, job } = night(place, 3, 2);
  const guest = new Sim(s.cfg, 690, 392, quietHost());
  guest.seat = 1;
  new Mirror(guest).apply(JSON.parse(JSON.stringify(snapshot(s, 1, [0, 0]))));
  expect(guest.hud.orders).toEqual(s.hud.orders);
  expect(guest.errand!.ducks).toHaveLength(job.ducks.length);
  expect(guest.errand!.lamps.map((l) => l.lit)).toEqual(job.lamps.map((l) => l.lit));
});
