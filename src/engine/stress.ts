// Headless soak test: the bot plays whole shows while every frame is checked for anything that could crash or jam the game.
import { CHARACTER_IDS, MUTATOR_IDS, HELD, HELD_IDS, PLACE_IDS, PROPS, PROP_IDS } from '../content';
import type { CharacterId, EventId, Held, MutatorId, PlaceId, PropId, RunConfig } from '../types';
import { Bot } from './bot';
import { circlePoly, dist, makeRng } from './math';
import { Sim, type Host, type Ribbon } from './sim';

export const STAGES: [number, number][] = [[690, 392], [620, 320], [430, 640], [345, 560]];
export const EVENT_IDS: EventId[] = ['stampede', 'dance', 'spotlight', 'fireworks', 'lightsOut', 'goose', 'cannons', 'balloons', 'banana', 'turntable', 'tomatoes'];
/** far above anything a healthy show reaches */
const LIMITS = { beasts: 180, shots: 90, waves: 12, holes: 40, balloons: 60, bananas: 40, darts: 160, ducks: 40, ribbon: 420, ghost: 420 };

export interface StressCase {
  place?: PlaceId;
  char?: CharacterId; mutators?: MutatorId[]; props?: PropId[]; held?: Held; billing?: number; seed?: number; stage?: [number, number];
  /** first act, and how many to clear before stopping */
  act?: number; acts?: number;
  /** simulated seconds the bot gets for each act before the winning ring is drawn for it */
  seconds?: number;
  /** frame time; the engine never passes more than 1/120 */
  dt?: number;
  tutorial?: boolean;
  /** run this event back to back instead of leaving it to chance */
  event?: EventId;
  /** riders in the show. Only the first is kept in hats; the rest go down and need ringing back in. */
  riders?: number;
}
export interface StressReport { cleared: number; hits: number; /** longest wait between rings */ drought: number; seconds: number; lastAct: number; peak: Record<keyof typeof LIMITS, number> }

export const quietHost = (over: Partial<Host> = {}): Host => new Proxy(over, { get: (t, k) => Reflect.get(t, k) ?? (() => {}) }) as Host;

export function config(c: StressCase): RunConfig {
  return {
    ...(c.place && { place: c.place }),
    char: c.char ?? 'barnaby', ribbon: 'classic', billing: c.billing ?? 0, pool: [...PROP_IDS], seed: c.seed ?? 1, daily: null,
    mutators: c.mutators ?? [], startProps: c.props ?? [], held: c.held ?? null, tutorial: c.tutorial ?? false,
    ...((c.riders ?? 1) > 1 && { party: Array.from({ length: c.riders! - 1 }, (_, i) => ({ char: CHARACTER_IDS[(i + 1) % CHARACTER_IDS.length], ribbon: 'mint' as const, pool: [...PROP_IDS], held: c.held ?? null })) }),
  };
}

const ribbonLength = (r: Ribbon) => r.pts.reduce((n, p, i) => (i ? n + dist(p.x, p.y, r.pts[i - 1].x, r.pts[i - 1].y) : 0), 0);

function inspectRider(s: Sim, bad: (why: string) => never, finite: (name: string, o: object) => void, peak?: StressReport['peak']) {
  const h = s.hud, p = s.p;
  finite('player', p); finite('hud', h); finite('ribbon', s.ribbon); finite('ghost', s.ghost);
  for (const k of ['ribbon', 'ghost'] as const) {
    const r = s[k];
    for (const q of r.pts) if (!Number.isFinite(q.x + q.y)) bad(`${k} has a broken point`);
    if (r.pts.length > LIMITS[k]) bad(`${r.pts.length} ${k} points`);
    if (peak) peak[k] = Math.max(peak[k], r.pts.length);
    const real = ribbonLength(r);
    if (Math.abs(real - r.len) > 1) bad(`${k} thinks it is ${r.len.toFixed(0)} long but is ${real.toFixed(0)}`);
  }
  if (Math.hypot(p.x / s.rx, p.y / s.ry) > 1.01) bad('the player left the stage');
  if (h.dash < 0 || h.dash > 1) bad(`dash is ${h.dash}`);
  if (h.comboT < 0 || h.comboT > 1) bad(`comboT is ${h.comboT}`);
}

/** Throws, with the reason, the moment the show is in a state it should never reach. */
export function inspect(s: Sim, peak?: StressReport['peak']) {
  const bad = (why: string): never => { throw new Error(`act ${s.hud.act}, ${s.actT.toFixed(2)}s in: ${why}`); };
  const finite = (name: string, o: object) => { for (const [k, v] of Object.entries(o)) if (typeof v === 'number' && !Number.isFinite(v)) bad(`${name}.${k} is ${v}`); };
  for (const r of s.riders) s.as(r, () => inspectRider(s, bad, finite, peak));
  const h = s.hud;
  finite('sim', { spin: s.spin, dark: s.dark, excite: s.excite, stateT: s.stateT, time: s.time });
  for (const k of ['beasts', 'shots', 'waves', 'holes', 'balloons', 'bananas', 'darts'] as const) {
    const list: object[] = s[k];
    for (const o of list) finite(k, o);
    if (list.length > LIMITS[k]) bad(`${list.length} ${k}`);
    if (peak) peak[k] = Math.max(peak[k], list.length);
  }
  const job = s.errand;
  if (job) {
    for (const o of [...job.ducks, ...job.lamps]) { finite(job.id, o); if (Math.hypot(o.x / s.rx, o.y / s.ry) > 1.02) bad('something to do is off the stage'); }
    if (job.ducks.length > LIMITS.ducks) bad(`${job.ducks.length} ducks`);
    if (peak) peak.ducks = Math.max(peak.ducks, job.ducks.length);
    if (job.ducks.some((d) => d.by >= 0 && s.riders[d.by].p.dead) && s.state === 'act' && s.actT > 0.1) bad('ducks are following someone who is down');
    if (job.id === 'garden' && s.state === 'act' && job.lamps.length < h.quota) bad('there are too few lamps');
    if (job.id === 'harbour' && s.state === 'act' && h.orders.length !== 2) bad(`${h.orders.length} orders`);
  }
  if (s.state === 'act' && s.bossType && !s.boss.length) bad('the boss is missing');
  if (s.boss.some((b) => !s.beasts.includes(b))) bad('a boss is not on stage');
}

/**
 * Plays until `acts` acts are cleared. The bot is hurt like a player but never runs out of hats. When it is too
 * slow, the winning ring is drawn for it, so an act that still does not end is stuck rather than hard.
 */
export function stress(c: StressCase): StressReport {
  // the sim uses Math.random for small touches; pin it so a failure can be replayed
  const random = Math.random;
  Math.random = makeRng((c.seed ?? 1) ^ 0x9e3779b9);
  try { return play(c); } finally { Math.random = random; }
}
function play(c: StressCase): StressReport {
  const dt = c.dt ?? 1 / 120, [rx, ry] = c.stage ?? STAGES[0], limit = c.seconds ?? 75, goal = c.acts ?? 1;
  const seed = c.seed ?? 1, pick = makeRng(seed ^ 0x2545f491), bots = Array.from({ length: c.riders ?? 1 }, () => new Bot());
  const rep: StressReport = { cleared: 0, hits: 0, drought: 0, seconds: 0, lastAct: c.act ?? 1, peak: { beasts: 0, shots: 0, waves: 0, holes: 0, balloons: 0, bananas: 0, darts: 0, ducks: 0, ribbon: 0, ghost: 0 } };
  const s = new Sim(config(c), rx, ry, quietHost({ hurt: () => { rep.hits++; } }));
  s.startAct(rep.lastAct);
  let t = 0, ringAt = 0, rings = 0;
  for (; rep.cleared < goal; t += dt) {
    if (s.state === 'act' && s.actT > limit) {
      s.hud.actScore = Math.max(s.hud.actScore, s.hud.quota - (s.errand ? 0 : 1));
      s.closeRing(circlePoly(0, 0, Math.max(rx, ry)), 'ring');
    }
    if (s.actT > limit + 5) throw new Error(`act ${s.hud.act}: never ended`);
    if (c.event && s.state === 'act' && s.actT > 2 && !s.hud.event) s.startEvent(c.event);
    s.p.hats = s.hud.hats = Math.max(4, s.p.hats);
    s.riders.forEach((r, i) => { if (!r.p.dead) s.as(r, () => bots[i].step(s, dt)); });
    s.update(dt);
    inspect(s, rep.peak);
    if (s.sum.loops !== rings) { rings = s.sum.loops; ringAt = t; }
    rep.drought = Math.max(rep.drought, t - ringAt);
    if (s.state === 'dead') throw new Error(`act ${s.hud.act}: died holding hats`);
    if (s.state === 'clearing' && s.stateT > 1.25) {
      s.state = 'wait'; rep.cleared++;
      s.rollDrafts();
      s.each(() => {
        if (!s.options.length) throw new Error(`act ${s.hud.act}: the prop pick came up empty`);
        s.take(s.options[Math.floor(pick() * s.options.length)].id);
      });
      rep.lastAct = s.hud.act;
    }
  }
  rep.seconds = t;
  return rep;
}

/** One show for each character, prop, mutator, boss, stage shape and event, plus every prop at once. */
export function coverage(): [name: string, run: StressCase][] {
  const out: [string, StressCase][] = [];
  const act = (i: number) => [3, 5, 6, 8, 9, 12][i % 6];
  CHARACTER_IDS.forEach((char, i) => { for (const a of [3, 6, 9]) out.push([`${char}, act ${a}`, { char, act: a, seed: 11 + i }]); });
  PROP_IDS.forEach((id, i) => out.push([`prop ${id}`, { props: Array(PROPS[id].max).fill(id), act: act(i), seed: 31 + i }]));
  HELD_IDS.forEach((id, i) => out.push([`held ${id}`, { held: { id, level: HELD[id].levels.length }, act: act(i), seed: 131 + i }]));
  MUTATOR_IDS.forEach((m, i) => out.push([`mutator ${m}`, { mutators: [m], act: act(i), seed: 71 + i }]));
  STAGES.forEach((stage, i) => out.push([`stage ${stage.join('x')}`, { stage, act: act(i + 1), seed: 91 + i }]));
  const all = PROP_IDS.flatMap((id) => Array<PropId>(PROPS[id].max - (PROPS[id].max > 1 ? 1 : 0)).fill(id));
  CHARACTER_IDS.forEach((char, i) => out.push([`${char} with nearly everything`, { char, props: all, act: act(i), acts: 3, seed: 101 + i }]));
  EVENT_IDS.forEach((event, i) => out.push([`event ${event}`, { event, act: act(i), seed: 111 + i }]));
  for (const riders of [2, 3, 4]) for (const a of [3, 5, 6, 9]) out.push([`${riders} riders, act ${a}`, { riders, act: a, acts: 2, seed: 121 + a }]);
  out.push(['4 riders with nearly everything', { riders: 4, act: 7, acts: 3, props: all, seed: 131 }]);
  for (const place of PLACE_IDS) {
    for (const a of [1, 3, 5, 8]) out.push([`${place}, night ${a}`, { place, act: a, acts: 2, seed: 141 + a }]);
    STAGES.slice(1).forEach((stage, i) => out.push([`${place}, stage ${stage.join('x')}`, { place, stage, act: 4, seed: 151 + i }]));
    for (const riders of [2, 4]) out.push([`${place}, ${riders} riders`, { place, riders, act: 2, acts: 3, seed: 161 }]);
    out.push([`${place} with nearly everything`, { place, props: all, act: 4, acts: 2, seed: 171 }]);
  }
  out.push(['first show', { act: 1, acts: 3, tutorial: true, seed: 5 }], ['late encore', { act: 24, seed: 6, props: all }]);
  return out;
}

/** A show put together at random. The same number always gives the same setup. */
export function randomCase(n: number): StressCase {
  const r = makeRng(n * 7919 + 17), one = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  const show: StressCase = {
    char: one(CHARACTER_IDS), billing: Math.floor(r() * 5), seed: Math.floor(r() * 2 ** 31), stage: one(STAGES), act: 1 + Math.floor(r() * 14), acts: 2,
    mutators: MUTATOR_IDS.filter(() => r() < 0.25), props: Array.from({ length: Math.floor(r() * 14) }, () => one(PROP_IDS)),
    riders: r() < 0.3 ? 2 + Math.floor(r() * 3) : 1,
    held: r() < 0.7 ? { id: one(HELD_IDS), level: 1 } : undefined,
  };
  return r() < 0.4 ? { ...show, place: one(PLACE_IDS), mutators: [] } : show;
}
