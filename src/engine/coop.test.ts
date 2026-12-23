import { describe, expect, it } from 'vitest';
import type { CritterKind, Held } from '../types';
import { Bot } from './bot';
import { circlePoly, dist, makeRng, type Pt } from './math';
import { partyQuota, quotaFor, Sim } from './sim';
import { config, inspect, quietHost } from './stress';
import { broadcast, Mirror, packTrail, readStep, snapshot, unpackTrail, type Cue } from './wire';

const STAGE = [690, 392] as const;
function crew(riders = 2, over = {}) {
  const s = new Sim(config({ riders, seed: 3 }), ...STAGE, quietHost(over));
  s.startAct(4);
  for (let i = 0; i < 90; i++) s.update(1 / 120);
  for (const r of s.riders) r.p.invuln = 0;
  return s;
}
const put = (s: Sim, i: number, kind: CritterKind, x: number, y: number) => Object.assign(s.beasts[i], { kind, x, y, vx: 0, vy: 0, state: 'roam' });

describe('a fallen rider', () => {
  const fall = (s: Sim, seat: number) => {
    const r = s.riders[seat];
    r.p.hats = 1; r.p.invuln = 0;
    s.shots = [{ type: 'tomato', x: r.p.x, y: r.p.y, fx: 0, fy: 0, t: 1, dur: 1, r: 44 }];
    s.riders.forEach((o) => { if (o !== r) o.p.invuln = 1; });
    s.update(1 / 120);
  };
  it('does not end the show, and rides again once a friend rings them', () => {
    const s = crew(), p = s.riders[1].p;
    fall(s, 1);
    expect(p.dead).toBe(true);
    expect(s.state).toBe('act');
    expect(s.me).toBe(s.riders[0]);
    s.closeRing(circlePoly(p.x, p.y, 80), 'ring');
    expect(p.dead).toBe(false);
    expect(s.riders[1].hud.hats).toBe(1);
  });
  it('comes back when the act is won', () => {
    const s = crew();
    fall(s, 1);
    s.hud.actScore = s.hud.quota - 1;
    s.closeRing(circlePoly(0, 0, 900), 'ring');
    expect(s.state).toBe('clearing');
    expect(s.riders[1].p.dead).toBe(false);
  });
  it('ends the show only when nobody is left', () => {
    const s = crew();
    fall(s, 0);
    expect(s.state).toBe('act');
    fall(s, 1);
    expect(s.state).toBe('dead');
  });
});

describe('a duet', () => {
  // the partner lies across the top, and we ride up, over it, and back down through it
  const duet = (withPrize: boolean) => {
    let said = false;
    const s = crew(2, { text: (_x: number, _y: number, t: string) => { said ||= t === 'Duet!'; } });
    const [a, b] = s.riders;
    s.beasts.length = 1; s.shots = [];
    put(s, 0, 'honk', withPrize ? 0 : 400, withPrize ? 60 : 250);
    const line = (from: Pt, to: Pt) => Array.from({ length: 31 }, (_, i) => ({ x: from.x + ((to.x - from.x) * i) / 30, y: from.y + ((to.y - from.y) * i) / 30 }));
    b.ribbon = { pts: line({ x: -160, y: 0 }, { x: 160, y: 0 }), len: 320, cut: 0, hot: 0, cool: 0 };
    a.ribbon = { pts: [...line({ x: -100, y: -40 }, { x: -100, y: 120 }), ...line({ x: -90, y: 120 }, { x: 100, y: 120 }), ...line({ x: 100, y: 112 }, { x: 100, y: 4 })], len: 460, cut: 0, hot: 0, cool: 0 };
    Object.assign(a.p, { x: 100, y: -8, angle: -Math.PI / 2, invuln: 1 }); b.p.x = 170; b.p.y = 0; b.p.angle = 0; b.p.invuln = 1;
    s.update(1 / 120);
    return { s, said, a, b };
  };
  it('closes a ring between two ribbons', () => {
    const { s, said, a } = duet(true);
    expect(said).toBe(true);
    expect(s.sum.caught.honk).toBe(1);
    expect(a.ribbon.pts.length).toBeLessThan(3);
  });
  it('leaves both ribbons alone when there is nothing inside', () => {
    const { said, a, b } = duet(false);
    expect(said).toBe(false);
    expect(a.ribbon.pts.length).toBeGreaterThan(80);
    expect(b.ribbon.pts.length).toBeGreaterThan(25);
  });
});

describe('leaving', () => {
  it('eases the quota for whoever stays', () => {
    const s = crew(3);
    s.leave(2);
    expect(s.hud.quota).toBe(Math.round((quotaFor(4, 0) * partyQuota(2)) / 10) * 10);
  });
  it('does not keep the others waiting at the prop pick', () => {
    const s = crew(2);
    s.state = 'wait'; s.rollDrafts();
    s.take(s.options[0].id);
    expect(s.state).toBe('wait');
    s.leave(1);
    expect(s.state).toBe('act');
    expect(s.hud.act).toBe(5);
  });
});

describe('what each rider brings', () => {
  const bring = (...held: (Held | null)[]) => {
    const cfg = config({ riders: held.length, seed: 3 });
    cfg.held = held[0]; cfg.party!.forEach((m, i) => { m.held = held[i + 1]; });
    const s = new Sim(cfg, ...STAGE, quietHost());
    s.startAct(4);
    for (const r of s.riders) r.p.invuln = 0;
    return s;
  };
  const splat = (s: Sim, seat: number) => {
    const { p } = s.riders[seat];
    p.hats = 1; p.invuln = 0;
    s.shots = [{ type: 'tomato', x: p.x, y: p.y, fx: 0, fy: 0, t: 1, dur: 1, r: 44 }];
    s.riders.forEach((r, i) => { if (i !== seat) r.p.invuln = 1; });
    s.update(1 / 120);
  };
  it('gives a held item only to the rider carrying it', () => {
    const s = bring({ id: 'blackBook', level: 3 }, { id: 'safetyNet', level: 1 });
    expect(s.riders.map((r) => r.rerolls)).toEqual([6, 3]);
    expect(s.riders.map((r) => r.hud.held?.id)).toEqual(['blackBook', 'safetyNet']);
    splat(s, 1);
    expect(s.riders[1].p.dead).toBe(false);
    expect(s.riders.map((r) => r.hud.heldSpent)).toEqual([false, true]);
    splat(s, 1);
    expect(s.riders[1].p.dead).toBe(true);
    splat(s, 0);
    expect(s.riders[0].p.dead).toBe(true);
  });
  it('lets a friend’s ring go first without using up a Starter Pistol', () => {
    let shots = 0;
    const s = new Sim({ ...config({ riders: 2, seed: 3 }), held: { id: 'starterPistol', level: 1 } }, ...STAGE, quietHost({ text: (_x, _y, t) => { shots += +(t === 'Opening shot!'); } }));
    s.startAct(4);
    for (let i = 0; i < 90; i++) s.update(1 / 120);
    s.beasts.length = 2; s.hud.quota = 1e9;
    put(s, 0, 'honk', -300, 0); put(s, 1, 'honk', 300, 0);
    s.as(s.riders[1], () => s.closeRing(circlePoly(-300, 0, 60), 'ring'));
    expect(shots).toBe(0);
    s.closeRing(circlePoly(300, 0, 60), 'ring');
    expect(shots).toBe(1);
  });
  it('gives everyone the longer act from the best Pocket Watch, once', () => {
    const plain = bring(null, null, null), long = bring(null, { id: 'pocketWatch', level: 1 }, { id: 'pocketWatch', level: 3 });
    expect(long.hud.timeLeft - plain.hud.timeLeft).toBeCloseTo(7);
  });
  it('counts near misses and small rings for each rider, and tells their own screen', () => {
    const cfg = config({ riders: 2, seed: 3, props: ['clownCar'] });
    const s = new Sim(cfg, ...STAGE, quietHost()), guest = new Sim(cfg, ...STAGE, quietHost());
    s.startAct(4);
    for (let i = 0; i < 90; i++) s.update(1 / 120);
    s.beasts.length = 1; s.hud.quota = 1e9; put(s, 0, 'honk', 300, 0); s.beasts[0].rattled = true;
    guest.seat = 1; guest.me = guest.riders[1];
    const m = new Mirror(guest);
    m.apply(JSON.parse(JSON.stringify(snapshot(s, 1, [0, 0]))));
    expect(guest.beasts[0].rattled).toBe(true);
    const before = guest.hud.tally;
    expect(before).toEqual({ clownCar: '1/3' });
    s.as(s.riders[1], () => s.closeRing(circlePoly(300, 0, 60), 'ring'));
    expect(s.riders.map((r) => r.hud.tally.clownCar)).toEqual(['1/3', '2/3']);
    m.apply(JSON.parse(JSON.stringify(snapshot(s, 2, [0, 0]))));
    expect(guest.hud.tally).toEqual({ clownCar: '2/3' });
    const same = guest.hud.tally;
    m.apply(JSON.parse(JSON.stringify(snapshot(s, 3, [0, 0]))));
    expect(guest.hud.tally).toBe(same); // the HUD redraws only when it changes
  });
});

describe('the wire', () => {
  it('sends a ribbon that comes out where it went in', () => {
    const pts = Array.from({ length: 200 }, (_, i) => ({ x: Math.cos(i / 15) * 150 + i, y: Math.sin(i / 15) * 150 }));
    const out = unpackTrail(packTrail(pts));
    out.slice(0, -1).forEach((q, i) => expect(dist(q.x, q.y, pts[i * 2].x, pts[i * 2].y)).toBeLessThan(2));
    expect(dist(out.at(-1)!.x, out.at(-1)!.y, pts[199].x, pts[199].y)).toBeLessThan(2);
    expect(unpackTrail('')).toEqual([]);
  });
  it('turns away steps nobody could have ridden', () => {
    for (const at of [null, [1, 2], [1, 2, 3, 4, NaN], [1e9, 0, 0, 0, 0], ['1', 0, 0, 0, 0]]) expect(readStep({ at })).toBeNull();
    expect(readStep({ at: [1, 2, 3, 9, 1] })).toEqual({ x: 1, y: 2, angle: 3, lean: 1, dash: 1 });
  });

  // a slow line that drops messages: 90 ms each way, one in ten lost
  it.each([2, 3])('keeps %i riders in the same show over a bad connection', (riders) => {
    const lost = makeRng(77), cfg = config({ riders, seed: 9 }), LAG = 11, dt = 1 / 120;
    const heard: Cue[] = [];
    const host: Sim = new Sim(cfg, ...STAGE, broadcast(quietHost(), () => host, (c, seat) => { if (seat === 1) heard.push(JSON.parse(JSON.stringify(c))); }));
    const guests = host.riders.slice(1).map((r) => {
      r.steps = [];
      const s = new Sim(cfg, ...STAGE, quietHost());
      s.seat = r.seat; s.me = s.riders[r.seat];
      return { s, seat: r.seat, m: new Mirror(s), bot: new Bot() };
    });
    const mail: { at: number; go: () => void }[] = [], acks = host.riders.map(() => 0), bot = new Bot();
    const post = (now: number, m: unknown, go: (m: never) => void) => { if (lost() > 0.1) { const raw = JSON.stringify(m); mail.push({ at: now + LAG, go: () => go(JSON.parse(raw) as never) }); } };
    host.startAct(4);
    let worst = 0, off = 0, frames = 0, most = 0;
    for (let f = 0; f < 60 * 40; f++) {
      if (host.state === 'clearing') break;
      for (let i = mail.length; i--;) if (mail[i].at <= f) mail.splice(i, 1)[0].go();
      host.each(() => { host.p.hats = host.hud.hats = 3; });
      bot.step(host, dt * 2); host.update(dt); host.update(dt);
      inspect(host);
      if (f % 3 === 0) { const snap = snapshot(host, f + 1, acks); most = Math.max(most, JSON.stringify(snap).length); for (const g of guests) post(f, snap, (m) => g.m.apply(m)); }
      for (const g of guests) {
        if (f > 30) g.bot.step(Object.assign(Object.create(g.s) as Sim, { dash: () => g.m.dash() }), dt * 2);
        g.s.want = g.s.me.want;
        post(f, g.m.tick(dt * 2), (m: { n: number; at: number[] }) => { if (m.n > acks[g.seat]) { acks[g.seat] = m.n; host.report(g.seat, readStep(m)!); } });
        if (f < 60) continue;
        const h = host.riders[g.seat].p, d = dist(h.x, h.y, g.s.p.x, g.s.p.y);
        worst = Math.max(worst, d); off += d; frames++;
        expect(g.s.me).toBe(g.s.riders[g.seat]);
      }
    }
    // about 90 ms of riding apart on average, more in a dash, and never drifting away
    expect(off / frames).toBeLessThan(110);
    expect(worst).toBeLessThan(420);
    expect(host.riders[1].dashes).toBeGreaterThan(0);
    expect(heard.some(([name, , seat]) => name === 'ring' && seat === 1)).toBe(true); // a guest's own ribbon closes rings
    expect(guests[0].s.hud.score).toBeGreaterThan(0);
    expect(most).toBeLessThan(9000);
  }, 30_000);
  it('keeps private moments private', () => {
    const got: [string, number][] = [];
    const s: Sim = new Sim(config({ riders: 3 }), ...STAGE, broadcast(quietHost(), () => s, ([name], seat) => got.push([name, seat])));
    s.rollDrafts();
    expect(got.filter(([n]) => n === 'emit')).toEqual([['emit', 1], ['emit', 2]]);
  });
});
