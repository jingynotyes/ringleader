import { describe, expect, it } from 'vitest';
import { partners, PLACE_IDS, PLACES, PROP_IDS } from '../content';
import type { CritterKind, HandResult, PropId, PropShare } from '../types';
import { circlePoly } from './math';
import { LIGHT_R, Sim } from './sim';
import { config, quietHost } from './stress';
import { broadcast, CUES, type Cue } from './wire';

const SLIVER = [{ x: 150, y: 0 }, { x: 200, y: -20 }, { x: 250, y: 0 }, { x: 200, y: 20 }];
function stage(props: PropId[], riders = 1) {
  const hands: HandResult[] = [], streaks: number[] = [], landed: string[] = [];
  const s = new Sim(config({ props, riders }), 690, 392, quietHost({
    emit: (e) => { if (e.type === 'hand') hands.push(e.result); }, streak: (_x, _y, n) => { streaks.push(n); }, splat: (_x, _y, type) => { landed.push(type); },
  }));
  s.startAct(4);
  s.beasts = []; s.p.x = -500; s.p.y = 0; s.hud.quota = 1e9;
  let id = 1e6;
  const add = (kind: CritterKind, x: number, y: number) => {
    s.beasts.push({ id: id++, kind, x, y, vx: 0, vy: 0, r: 26, t: 0, seed: 0.5, state: 'roam', stateT: 0, flash: 0, squash: 0, scale: 1, face: 0, march: null, near: 0, hold: 9, marked: false, rattled: false });
  };
  const ring = (kinds: CritterKind[], poly = SLIVER) => {
    s.beasts = []; for (const k of kinds) add(k, 200, 0);
    add('snip', -200, 200); // someone outside, so it is never a clean sweep
    s.closeRing(poly, 'ring');
    return hands[hands.length - 1];
  };
  return { s, add, ring, hands, streaks, landed };
}
const run = (s: Sim, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 120) { s.p.invuln = 1; s.update(1 / 120); } };

describe('What each prop added', () => {
  it('lists every prop that changed the score, with its amount', () => {
    const { ring } = stage(['bigTips', 'bigTips', 'carrot', 'twinBilling', 'doubleFeature', 'longRibbon', 'honeyPot']);
    expect(ring(['rabbit', 'rabbit']).added).toEqual<PropShare[]>([
      { id: 'bigTips', to: 'chips', text: '+20' }, { id: 'carrot', to: 'chips', text: '+40' },
      { id: 'twinBilling', to: 'mult', text: '+3' }, { id: 'doubleFeature', to: 'mult', text: '×2' },
    ]);
  });
  it('adds up to the chips and mult that were paid', () => {
    const { s, ring } = stage(['bigTips', 'pieTin', 'invisibleBox', 'starTreatment', 'mixedNuts', 'closeShave']);
    s.me.fame.honk = 15; s.me.shaves = 2;
    const r = ring(['honk', 'honk', 'mime']), sum = (to: string) => r.added.filter((a) => a.to === to).reduce((n, a) => n + Number(a.text), 0);
    expect(r.chips).toBe(30 + sum('chips'));
    expect(r.mult).toBe(2 + sum('mult'));
  });
  it('says nothing when no prop had a part in it', () => {
    expect(stage(['longRibbon', 'twinBilling', 'noNet', 'mixedNuts']).ring(['honk']).added).toEqual([]);
  });
});

describe('Draft hints', () => {
  it('work both ways and never name the card itself or something you lack', () => {
    for (const a of PROP_IDS) for (const b of partners(a, PROP_IDS)) { expect(a).not.toBe(b); expect(partners(b, PROP_IDS)).toContain(a); }
    expect(partners('starTreatment', ['carrot', 'carrot', 'whistle'])).toEqual(['carrot']);
    expect(partners('whistle', [])).toEqual([]);
  });
});

describe('Combo streaks', () => {
  it('make a fuss at 5, 10, 15 and 20, once each', () => {
    const { s, ring, streaks } = stage([]);
    for (let i = 0; i < 24; i++) ring(['honk']);
    expect(streaks).toEqual([5, 10, 15, 20]);
    s.hud.comboT = 0; for (let i = 0; i < 5; i++) ring(['honk']);
    expect(streaks).toEqual([5, 10, 15, 20, 5]);
  });
  it('are not missed when a prop skips over the number', () => {
    const { ring, streaks } = stage(['shortSpan', 'shortSpan']);
    for (let i = 0; i < 4; i++) ring(['honk']);
    expect(streaks).toEqual([5, 10]);
  });
  it('reach everyone in a world', () => {
    expect(CUES.has('streak')).toBe(true);
    const { s } = stage([], 3), sent: [Cue, number][] = [];
    broadcast(quietHost(), () => s, (cue, seat) => { sent.push([cue, seat]); }).streak(1, 2, 5);
    expect(sent).toEqual([[['streak', [1, 2, 5], 0], 1], [['streak', [1, 2, 5], 0], 2]]);
  });
});

describe('New surprises', () => {
  it('Follow Spot doubles rings in the light and no others', () => {
    const { s, ring } = stage([]);
    const base = ring(['honk']).mult;
    s.startEvent('spotlight');
    const around = (x: number, y: number) => { s.hud.comboT = 0; return ring(['honk'], SLIVER.map((q) => ({ x: q.x - 200 + x, y: q.y + y }))); };
    // move the light rather than the critters
    let mult = 0;
    for (let t = 0; t < 400 && !mult; t += 0.05) { s.time = t; const l = s.limelight!; if (Math.hypot(l.x - 200, l.y) < LIGHT_R * 0.8) mult = around(200, 0).mult; }
    expect(mult).toBe(base * 2);
    for (let t = 0; t < 40; t += 0.05) { s.time = t; const l = s.limelight!; if (Math.hypot(l.x - 200, l.y) > LIGHT_R * 1.2) break; }
    expect(around(200, 0).mult).toBe(base);
  });
  it('Dance Circle keeps its shape, and lets go when the music stops', () => {
    const { s } = stage([]);
    s.startEvent('dance');
    const troupe = s.beasts.filter((b) => b.dance !== undefined);
    expect(troupe.length).toBeGreaterThanOrEqual(6);
    expect(new Set(troupe.map((b) => b.kind)).size).toBe(2);
    run(s, 4);
    const left = troupe.filter((b) => s.beasts.includes(b)), c = { x: left.reduce((n, b) => n + b.x, 0) / left.length, y: left.reduce((n, b) => n + b.y, 0) / left.length };
    for (const b of left) { const d = Math.hypot(b.x - c.x, b.y - c.y); expect(d).toBeGreaterThan(55); expect(d).toBeLessThan(135); }
    const poly = circlePoly(c.x, c.y, 150), before = s.sum.loops;
    s.closeRing(poly, 'ring');
    expect(s.sum.loops).toBe(before + 1);
    expect(s.sum.biggest).toBeGreaterThanOrEqual(left.length);
    run(s, 9);
    expect(s.beasts.some((b) => b.dance !== undefined)).toBe(false);
  });
  it('Fireworks stun critters and never cost a hat', () => {
    const { s, add, landed } = stage([]);
    s.startEvent('fireworks'); s.p.invuln = 0; s.p.dashT = 0;
    const hats = s.p.hats; s.beasts = []; add('honk', 300, 0);
    s.shots = [{ type: 'rocket', x: s.p.x, y: s.p.y, fx: 0, fy: 0, t: 1, dur: 1, r: 105 }, { type: 'rocket', x: 300, y: 0, fx: 0, fy: 0, t: 1, dur: 1, r: 105 }];
    const b = s.beasts[0];
    s.update(1 / 120);
    expect(landed).toEqual(['rocket', 'rocket']);
    expect(s.p.hats).toBe(hats);
    expect(b.state).toBe('stun');
  });
});

describe('In the other worlds', () => {
  it('only brings the surprises that make sense there', () => {
    expect(PLACES.harbour.events).toEqual(expect.arrayContaining(['dance', 'fireworks']));
    for (const p of PLACE_IDS) expect(PLACES[p].events).not.toContain('spotlight'); // jobs are not done with points
    for (const e of ['dance', 'fireworks'] as const) expect(PLACES.garden.events).not.toContain(e); // too dark to see them
  });
  it('starts no dance on a first night that should not have one', () => {
    for (let seed = 0; seed < 40; seed++) {
      const s = new Sim(config({ place: 'lake', seed }), 690, 392, quietHost());
      s.startAct(1); s.god = true;
      for (let t = 0; t < 20 && !s.hud.event && s.state === 'act'; t += 1 / 60) s.update(1 / 60);
      expect(s.hud.event).not.toBe('dance');
    }
  });
});
