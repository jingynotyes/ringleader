import { ACT_NAMES, CHARACTERS, CRITTERS, CROWD_PROPS, EVENTS, FAME_CAP, FINAL_ACT, HANDS, HELD, PARADE_CAP, PERFECT_ROUNDNESS, PLACE_NIGHTS, PLACES, POUNCE, PROPS, SCORE_PROPS, SPECIES } from '../content';
import type {
  Critter, CritterKind, DraftOption, EngineEvent, EventId, HandResult, Held, HeldId, HudState, PartyMember, Player, PropId, PropShare, RunConfig, RunSave, RunSummary, Sfx, Species,
} from '../types';
import { Errand } from './errand';
import { evaluate } from './hands';
import { circlePoly, clamp, dist, distToSeg, inPoly, makeRng, pickWeighted, polyInfo, segHit, TAU, wrap, type Pt, type Rng } from './math';

export const FUSE = 7;
/** Seconds after any crab snips a ribbon before any crab can snip again. */
export const SNIP_REST = 6;
/** Crabs only cut the middle third of a ribbon, never near the wheel or the loose end. */
const snippable = (pts: Pt[]) => [Math.ceil(pts.length / 3), Math.floor((pts.length * 2) / 3)] as const;
/** The Pink Party Lion: chance per ordinary act from Act 2 on, and how many seconds it stays. */
export const LION_ODDS = 0.07, LION_STAY = 16;
export const TWINS_NEED = 'Ring both twins at once';

/** Critter plus simulation-only fields the artist never needs. */
export interface Beast extends Critter {
  march: { x: number; y: number; t: number } | null;
  dance?: number;    // place in the dance circle, as an angle
  near: number;      // near-miss cooldown
  hold: number;      // misc timer (next hop, next charge…)
  marked: boolean;   // targeted by a confetti dart
  rattled: boolean;  // dashed through with Excuse Me: pays triple
}
export interface Ribbon { pts: Pt[]; len: number; cut: number; hot: number; cool: number }
export interface Shot { type: 'cannon' | 'tomato' | 'ink' | 'rocket'; x: number; y: number; fx: number; fy: number; t: number; dur: number; r: number }
export interface Wave { x: number; y: number; r: number; max: number; /** one bit per seat it has already passed */ hit: number }
export interface Hole { x: number; y: number; t: number; dur: number }
export interface Balloon { x: number; y: number; vx: number; vy: number; t: number; c: number }
export interface Banana { x: number; y: number; rot: number; t: number }
export interface Dart { x: number; y: number; a: number; t: number; target: Beast | null; by: Rider }
interface Echo { poly: Pt[]; t: number; by: Rider }

/** The parts of the HUD that belong to one rider. Everything else on it is the whole show's. */
const OWN_HUD = ['hats', 'maxHats', 'dash', 'combo', 'comboT', 'props', 'tally', 'held', 'heldSpent'] as const satisfies readonly (keyof HudState)[];
export type OwnHud = Pick<HudState, (typeof OWN_HUD)[number]>;
/** Where a rider on another computer says they are. `dash` counts dashes, so a lost message cannot lose one. */
export interface Step { x: number; y: number; angle: number; lean: number; dash: number }

/** One player: their body, ribbon, props and private numbers. */
export interface Rider {
  seat: number;
  who: PartyMember;
  p: Player;
  ribbon: Ribbon; ghost: Ribbon;
  hud: HudState;
  lv: Partial<Record<PropId, number>>;
  /** desired heading set by input or bot; null = keep going */
  want: number | null;
  slip: number;
  options: DraftOption[]; rerolls: number;
  dashCatch: Beast[]; ringN: number; lastGasp: number;
  fame: Partial<Record<Species, number>>; // Star Treatment: extra chips, all show long
  parades: number;   // The Long Parade: mult the next one is worth
  shaves: number;    // Close Shave: near misses waiting for the next ring
  nerve: number;     // No Net: near misses since the act began or the last hit
  smallN: number;    // Clown Car: small rings this act
  opened: boolean;   // Starter Pistol: scored a ring this act
  brushed: Beast[];  // Excuse Me: passed during this dash
  /** left the world; the seat stays so nobody else's number changes */
  gone: boolean;
  /** null = steered here. Otherwise the steps reported from elsewhere, waiting to be followed. */
  steps: Step[] | null; dashes: number; quietT: number;
  /** every turn the show forced on this rider, added up, so the other computer can copy it */
  turned: number;
}
const worth = (h: Held | null | undefined, id: HeldId) => (h?.id === id ? HELD[id].levels[h.level - 1] ?? 0 : 0);
const newRibbon = (): Ribbon => ({ pts: [], len: 0, cut: 0, hot: 0, cool: 0 });
export const partyOf = (cfg: RunConfig): PartyMember[] => [{ char: cfg.char, ribbon: cfg.ribbon, look: cfg.look, held: cfg.held, pool: cfg.pool }, ...(cfg.party ?? [])];
/** More riders score faster, so the crowd wants more. */
export const partyQuota = (n: number) => 1 + 0.75 * (n - 1);

/** Side effects: sound, particles, UI. The sim itself never touches the DOM, so it can run headless. */
export interface Host {
  /** is the player on a touch screen? (picks tutorial wording) */
  touch?(): boolean;
  emit(e: EngineEvent): void;
  sfx(id: Sfx, intensity?: number): void;
  ring(poly: Pt[], cx: number, cy: number, r: HandResult, caught: Beast[], tag: string): void;
  caught(b: Beast[], cx: number, cy: number): void;
  hurt(x: number, y: number, left: number): void;
  cut(pts: Pt[]): void;
  boom(x: number, y: number, r: number, good: boolean): void;
  splat(x: number, y: number, type: Shot['type']): void;
  pop(x: number, y: number, tickets: number): void;
  text(x: number, y: number, s: string, big?: boolean): void;
  dashed(x: number, y: number): void;
  puff(x: number, y: number): void;
  bossDown(b: Beast[]): void;
  clear(b: Beast[]): void;
  /** a rider's combo has just reached one of the numbers worth a fuss: 5, 10, 15 or 20 */
  streak(x: number, y: number, n: number): void;
}

/** What comes flying in overtime, and what the papers say about it. */
const LATE = { top: 'Reviewed by tomato.', harbour: 'Hit by a fish. The gulls sent it.', lake: 'Lost a snowball fight.', garden: 'Beaned by a turnip.' };

const lengthOf = (pts: Pt[]) => { let l = 0; for (let i = 1; i < pts.length; i++) l += dist(pts[i].x, pts[i].y, pts[i - 1].x, pts[i - 1].y); return l; };

/** Limits for the props that build something up. */
const ICE_GRIP = 3.4;
const SHAVES = 3, NERVES = 5, SMALL_RING = 3, CLOWN_EVERY = 3, HERD_CAP = 26;
/** combos that get a fuss made of them */
const STREAKS = [5, 10, 15, 20];
const DANCE_R = 88;
export const LIGHT_R = 150;
const SPECIES_PROP: Partial<Record<CritterKind, PropId>> = { rabbit: 'carrot', seal: 'fishBucket', honk: 'pieTin', bear: 'honeyPot', mime: 'invisibleBox' };
const isSpecies = (k: CritterKind): k is Species => (SPECIES as CritterKind[]).includes(k);

export const quotaFor = (act: number, billing: number) => {
  const base = act <= 9
    ? [320, 560, 1000, 1300, 1900, 2600, 3300, 4700, 6500][act - 1]
    : 6500 * Math.pow(1.6, act - 9);
  return Math.round((base * (billing >= 2 ? 1.25 : 1)) / 10) * 10;
};
export const bossFor = (act: number): 'bertha' | 'twins' | 'critic' | null =>
  act % 3 ? null : (['bertha', 'twins', 'critic'] as const)[((act / 3 - 1) % 3 + 3) % 3];

export class Sim {
  riders: Rider[] = [];
  /** Whose turn it is. `p`, `ribbon`, `hud`, `has()` and the rest all mean this rider; see `as()`. */
  me!: Rider;
  /** the seat this computer plays, which `me` always comes back to */
  seat = 0;
  beasts: Beast[] = [];
  shots: Shot[] = [];
  waves: Wave[] = [];
  holes: Hole[] = [];
  balloons: Balloon[] = [];
  bananas: Banana[] = [];
  darts: Dart[] = [];
  spin = 0;
  spinV = 0;
  dark = 0;           // 0..1 how dark the tent is
  excite = 0;
  state: 'act' | 'clearing' | 'wait' | 'dead' = 'wait';
  stateT = 0;
  time = 0;
  actT = 0;
  overT = 0;
  won = false;
  sum: RunSummary;
  god = false;
  boss: Beast[] = [];
  bossType: 'bertha' | 'twins' | 'critic' | null = null;
  private floor = { x: 0, y: 0, vx: 0, vy: 0, a: 0 }; // the dance circle
  private snipT = 0; // shared by every crab, whoever's ribbon it was
  /** the job, in worlds other than the Big Top */
  errand: Errand | null = null;
  private echoes: Echo[] = [];
  private nextId = 1;
  rs: Rng;
  private rd: Rng;
  private spawnT = 0;
  private eventAt = 0;
  private eventT = 0;
  private eventTick = 0;
  private lastEvent: EventId | null = null;
  private favs: Species[] = [];
  private empties = 0;
  private coach = -1;
  private coachT = 0;
  private overTick = 0;
  private bossTick = 0;
  private bossPhase = 0;
  private actRings = 0;
  private lionAt = Infinity; // seconds into this act when the secret guest turns up

  constructor(public cfg: RunConfig, public rx: number, public ry: number, readonly host: Host) {
    this.rs = makeRng(cfg.seed);
    this.rd = makeRng(cfg.seed ^ 0x5bd1e995);
    if (cfg.place) this.errand = new Errand(this, cfg.place);
    const party = partyOf(cfg);
    party.forEach((who, i) => this.riders.push(this.makeRider(who, i, party.length)));
    this.me = this.riders[0];
    this.sum = {
      score: 0, act: 1, won: false, char: cfg.char, billing: cfg.billing, daily: cfg.daily, time: 0, loops: 0, perfects: 0, biggest: 0,
      bestCombo: 0, hatsLost: 0, tickets: 0, bestHand: null, hands: {}, caught: {}, props: [], seenProps: [], cause: '', bossesBeaten: [],
      closeCalls: 0, maxOvertime: 0, secrets: [], ...(cfg.place && { place: cfg.place }),
    };
    this.each(() => { for (const id of cfg.startProps) this.addProp(id); });
    // a trunk packed with its own dice, so carrying one changes nothing else about the show
    this.each(() => {
      const packed = makeRng(cfg.seed ^ 0x7a11c0de ^ (this.me.seat * 7919));
      for (let i = this.held('travelTrunk'); i > 0; i--) {
        const fits = this.pool.filter((id) => PROPS[id].rarity === 'common');
        if (fits.length) this.addProp(fits[Math.floor(packed() * fits.length)]);
      }
    });
  }
  private makeRider(who: PartyMember, seat: number, of: number): Rider {
    const ch = CHARACTERS[who.char], cfg = this.cfg;
    let hats = ch.hats - (cfg.billing >= 3 ? 1 : 0);
    if (cfg.mutators.includes('oneHat')) hats = 1;
    hats = Math.max(1, hats) + worth(who.held, 'hatBox') + (cfg.place ? 1 : 0); // packed a spare for the trip
    const p: Player = { x: (seat - (of - 1) / 2) * 120, y: this.ry * 0.35, vx: 0, vy: 0, angle: -Math.PI / 2, lean: 0, wheel: 0, hats, invuln: 1.5, dashT: 0, squash: 0, t: 0, char: who.char, look: who.look, dead: false };
    const hud: HudState = {
      score: 0, act: 0, actName: '', actScore: 0, quota: 1, boss: null, timeLeft: 0, overtime: false, hats, maxHats: hats,
      combo: 0, comboT: 0, dash: 1, tickets: 0, props: [], tally: {}, event: null, place: cfg.place ?? null, orders: [], held: who.held ?? null, heldSpent: false,
    };
    // everyone after the first reads and writes the show's numbers on the first rider's HUD
    if (seat) for (const k of Object.keys(hud) as (keyof HudState)[]) if (!(OWN_HUD as readonly string[]).includes(k))
      Object.defineProperty(hud, k, { enumerable: true, get: () => this.riders[0].hud[k], set: (v) => { (this.riders[0].hud as unknown as Record<string, unknown>)[k] = v; } });
    return {
      seat, who, p, ribbon: newRibbon(), ghost: newRibbon(), hud, lv: {}, want: null, slip: 0, options: [], rerolls: 3 + worth(who.held, 'blackBook'), dashCatch: [], ringN: 0, lastGasp: 99,
      fame: {}, parades: 0, shaves: 0, nerve: 0, smallN: 0, brushed: [], opened: false,
      gone: false, steps: null, dashes: 0, quietT: 0, turned: 0,
    };
  }

  // ───────────────────────── riders ─────────────────────────
  get p() { return this.me.p; }
  get ribbon() { return this.me.ribbon; } set ribbon(v) { this.me.ribbon = v; }
  get ghost() { return this.me.ghost; } set ghost(v) { this.me.ghost = v; }
  get hud() { return this.me.hud; } set hud(v) { this.me.hud = v; }
  get lv() { return this.me.lv; } set lv(v) { this.me.lv = v; }
  get want() { return this.me.want; } set want(v) { this.me.want = v; }
  get slip() { return this.me.slip; } set slip(v) { this.me.slip = v; }
  get options() { return this.me.options; } set options(v) { this.me.options = v; }
  get rerolls() { return this.me.rerolls; } set rerolls(v) { this.me.rerolls = v; }
  get crew() { return this.riders.filter((r) => !r.gone); }
  get riding() { return this.riders.filter((r) => !r.p.dead); }

  /** Do something as a particular rider. */
  as<T>(r: Rider, fn: () => T): T {
    const was = this.me;
    this.me = r;
    try { return fn(); } finally { this.me = was; }
  }
  /** Do something as every rider still in the world, one after another. */
  each(fn: () => void) { for (const r of this.riders) if (!r.gone) this.as(r, fn); }
  private nearest(x: number, y: number): Rider {
    if (this.riders.length === 1) return this.me;
    let best: Rider | null = null, bd = Infinity;
    for (const r of this.riders) { const d = dist(r.p.x, r.p.y, x, y); if (!r.p.dead && d < bd) { bd = d; best = r; } }
    return best ?? this.me;
  }
  /** Who the crowd is throwing things at. */
  private victim(): Rider {
    const up = this.riding;
    return up.length > 1 ? up[Math.floor(this.rs() * up.length)] : up[0] ?? this.me;
  }
  private turnBy(a: number) { this.p.angle += a; this.me.turned += a; }
  private revive() {
    const p = this.p;
    p.dead = false; p.hats = this.hud.hats = 1; p.invuln = 2.5; p.dashT = 0; p.squash = -0.4;
    this.ribbon = newRibbon(); this.ghost = newRibbon();
    this.host.puff(p.x, p.y); this.host.text(p.x, p.y - 110, 'Back in the show!', true);
    this.host.emit({ type: 'coach', text: null });
  }
  /** Someone closed their browser or lost their connection. */
  leave(seat: number) {
    const r = this.riders[seat];
    if (!r || r.gone) return;
    r.gone = true; r.p.dead = true; r.options = []; r.ribbon = newRibbon(); r.ghost = newRibbon();
    this.host.puff(r.p.x, r.p.y);
    const h = this.hud;
    if (h.act) h.quota = this.quota();
    if (this.state === 'act') {
      if (!this.riding.length) this.curtain('Everyone went home.');
      else if (h.actScore >= h.quota) this.finishAct();
    } else if (this.state === 'wait') this.whenPicked();
  }
  private quota() { return this.errand ? this.errand.quota(this.hud.act, this.crew.length) : Math.round((quotaFor(this.hud.act, this.cfg.billing) * partyQuota(this.crew.length)) / 10) * 10; }
  private curtain(cause: string) { this.state = 'dead'; this.stateT = 0; this.sum.cause = cause; this.setCoach(9); }

  // ───────────────────────── helpers ─────────────────────────
  /** the act that wins the show */
  get finale() { return this.errand ? PLACE_NIGHTS : FINAL_ACT; }
  /** How far into a Big Top show this would be. Other worlds are shorter, so they climb faster. */
  get level() { return this.errand ? Math.round(this.hud.act * 1.4 - 0.4) : this.hud.act; }
  /** Props this rider could still be offered. */
  private get pool() {
    const place = this.cfg.place;
    return this.me.who.pool.filter((id) => this.has(id) < PROPS[id].max && !(place && (SCORE_PROPS.has(id) || (place !== 'harbour' && CROWD_PROPS.has(id)))));
  }
  has(id: PropId) { return this.lv[id] ?? 0; }
  /** the most of a prop that anyone has, for props that change who turns up */
  private party(id: PropId) { return this.riders.reduce((n, r) => Math.max(n, r.gone ? 0 : r.lv[id] ?? 0), 0); }
  /** What the held item is worth at its level, or 0 when it is not the one being carried. */
  private held(id: HeldId) { return worth(this.me.who.held, id); }
  /** the most that anyone's is worth, for held items that change the whole show */
  private partyHeld(id: HeldId) { return Math.max(0, ...this.crew.map((r) => worth(r.who.held, id))); }
  private mut(m: RunConfig['mutators'][number]) { return this.cfg.mutators.includes(m); }
  get speed() { return 305 * CHARACTERS[this.p.char].speed * (1 + 0.12 * this.has('greasedWheel')) * (this.mut('speedy') ? 1.18 : 1); }
  get turn() { return 4.9 * CHARACTERS[this.p.char].turn * (1 + 0.25 * this.has('tightTurns')) * (1 + 0.06 * this.has('greasedWheel')) * (1 + this.held('swivelSeat') / 100); }
  get ribbonMax() { return 980 * CHARACTERS[this.p.char].ribbon * (1 + 0.3 * this.has('longRibbon')) * (1 + this.held('spareSpool') / 100); }
  get dashCd() { return 2.6 / CHARACTERS[this.p.char].dash / (1 + 0.25 * this.has('whistle')); }
  get comboWindow() { return 5 + 1.5 * this.has('crowdPleaser'); }
  get perfectAt() { return PERFECT_ROUNDNESS - 0.05 * this.has('perfectionist'); }
  private get critSpeed() {
    return (1 + Math.min(0.5, (this.level - 1) * 0.035)) * (this.cfg.billing >= 1 ? 1.12 : 1) * (this.mut('speedy') ? 1.25 : 1) *
      (this.hud.act === 1 ? (this.cfg.tutorial ? 0.65 : 0.8) : this.level === 2 ? 0.9 : 1) * (this.hud.overtime ? 1.15 : 1);
  }
  private get areaScale() { return clamp((this.rx * this.ry) / 327000, 0.62, 1); }

  private addProp(id: PropId) {
    this.lv[id] = (this.lv[id] ?? 0) + 1;
    this.hud.props.push(id);
    if (id === 'freshHat') { this.p.hats++; this.hud.hats = this.p.hats; this.hud.maxHats = Math.max(this.hud.maxHats, this.p.hats); }
    if (id === 'understudy') this.ghost = newRibbon();
    this.retally();
  }
  /** Refresh the numbers shown on props that are building something up. */
  private retally() {
    const t: HudState['tally'] = {};
    const fame = Math.max(0, ...Object.values(this.me.fame));
    if (this.has('starTreatment') && fame) t.starTreatment = `+${fame}`;
    if (this.has('longParade') && this.me.parades) t.longParade = `+${this.me.parades}`;
    if (this.has('closeShave') && this.me.shaves) t.closeShave = `+${2 * this.has('closeShave') * this.me.shaves}`;
    if (this.has('noNet') && this.me.nerve) t.noNet = `×${(1 + 0.4 * this.me.nerve).toFixed(1)}`;
    if (this.has('clownCar')) t.clownCar = `${this.me.smallN % CLOWN_EVERY + 1}/${CLOWN_EVERY}`;
    this.hud.tally = t;
  }

  // ───────────────────────── run flow ─────────────────────────
  startAct(n: number) {
    const h = this.hud;
    h.act = n;
    this.sum.act = Math.max(this.sum.act, n);
    h.quota = this.quota();
    h.actScore = 0;
    this.bossType = this.errand ? null : bossFor(n);
    const world = this.cfg.place && PLACES[this.cfg.place];
    h.boss = this.bossType && { bertha: 'Big Bertha', twins: 'The Flying Twins', critic: 'The Critic' }[this.bossType];
    h.actName = n <= this.finale ? (world ? world.nights : ACT_NAMES)[n - 1] : h.boss ?? `Encore ${n - this.finale}`;
    h.timeLeft = world ? world.time : this.bossType ? 60 : this.cfg.tutorial && n === 1 ? 70 : 36 + Math.min(8, n);
    h.timeLeft += this.partyHeld('pocketWatch');
    h.overtime = false;
    h.event = null;
    this.actT = 0; this.overT = 0; this.eventT = 0; this.eventTick = 0; this.actRings = 0;
    this.each(() => { this.me.shaves = 0; this.me.nerve = 0; this.me.smallN = 0; this.me.brushed = []; this.me.opened = false; this.retally(); });
    this.eventAt = this.bossType ? 16 + this.rs() * 6 : n === 1 ? 14 : 7 + this.rs() * 4;
    this.spawnT = 0.25;
    // its own dice, so a visit never changes the rest of the show
    const luck = makeRng(this.cfg.seed ^ (n * 15485863));
    this.lionAt = n >= 2 && !this.bossType && luck() < LION_ODDS ? 5 + luck() * 8 : Infinity;
    this.state = 'act';
    for (const r of this.riders) r.p.invuln = Math.max(r.p.invuln, 1.5);
    this.shots = []; this.waves = []; this.holes = []; this.bananas = []; this.echoes = []; this.darts = [];
    this.boss = [];
    // each act favours a couple of species, so matching hands are always a live option
    const pool = this.speciesPool();
    this.favs = [pool[Math.floor(this.rs() * pool.length)], pool[Math.floor(this.rs() * pool.length)]];
    this.errand?.begin(n);
    if (this.bossType) this.spawnBoss();
    for (let i = 0; i < (this.bossType ? 2 : 3); i++) this.spawnGroup(true);
    this.host.emit({
      type: 'actStart', act: n, name: h.actName, boss: h.boss,
      bossLine: world ? world.goal(h.quota) : this.bossType && { bertha: 'Only rings around her count', twins: TWINS_NEED, critic: 'Only rings around them count' }[this.bossType],
    });
    this.host.sfx(this.bossType ? 'bossIn' : 'actStart');
    if (world && n === 1) this.host.emit({ type: 'coach', text: world.coach });
    else if (this.cfg.tutorial && n === 1) this.setCoach(0);
  }

  private setCoach(i: number) {
    if (i === this.coach) return;
    this.coach = i; this.coachT = 0;
    const touch = this.host.touch?.() ?? false;
    const lines = [
      touch ? 'You cannot stop. Drag anywhere to steer' : 'You cannot stop. Steer with the mouse or WASD',
      'Cross your own ribbon to close a ring around a critter',
      'Matching critters score far more. Ring two of a kind',
      touch ? 'Tap Dash to slip through trouble unharmed' : 'Press space or click to dash through trouble unharmed',
    ];
    this.host.emit({ type: 'coach', text: lines[i] ?? null });
  }

  finishAct() {
    const h = this.hud;
    this.state = 'clearing'; this.stateT = 0;
    if (h.overtime) this.sum.maxOvertime = Math.max(this.sum.maxOvertime, this.overT);
    const bonus = h.overtime ? 0 : Math.round(this.errand ? h.timeLeft * 10 * h.act : (h.timeLeft * h.quota) / 100);
    if (bonus) { h.score += bonus; this.host.text(this.p.x, this.p.y - 130, `Early finish +${bonus.toLocaleString()}`, true); }
    h.tickets += Math.round((3 + h.act + (this.bossType ? 6 : 0)) * (1 + 0.25 * this.cfg.billing) * (1 + this.partyHeld('luckyPenny') / 100));
    if (this.bossType) {
      const ids: CritterKind[] = this.bossType === 'twins' ? ['twinA', 'twinB'] : [this.bossType];
      this.sum.bossesBeaten.push(...ids);
      for (const id of ids) this.sum.caught[id] = (this.sum.caught[id] ?? 0) + 1;
      this.host.bossDown(this.boss);
      this.host.sfx('bossDown');
      this.addHat();
      this.host.emit({ type: 'toast', text: 'Boss beaten. Have a hat.' });
    }
    else if (this.errand && h.act % 2 === 0) {
      this.addHat();
      this.host.emit({ type: 'toast', text: 'Halfway decent work. Have a hat.' });
    }
    this.beasts = this.beasts.filter((b) => !this.boss.includes(b));
    this.host.clear(this.beasts);
    this.beasts = []; this.boss = []; this.shots = []; this.waves = []; this.bananas = []; this.holes = []; this.echoes = []; this.darts = [];
    h.event = null; this.spinV = 0; this.eventT = 0;
    this.each(() => { if (this.p.dead) this.revive(); });
    this.excite = 1;
    this.setCoach(9);
    if (this.errand) this.errand.end();
    this.host.sfx('actClear'); this.host.sfx('cheer');
    this.host.emit({ type: 'actClear', act: h.act, overtime: h.overtime });
  }

  /** One more hat for everyone still riding. */
  private addHat() { this.each(() => { const o = this.hud; if (!this.p.dead) this.p.hats++; o.hats = this.p.hats; o.maxHats = Math.max(o.maxHats, o.hats); }); }

  rollDraft() {
    const boss = this.hud.act % 3 === 0;
    const luck = this.hud.act;
    const opts: PropId[] = [];
    const pool = this.pool;
    const w = { common: 66, rare: 24 + luck * 1.5, legendary: 3 + luck * 0.7 };
    for (let i = 0; i < 3 && pool.length; i++) {
      const minRare = boss && i === 0;
      const count = { common: 0, rare: 0, legendary: 0 };
      for (const id of pool) count[PROPS[id].rarity]++;
      const items = pool.map((id) => {
        const r = PROPS[id].rarity;
        return [id, minRare && r === 'common' ? 0.0001 : w[r] / count[r]] as [PropId, number];
      });
      const id = pickWeighted(this.rd, items);
      opts.push(id);
      pool.splice(pool.indexOf(id), 1);
    }
    if (!opts.length) opts.push('freshHat'); // owns everything: there is always room for another hat
    for (const id of opts) if (!this.sum.seenProps.includes(id)) this.sum.seenProps.push(id);
    this.options = opts.map((id) => ({ id, owned: this.has(id) }));
    this.host.emit({ type: 'draft', options: this.options, rerolls: this.rerolls });
  }
  take(id: PropId) {
    if (!this.options.some((o) => o.id === id)) return false;
    this.options = [];
    this.addProp(id);
    this.whenPicked();
    return true;
  }
  /** Everyone picks at once, and the next act waits for the slowest. */
  rollDrafts() { this.each(() => this.rollDraft()); }
  private whenPicked() { if (this.hud.act && this.crew.length && this.crew.every((r) => !r.options.length)) this.startAct(this.hud.act + 1); }

  checkpoint(stage: RunSave['stage']): RunSave {
    const h = this.hud;
    return JSON.parse(JSON.stringify({
      v: 1, stage, cfg: this.cfg, act: h.act, score: h.score, hats: h.hats, maxHats: h.maxHats, tickets: h.tickets, props: h.props,
      rerolls: this.rerolls, won: this.won, time: this.time, sum: this.sum, fame: this.me.fame, parades: this.me.parades,
      heldSpent: h.heldSpent,
    } satisfies RunSave));
  }
  restore(r: RunSave) {
    const h = this.hud;
    this.lv = {}; h.props = [];
    this.me.fame = { ...r.fame }; this.me.parades = r.parades ?? 0;
    for (const id of r.props) this.addProp(id);
    this.p.hats = h.hats = r.hats; h.maxHats = r.maxHats;
    h.score = r.score; h.tickets = r.tickets; h.act = r.act;
    h.heldSpent = r.heldSpent ?? false;
    this.rerolls = r.rerolls; this.won = r.won; this.time = r.time; this.sum = { ...this.sum, ...r.sum };
    this.rs = makeRng(this.cfg.seed ^ (r.act * 7919)); this.rd = makeRng(this.cfg.seed ^ (r.act * 104729));
  }

  summary(): RunSummary {
    const s = this.sum;
    s.score = Math.round(this.hud.score); s.time = this.time; s.won = this.won;
    s.tickets = this.hud.tickets; s.props = [...this.hud.props];
    if (this.riders.length > 1) s.party = this.riders.length;
    if (this.won && !s.cause) s.cause = this.cfg.place ? PLACES[this.cfg.place].bow : 'Took a bow, and meant it.';
    return s;
  }

  // ───────────────────────── spawning ─────────────────────────
  speciesPool(): Species[] {
    const a = this.level;
    if (this.party('openAuditions')) return SPECIES;
    return a <= 1 ? ['honk', 'seal', 'rabbit'] : a === 2 ? ['honk', 'seal', 'rabbit', 'mime'] : SPECIES;
  }
  make(kind: CritterKind, x: number, y: number): Beast {
    const size = this.mut('giants') ? 1.35 : this.mut('tiny') ? 0.75 : 1;
    const base = { bertha: 74, twinA: 46, twinB: 46, critic: 66, goose: 27, partyLion: 30, wisp: 22, bear: 31, rabbit: 23, snip: 24, bomb: 24 } as Partial<Record<CritterKind, number>>;
    return {
      id: this.nextId++, kind, x, y, vx: 0, vy: 0, r: (base[kind] ?? 26) * (CRITTERS[kind] && SPECIES.includes(kind as Species) ? size : 1),
      t: 0, seed: Math.random(), state: 'enter', stateT: 0, flash: 0, squash: 0, scale: 0, face: this.rs() * TAU, march: null, near: 0,
      hold: 1 + this.rs() * 2, marked: false, rattled: false,
    };
  }
  spot(minD = 210): Pt {
    let best: Pt = { x: 0, y: 0 }, bd = -1;
    for (let i = 0; i < 12; i++) {
      const a = this.rs() * TAU, r = Math.sqrt(this.rs()) * 0.86;
      const q = { x: Math.cos(a) * r * this.rx, y: Math.sin(a) * r * this.ry };
      const d = this.riders.length > 1 ? Math.min(...this.riders.map((o) => (o.gone ? Infinity : dist(q.x, q.y, o.p.x, o.p.y)))) : dist(q.x, q.y, this.p.x, this.p.y);
      if (d > minD) return q;
      if (d > bd) { bd = d; best = q; }
    }
    return best;
  }
  private spawnGroup(first = false) {
    const pool = this.speciesPool();
    const items = pool.map((s) => {
      return [s, 1 + this.favs.filter((f) => f === s).length * 1.3 + this.party(SPECIES_PROP[s]!) * 1.1] as [Species, number];
    });
    const mixed = this.party('openAuditions') > 0, used: Species[] = [];
    const n = mixed ? 4 : first ? 3 : 1 + Math.floor(this.rs() * 3);
    const c = this.spot(first ? 230 : 210);
    const s = this.errand?.wanted() ?? pickWeighted(this.rs, items);
    for (let i = 0; i < n; i++) {
      let kind: Species | 'wild' = this.rs() < 0.07 * this.party('wildCard') + (this.mut('wilds') ? 0.3 : 0) ? 'wild' : i && this.rs() < 0.25 ? pickWeighted(this.rs, items) : s;
      if (mixed && kind !== 'wild') { kind = pickWeighted(this.rs, items.filter(([k]) => !used.includes(k))); used.push(kind); }
      const q = this.inside(c.x + (this.rs() - 0.5) * 130, c.y + (this.rs() - 0.5) * 130, 40);
      this.beasts.push(this.make(kind, q.x, q.y));
    }
  }
  inside(x: number, y: number, m: number): Pt {
    const k = Math.hypot(x / (this.rx - m), y / (this.ry - m));
    return k > 1 ? { x: x / k, y: y / k } : { x, y };
  }
  private spawnBoss() {
    const ids: CritterKind[] = this.bossType === 'twins' ? ['twinA', 'twinB'] : [this.bossType as CritterKind];
    ids.forEach((k, i) => {
      const b = this.make(k, (i ? 1 : ids.length > 1 ? -1 : 0) * 120, -this.ry * 0.45);
      this.boss.push(b); this.beasts.push(b);
    });
    this.bossTick = 3; this.bossPhase = 0;
  }
  /** The secret guest. Nobody announces it. */
  crash() {
    this.lionAt = Infinity;
    const q = this.spot(260);
    this.beasts.push(this.make('partyLion', q.x, q.y));
    this.host.puff(q.x, q.y); this.host.sfx('whistle');
    this.host.emit({ type: 'toast', text: 'That lion was not on the bill.' });
  }
  private updateSpawns(dt: number) {
    const a = this.level, crowd = 1 + 0.35 * (this.crew.length - 1);
    if (this.actT >= this.lionAt) this.crash();
    const cap = Math.round((this.bossType ? 8 + a * 0.5 : Math.min(26, 9 + a * 1.5)) * this.areaScale * crowd * (this.mut('tiny') ? 1.5 : 1) * (this.errand?.crowd ?? 1));
    const alive = this.beasts.reduce((n, b) => n + (this.boss.includes(b) || b.march || b.dance !== undefined ? 0 : 1), 0);
    this.spawnT -= dt * (this.hud.overtime ? 1.4 : 1);
    if (this.spawnT > 0) return;
    if (alive < cap) this.spawnGroup();
    this.spawnT = alive < cap * 0.5 ? 0.3 : clamp(1.35 - a * 0.06, 0.65, 1.4) / crowd;
    const count = (k: CritterKind) => this.beasts.filter((b) => b.kind === k).length;
    const snips = a >= 4 || this.mut('snips') || this.cfg.billing >= 4;
    if (snips && this.bossType !== 'critic' && this.rs() < 0.1 && count('snip') < 1 + Math.floor(a / 5)) { const q = this.spot(); this.beasts.push(this.make('snip', q.x, q.y)); }
    if (a >= 2 && this.rs() < 0.1 && count('bomb') < 1 + Math.floor(a / 6)) { const q = this.spot(); this.beasts.push(this.make('bomb', q.x, q.y)); }
  }

  // ───────────────────────── events ─────────────────────────
  startEvent(id: EventId) {
    const h = this.hud;
    h.event = id; this.lastEvent = id; this.eventTick = 0.5;
    this.eventT = { stampede: 7, dance: 12, spotlight: 14, fireworks: 7, lightsOut: 11, goose: 11, cannons: 8, balloons: 10, banana: 11, turntable: 11, tomatoes: 9 }[id];
    this.host.emit({ type: 'event', id, ...EVENTS[id] });
    this.host.sfx('whistle');
    if (id === 'goose') { const q = this.spot(260); this.beasts.push(this.make('goose', q.x, q.y)); this.host.sfx('goose'); }
    if (id === 'stampede') {
      const s = this.speciesPool()[Math.floor(this.rs() * this.speciesPool().length)];
      const side = this.rs() < 0.5 ? -1 : 1;
      const n = Math.round((8 + Math.min(8, this.hud.act)) * this.areaScale);
      const horiz = this.rx >= this.ry;
      for (let i = 0; i < n; i++) {
        const lane = (((i % 4) - 1.5) * 62) + (this.rs() - 0.5) * 18, back = Math.floor(i / 4) * 78 + this.rs() * 24;
        const long = (horiz ? this.rx : this.ry) - 60;
        const b = this.make(s, horiz ? side * (long + back) : lane, horiz ? lane : side * (long + back));
        b.march = { x: horiz ? -side : 0, y: horiz ? 0 : -side, t: 12 };
        this.beasts.push(b);
      }
      this.host.sfx('growl');
    }
    if (id === 'dance') {
      const q = this.spot(260), c = this.inside(q.x, q.y, DANCE_R + 50), a = this.rs() * TAU, pool = this.speciesPool();
      const one = Math.floor(this.rs() * pool.length), two = (one + 1 + Math.floor(this.rs() * (pool.length - 1))) % pool.length;
      this.floor = { ...c, vx: Math.cos(a) * 34, vy: Math.sin(a) * 34, a: 0 };
      const n = 6 + Math.min(3, Math.floor(this.hud.act / 3));
      for (let i = 0; i < n; i++) {
        const at = (i / n) * TAU, b = this.make(pool[i % 2 ? one : two], c.x + Math.cos(at) * DANCE_R, c.y + Math.sin(at) * DANCE_R);
        b.dance = at;
        this.beasts.push(b);
      }
      this.host.sfx('dance');
    }
    if (id === 'balloons') for (let i = 0; i < 14; i++) this.balloons.push({ x: (this.rs() - 0.5) * this.rx * 1.5, y: this.ry * 0.5 + this.rs() * this.ry, vx: 0, vy: -45 - this.rs() * 35, t: this.rs() * 9, c: i });
    if (id === 'banana') for (let i = 0; i < 11; i++) { const q = this.spot(120); this.bananas.push({ ...q, rot: this.rs() * TAU, t: -i * 0.06 }); }
    if (id === 'turntable') this.spinV = (this.rs() < 0.5 ? -1 : 1) * 0.38;
  }
  /** Where the follow spot is, if it is out. Worked out from the clock, so everyone in a world sees the same. */
  get limelight(): Pt | null {
    return this.hud.event === 'spotlight' ? { x: Math.sin(this.time * 0.5) * this.rx * 0.58, y: Math.sin(this.time * 0.73 + 1) * this.ry * 0.5 } : null;
  }
  private updateEvents(dt: number) {
    const h = this.hud;
    if (h.event === 'dance') {
      const f = this.floor;
      f.a += dt * 0.9; f.x += f.vx * dt; f.y += f.vy * dt;
      const q = this.inside(f.x, f.y, DANCE_R + 45);
      if (q.x !== f.x || q.y !== f.y) { f.x = q.x; f.y = q.y; const a = Math.atan2(-f.y, -f.x) + (this.rs() - 0.5); f.vx = Math.cos(a) * 34; f.vy = Math.sin(a) * 34; }
    }
    if (!h.event) {
      this.eventAt -= dt;
      if (this.eventAt <= 0 && !(this.cfg.tutorial && h.act === 1 && this.actRings < 2)) {
        let list: EventId[] = this.bossType ? ['balloons', 'goose', 'banana', 'turntable', 'fireworks']
          : ['stampede', 'stampede', 'dance', 'spotlight', 'fireworks', 'goose', 'balloons', 'banana', 'turntable', 'cannons', 'lightsOut', 'tomatoes'];
        if (this.cfg.place) list = PLACES[this.cfg.place].events;
        if (h.act === 1) list = ['stampede', 'balloons', 'goose', ...(list.includes('dance') ? ['dance' as const] : [])];
        list = list.filter((e) => e !== this.lastEvent && !((e === 'lightsOut' || e === 'spotlight') && this.mut('dark')) && !(e === 'turntable' && this.mut('spinning')));
        this.startEvent(list[Math.floor(this.rs() * list.length)]);
      }
      return;
    }
    this.eventT -= dt;
    this.eventTick -= dt;
    if (this.eventTick <= 0) {
      if (h.event === 'cannons') {
        this.eventTick = 0.55;
        const lead = this.rs() < 0.6;
        const { p } = this.victim();
        const q = lead ? this.inside(p.x + p.vx * 0.9 + (this.rs() - 0.5) * 160, p.y + p.vy * 0.9 + (this.rs() - 0.5) * 160, 30) : this.spot(0);
        this.shoot('cannon', q.x, q.y, 1.15, 78);
      } else if (h.event === 'tomatoes') { this.eventTick = 0.42; this.throwTomato(); }
      else if (h.event === 'fireworks') {
        this.eventTick = 0.5;
        const crowd = this.beasts.filter((b) => b.state === 'roam' && !this.boss.includes(b));
        const b = crowd[Math.floor(this.rs() * crowd.length)], q = b ? this.inside(b.x + b.vx * 0.5, b.y + b.vy * 0.5, 30) : this.spot(0);
        this.shoot('rocket', q.x, q.y, 0.9, 105);
      } else this.eventTick = 99;
    }
    if (this.eventT <= 0) {
      h.event = null; this.spinV = 0; this.bananas = [];
      for (const b of this.beasts) b.dance = undefined;
      this.eventAt = 9 + this.rs() * 6;
    }
  }
  private throwTomato() {
    const { p } = this.victim();
    const q = this.inside(p.x + p.vx * (0.4 + this.rs() * 0.7) + (this.rs() - 0.5) * 170, p.y + p.vy * (0.4 + this.rs() * 0.7) + (this.rs() - 0.5) * 170, 10);
    this.shoot('tomato', q.x, q.y, 1.0, 44);
  }
  private shoot(type: Shot['type'], x: number, y: number, dur: number, r: number, from?: Pt) {
    const a = this.rs() * TAU;
    const f = from ?? { x: Math.cos(a) * this.rx * 1.25, y: Math.sin(a) * this.ry * 1.25 };
    this.shots.push({ type, x, y, fx: f.x, fy: f.y, t: 0, dur, r });
    if (type === 'cannon') this.host.sfx('cannon', 0.4);
  }

  // ───────────────────────── rings ─────────────────────────
  private extend(rb: Ribbon, x: number, y: number) {
    const pts = rb.pts;
    const last = pts[pts.length - 1];
    if (!last) { pts.push({ x, y }); return false; }
    const step = Math.max(9, this.ribbonMax / 330);
    const d = dist(last.x, last.y, x, y);
    if (d < step) return false;
    pts.push({ x, y }); rb.len += d;
    while (rb.len > this.ribbonMax && pts.length > 2) {
      const l = dist(pts[0].x, pts[0].y, pts[1].x, pts[1].y);
      rb.len -= l; rb.cut += l; pts.shift();
    }
    return true;
  }
  private tryClose(rb: Ribbon, x: number, y: number, ghost: boolean): boolean {
    const pts = rb.pts, n = pts.length;
    rb.cool -= 0;
    if (n < 6) { rb.hot = 0; return false; }
    const head = pts[n - 1], prev = pts[n - 2];
    const mob = this.has('mobius') > 0;
    let run = 0, near = 999, at = -1, hit: Pt | null = null;
    for (let i = n - 2; i > 0; i--) {
      run += dist(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
      if (run < 130) continue;
      const a = pts[i - 1], b = pts[i];
      const h = segHit(prev, head, a, b);
      if (h) { at = i; hit = h; break; }
      const d = distToSeg(x, y, a, b);
      if (d < near) { near = d; if (!mob && d < 13) { at = i; hit = { x, y }; break; } }
    }
    rb.hot = clamp(1 - (near - 13) / 110, 0, 1);
    if (!hit || rb.cool > 0) return false;
    const poly = [hit, ...pts.slice(at, n - 1)];
    const info = polyInfo(poly);
    if (info.area < 3600) return false;
    if (mob) rb.cool = 0.35;
    else { rb.cut += rb.len; rb.pts = [{ x, y }]; rb.len = 0; }
    rb.hot = 0;
    this.closeRing(poly, ghost ? 'ghost' : 'ring');
    return true;
  }

  /**
   * Two ribbons that cross each other twice close a ring between them. Called as the rider whose wheel just crossed.
   * It only shuts on something worth having, so riding past a friend never costs either of you a ribbon.
   */
  private tryDuet(): boolean {
    const me = this.me, a = this.ribbon.pts, n = a.length;
    if (n < 3 || this.ribbon.cool > 0) return false;
    const head = a[n - 1], prev = a[n - 2];
    for (const o of this.riders) {
      const b = o.ribbon.pts;
      if (o === me || o.p.dead || b.length < 3) continue;
      let j = b.length - 1, hit: Pt | null = null;
      for (; j > 0 && !(hit = segHit(prev, head, b[j - 1], b[j])); j--);
      if (!hit) continue;
      for (let i = n - 2; i > 0; i--) for (let k = b.length - 1; k > 0; k--) {
        const first = segHit(a[i - 1], a[i], b[k - 1], b[k]);
        if (!first) continue;
        const across = k <= j ? b.slice(k, j).reverse() : b.slice(j, k);
        const poly = [first, ...a.slice(i, n - 1), hit, ...across];
        if (polyInfo(poly).area < 3600) continue;
        const prize = this.beasts.some((q) => q.state !== 'enter' && inPoly(q.x, q.y, poly)) || this.riders.some((q) => q.p.dead && !q.gone && inPoly(q.p.x, q.p.y, poly));
        if (!prize) continue;
        if (this.has('mobius')) this.ribbon.cool = 0.35;
        else { this.ribbon.cut += this.ribbon.len; this.ribbon.pts = [{ ...head }]; this.ribbon.len = 0; }
        if (o.lv.mobius) o.ribbon.cool = 0.35;
        else { const was = o.ribbon.len; b.splice(0, Math.max(j, k)); o.ribbon.len = lengthOf(b); o.ribbon.cut += was - o.ribbon.len; }
        this.ribbon.hot = o.ribbon.hot = 0;
        this.closeRing(poly, 'ring', [], true);
        return true;
      }
    }
    return false;
  }

  /** Score everything inside a closed polygon. `extra` critters are force-included. */
  closeRing(poly: Pt[], tag: 'ring' | 'ghost' | 'echo' | 'dash' | 'sore' | 'dashhit', extra: Beast[] = [], duet = false) {
    const h = this.hud, info = polyInfo(poly);
    let saved = 0;
    if (tag !== 'dashhit') for (const r of this.riders) if (r.p.dead && !r.gone && inPoly(r.p.x, r.p.y, poly)) { this.as(r, () => this.revive()); saved++; }
    if (saved) { this.host.sfx('unlock'); this.excite = Math.min(1, this.excite + 0.4); }
    const mag = this.has('magnetFinish') * 55;
    const isIn = (b: Beast) => b.state !== 'enter' && (inPoly(b.x, b.y, poly) ||
      (mag > 0 && !this.boss.includes(b) && poly.some((q) => dist(q.x, q.y, b.x, b.y) < mag)));
    const got = new Set<Beast>(extra);
    if (tag !== 'dashhit') for (const b of this.beasts) if (isIn(b)) got.add(b);
    // ringed bombs go off in your favour, and chain
    const queue = [...got].filter((b) => b.kind === 'bomb');
    while (queue.length) {
      const b = queue.pop()!;
      this.host.boom(b.x, b.y, 210, true); this.host.sfx('boom');
      for (const o of this.beasts) if (!got.has(o) && !this.boss.includes(o) && dist(o.x, o.y, b.x, b.y) < 210) { got.add(o); if (o.kind === 'bomb') queue.push(o); }
    }
    let loons = 0;
    for (const b of this.balloons) if (b.t >= 0 && inPoly(b.x, b.y, poly)) { b.t = -99; loons++; h.tickets += 2; this.host.pop(b.x, b.y, 2); }
    const bossIn = this.boss.filter((b) => got.has(b));
    const hitBoss = this.boss.length > 0 && bossIn.length === this.boss.length;
    for (const b of this.boss) got.delete(b);
    const list = [...got];
    const n = list.length;
    const done = tag === 'dashhit' ? 0 : this.errand?.ring(poly, list, info.cx, info.cy) ?? 0;
    if (!n && done) {
      // work, not an empty stage
      this.sum.loops++; this.empties = 0;
      if (h.combo) h.comboT = 1;
      this.excite = Math.min(1, this.excite + 0.3);
      this.host.sfx('loop', 0.5);
      this.host.ring(poly, info.cx, info.cy, { hand: 'solo', name: '', chips: done, mult: 1, total: done, count: 0, roundness: info.round, perfect: false, combo: h.combo, hitBoss: false, added: [] }, [], tag);
      return;
    }
    if (!n && !hitBoss) {
      if (tag !== 'ring') return;
      this.sum.loops++;
      this.sum.hands.empty = (this.sum.hands.empty ?? 0) + 1;
      if (saved) this.empties = 0;
      else if (++this.empties === 10 && !this.sum.secrets.includes('pigeonFriend')) {
        this.sum.secrets.push('pigeonFriend'); h.tickets += 13;
        this.host.emit({ type: 'toast', text: 'Ten empty rings. A pigeon starts a slow clap.' });
        this.host.sfx('unlock');
      }
      if (bossIn.length) this.host.text(info.cx, info.cy, 'Both of them!', true);
      this.host.sfx(loons ? 'pop' : 'empty');
      if (!loons && !saved && !bossIn.length && this.empties % 3 === 0) this.host.sfx('crickets');
      this.host.ring(poly, info.cx, info.cy, { hand: 'empty', name: '', chips: 0, mult: 0, total: 0, count: 0, roundness: 0, perfect: false, combo: h.combo, hitBoss: false, added: [] }, [], tag);
      return;
    }

    const left = this.beasts.filter((b) => !got.has(b) && !this.boss.includes(b)).length;
    const drawn = tag === 'ring' || tag === 'ghost', small = drawn && n <= SMALL_RING;
    // who is in the ring, and whether one species has it to itself
    const counts = SPECIES.map((s) => list.filter((b) => b.kind === s).length), acts = counts.reduce((a, b) => a + b, 0), top = Math.max(...counts);
    const wilds = list.filter((b) => b.kind === 'wild').length;
    const lead = top ? SPECIES[counts.indexOf(top)] : null;
    const cast = this.has('typecast') > 0 && top >= 2 && top * 2 > acts;
    const pure = acts + wilds >= 2 && (cast || top === acts) ? lead : null;
    const kinds = list.map((b) => (cast && isSpecies(b.kind) ? lead! : b.kind));
    const clown = small && n > 0 && this.has('clownCar') > 0 && ++this.me.smallN % CLOWN_EVERY === 0;
    // a full clown car is extra acts, not a cleared stage
    const hand = !n ? 'solo' : clown ? evaluate(kinds.flatMap((k) => [k, k, k]), 1) : evaluate(kinds, left);
    const perfect = tag !== 'echo' && tag !== 'dash' && tag !== 'sore' && tag !== 'dashhit' && info.round >= this.perfectAt && (n >= 2 || hitBoss);
    // what each prop did, for the scoreboard
    const added: PropShare[] = [], note = (id: PropId, to: PropShare['to'], text = '') => { added.push({ id, to, text }); };
    const plus = (id: PropId, v: number) => { if (v) note(id, 'mult', `+${v}`); return v; };
    const source = ({ ghost: 'understudy', echo: 'encoreEcho', dash: 'dashRing', sore: 'soreLoser' } as Record<string, PropId>)[tag];
    if (source) note(source, 'ring');
    if (mag) { const pulled = list.filter((b) => !extra.includes(b) && !inPoly(b.x, b.y, poly)).length; if (pulled) note('magnetFinish', 'ring', `+${pulled}`); }
    if (cast && top < acts) note('typecast', 'ring');
    const before = h.comboT > 0 ? h.combo : 0, hop = small ? this.has('shortSpan') : 0;
    h.combo = before + 1 + hop;
    if (hop) note('shortSpan', 'ring', `+${hop} combo`);
    const streak = STREAKS.filter((q) => q > before && q <= h.combo).pop();
    h.comboT = 1;
    if (h.combo >= 2) this.host.sfx('comboUp', h.combo);
    this.sum.bestCombo = Math.max(this.sum.bestCombo, h.combo);

    let chips = hitBoss ? 40 + h.act * 25 : 0;
    const pig = this.p.char === 'pigeons';
    list.forEach((b, i) => { chips += this.chipsFor(b, kinds[i]); });
    this.shareChips(list, kinds, note);
    if (clown) { chips *= 3; note('clownCar', 'chips', '×3'); }
    if (pig) chips *= 3;
    let mult = HANDS[hand].mult;
    if (hand === 'doubleAct' || hand === 'doubleDate') mult += plus('twinBilling', 3 * this.has('twinBilling'));
    if (this.has('mixedNuts')) mult += plus('mixedNuts', 2 * this.has('mixedNuts') * Math.max(0, Math.min(5, new Set(kinds.filter(isSpecies)).size + wilds) - 1));
    if (this.has('longParade') && (hand === 'parade' || hand === 'fullHouse' || hand === 'grandParade')) { mult += plus('longParade', this.me.parades); this.me.parades = Math.min(PARADE_CAP, this.me.parades + 2); }
    if (small) mult += plus('peanutGallery', this.has('peanutGallery') * Math.min(5, h.combo - 1));
    if (tag === 'ring') { mult += plus('closeShave', 2 * this.has('closeShave') * this.me.shaves); this.me.shaves = 0; }
    if (hitBoss) mult += 1;
    if (n >= 3) mult += this.held('megaphone');
    if (duet) mult *= 1.5;
    if (perfect) mult *= Math.pow(2, 1 + this.has('perfectionist'));
    if (perfect && this.has('perfectionist')) note('perfectionist', 'mult', `×${2 ** this.has('perfectionist')}`);
    const light = this.limelight, lit = !!light && dist(info.cx, info.cy, light.x, light.y) < LIGHT_R;
    if (lit) mult *= 2;
    mult *= 1 + 0.1 * Math.min(20, h.combo - 1);
    this.me.ringN++;
    const trick = this.has('hatTrick') && this.me.ringN % 3 === 0;
    if (trick) { mult *= 3; note('hatTrick', 'mult', '×3'); }
    if (this.has('doubleFeature')) { mult *= 2; note('doubleFeature', 'mult', '×2'); }
    if (this.has('noNet') && this.me.nerve) { mult *= 1 + 0.4 * this.me.nerve; note('noNet', 'mult', `×${(1 + 0.4 * this.me.nerve).toFixed(1)}`); }
    if (pig) mult *= 0.5;
    const opener = !this.me.opened && this.held('starterPistol');
    this.me.opened = true;
    if (opener) mult *= opener;
    mult *= 1 + this.held('goldenCane') / 100;
    mult = Math.max(0.5, Math.round(mult * 10) / 10);
    const total = Math.round(chips * mult);
    const res: HandResult = { hand, name: HANDS[hand].name, chips, mult, total, count: n, roundness: info.round, perfect, combo: h.combo, hitBoss, added };

    h.score += total;
    if (!this.errand && (!this.boss.length || hitBoss)) h.actScore += total;
    const s = this.sum;
    s.loops++; s.hands[hand] = (s.hands[hand] ?? 0) + 1;
    if (perfect) s.perfects++;
    s.biggest = Math.max(s.biggest, n);
    if (!s.bestHand || total > s.bestHand.total) s.bestHand = { hand, total };
    if (hand === 'unlucky13' && !s.secrets.includes('unlucky13')) s.secrets.push('unlucky13');
    this.actRings++;
    this.excite = Math.min(1, this.excite + 0.12 + HANDS[hand].mult * 0.05);

    this.host.sfx(HANDS[hand].mult >= 5 || hitBoss ? 'loopBig' : 'loop', Math.min(1, HANDS[hand].mult / 14));
    if (perfect) this.host.sfx('perfect');
    if (HANDS[hand].mult >= 7) this.host.sfx('cheer', Math.min(1, HANDS[hand].mult / 20));
    this.host.ring(poly, info.cx, info.cy, res, list, tag);
    if (streak) { this.host.streak(this.p.x, this.p.y, streak); this.excite = 1; }
    if (lit) this.host.text(info.cx, info.cy - (trick || opener ? 140 : 70), 'In the spotlight!', true);
    if (trick) this.host.text(info.cx, info.cy - 70, 'Hat trick!', true);
    if (opener) this.host.text(info.cx, info.cy - 105, 'Opening shot!', true);
    if (duet) this.host.text(info.cx, info.cy + (clown || (cast && top < acts) ? 100 : 60), 'Duet!', true);
    if (clown) this.host.text(info.cx, info.cy + 60, 'Clown car!', true);
    else if (cast && top < acts) this.host.text(info.cx, info.cy + 60, 'Typecast!', true);
    this.remove(list, info.cx, info.cy);
    this.host.emit({ type: 'hand', result: res });

    if (pure && tag !== 'echo') {
      if (this.has('starTreatment')) this.me.fame[pure] = Math.min(FAME_CAP, (this.me.fame[pure] ?? 0) + 5 * this.has('starTreatment'));
      if (this.has('cattleCall')) {
        const c = this.spot();
        for (let i = 0; i < 2 + this.has('cattleCall') && this.beasts.length < HERD_CAP; i++) {
          const q = this.inside(c.x + (this.rs() - 0.5) * 130, c.y + (this.rs() - 0.5) * 130, 40);
          this.beasts.push(this.make(pure, q.x, q.y));
        }
      }
    }
    this.retally();

    if (hitBoss) for (const b of this.boss) {
      b.flash = 1; b.squash = 0.5; b.state = 'stun'; b.stateT = 0; b.hold = 2.2;
      this.host.sfx('bossHit');
    }
    if (tag === 'ring' || tag === 'ghost') {
      // copied: a Möbius ribbon keeps these points, and a turning stage would move shared ones twice
      if (this.has('encoreEcho')) this.echoes.push({ poly: poly.map((q) => ({ ...q })), t: 1, by: this.me });
      if (this.has('blackTent')) this.holes.push({ x: info.cx, y: info.cy, t: 0, dur: 3.2 });
      for (let i = 0; i < 3 * this.has('confettiCannon'); i++) this.darts.push({ x: info.cx, y: info.cy, a: Math.random() * TAU, t: 0, target: null, by: this.me });
    }
    if (this.coach === 1 || this.coach === 0) this.setCoach(2);
    if (this.coach === 2 && HANDS[hand].mult >= 2) this.setCoach(3);
    if (!this.errand && h.actScore >= h.quota && this.state === 'act') this.finishAct();
  }
  /** `as` = the species it is scored as, when Typecast has given it another part. */
  private chipsFor(b: Beast, as: CritterKind = b.kind) {
    const prop = SPECIES_PROP[as];
    const base = b.kind === 'goose' ? 100 : b.kind === 'partyLion' ? 150 : b.kind === 'wisp' ? 40 : b.kind === 'snip' || b.kind === 'bomb' ? 20 : 10;
    return (base + 5 * this.has('bigTips') + (prop ? 20 * this.has(prop) : 0) + (isSpecies(as) ? this.me.fame[as] ?? 0 : 0)) * (b.rattled ? 3 : 1);
  }
  /** Say which chips came from which prop. Has to add up to what chipsFor() pays. */
  private shareChips(list: Beast[], kinds: CritterKind[], note: (id: PropId, to: 'chips', text: string) => void) {
    const sum: Partial<Record<PropId, number>> = {};
    list.forEach((b, i) => {
      const as = kinds[i], prop = SPECIES_PROP[as], k = b.rattled ? 3 : 1;
      const add = (id: PropId, v: number) => { if (v) sum[id] = (sum[id] ?? 0) + v * k; };
      add('bigTips', 5 * this.has('bigTips'));
      if (prop) add(prop, 20 * this.has(prop));
      if (isSpecies(as)) add('starTreatment', this.me.fame[as] ?? 0);
    });
    for (const [id, v] of Object.entries(sum)) note(id as PropId, 'chips', `+${v}`);
    const rattled = list.filter((b) => b.rattled).length;
    if (rattled) note('excuseMe', 'chips', rattled > 1 ? `×3 on ${rattled}` : '×3 on one');
  }
  private remove(list: Beast[], cx: number, cy: number) {
    if (!list.length) return;
    const set = new Set(list);
    this.beasts = this.beasts.filter((b) => !set.has(b));
    for (const b of list) {
      this.sum.caught[b.kind] = (this.sum.caught[b.kind] ?? 0) + 1;
      if (b.kind === 'goose') {
        const t = 15 + this.hud.act * 2;
        this.hud.tickets += t; this.host.sfx('jackpot'); this.host.pop(b.x, b.y, t);
        this.host.text(b.x, b.y - 60, 'Jackpot!', true);
        if (this.hud.event === 'goose') this.eventT = Math.min(this.eventT, 1);
      }
      if (b.kind === 'partyLion') {
        const t = 20 + this.hud.act * 2;
        this.hud.tickets += t; this.excite = 1; this.host.sfx('jackpot'); this.host.sfx('cheer'); this.host.pop(b.x, b.y, t);
        this.host.text(b.x, b.y - 60, 'Party!', true);
      }
    }
    this.host.caught(list, cx, cy);
  }

  // ───────────────────────── damage ─────────────────────────
  dash() {
    if (this.state !== 'act' || this.hud.dash < 1 || this.p.dead) return;
    const p = this.p;
    if (this.want !== null && !this.me.steps) p.angle += clamp(wrap(this.want - p.angle), -1, 1);
    p.dashT = 0.26; p.invuln = Math.max(p.invuln, 0.4); p.squash = -0.35;
    this.hud.dash = 0;
    this.me.dashCatch = []; this.me.brushed = [];
    this.host.sfx('dash'); this.host.dashed(p.x, p.y);
    if (this.coach === 3) this.setCoach(9);
    if (this.has('dashRing')) this.closeRing(circlePoly(p.x, p.y, 105), 'dash');
  }
  private hurt(cause: string, x: number, y: number): boolean {
    const p = this.p;
    if (p.invuln > 0 || p.dead || this.state !== 'act') return false;
    this.me.shaves = 0; this.me.nerve = 0; this.retally();
    if (this.god) { p.invuln = 1; this.hud.combo = 0; this.hud.comboT = 0; return false; }
    p.hats--; this.sum.hatsLost++;
    const net = this.held('safetyNet');
    if (p.hats <= 0 && net && !this.hud.heldSpent) {
      this.hud.heldSpent = true;
      p.hats = net; this.hud.maxHats = Math.max(this.hud.maxHats, net);
      if (this.riders.length > 1) this.host.text(p.x, p.y - 130, 'The net held!', true);
      else this.host.emit({ type: 'toast', text: 'The net held. It will not hold twice.' });
      this.host.sfx('unlock');
    }
    this.hud.hats = p.hats;
    this.errand?.dropped(this.me.seat);
    p.invuln = 1.9 + this.held('smellingSalts'); p.squash = 0.4;
    const a = Math.atan2(p.y - y, p.x - x);
    this.turnBy(clamp(wrap(a - p.angle), -1.2, 1.2));
    this.host.hurt(p.x, p.y, p.hats); this.host.sfx('hurt');
    this.host.emit({ type: 'hatLost', left: p.hats });
    if (this.hud.combo > 1) this.host.sfx('comboLost');
    this.hud.combo = 0; this.hud.comboT = 0;
    if (p.hats <= 0) {
      p.dead = true;
      if (!this.riding.length) this.curtain(cause);
      else {
        // down, not out: they sit where they fell until a friend rings them or the act ends
        p.vx = p.vy = 0; p.dashT = 0;
        this.ribbon = newRibbon(); this.ghost = newRibbon();
        this.host.text(p.x, p.y - 110, 'Ring them back in!', true);
        this.host.emit({ type: 'coach', text: 'You are down. A friend can ring you back in' });
      }
      return true;
    }
    if (this.has('soreLoser')) this.closeRing(circlePoly(p.x, p.y, 230), 'sore');
    for (const b of this.beasts) if (!this.boss.includes(b) && dist(b.x, b.y, p.x, p.y) < 150) {
      const k = Math.atan2(b.y - p.y, b.x - p.x); b.vx = Math.cos(k) * 420; b.vy = Math.sin(k) * 420; b.state = 'stun'; b.stateT = 0;
    }
    return true;
  }

  // ───────────────────────── update ─────────────────────────
  update(dt: number) {
    const h = this.hud;
    this.stateT += dt;
    this.excite = Math.max(this.hud.overtime ? 0.35 : 0, this.excite - dt * 0.35);
    for (const { p } of this.riders) { p.t += dt; p.squash *= Math.exp(-dt * 9); }
    if (this.state === 'dead') { this.moveBeasts(dt * 0.3); this.updateShots(dt); return; }
    this.time += dt;
    for (const { p } of this.riders) p.invuln = Math.max(0, p.invuln - dt);
    const targetDark = h.event === 'lightsOut' || this.mut('dark') || this.cfg.place === 'garden' || (this.bossType === 'critic' && this.state === 'act' && h.actScore > h.quota * 0.5) ? 1 : 0;
    this.dark += (targetDark - this.dark) * Math.min(1, dt * 4);

    this.each(() => { if (!this.p.dead) this.movePlayer(dt); });
    if (this.spinV || this.mut('spinning')) this.rotateAll(this.floorTurn * dt);
    this.each(() => {
      this.ribbon.cool -= dt; this.ghost.cool -= dt;
      if (!this.p.dead && !this.me.steps) this.trail();
    });
    if (this.state === 'act') {
      this.actT += dt;
      if (this.cfg.tutorial && h.act === 1) {
        this.coachT += dt;
        if (this.coach === 0 && this.coachT > 3.2) this.setCoach(1);
        if (this.coach >= 2 && this.coachT > 11) this.setCoach(this.coach + 1);
      }
      this.each(() => {
        const o = this.hud;
        if (o.comboT > 0) {
          o.comboT -= dt / this.comboWindow;
          if (o.comboT <= 0) { if (o.combo > 2) this.host.sfx('comboLost'); o.comboT = 0; o.combo = 0; }
        }
        o.dash = Math.min(1, o.dash + dt / this.dashCd);
      });
      this.updateSpawns(dt);
      this.updateEvents(dt);
      this.errand?.update(dt);
      if (this.state !== 'act') return; // the job is done
      if (this.boss.length) this.as(this.nearest(this.boss[0].x, this.boss[0].y), () => this.updateBoss(dt));
      if (!this.errand && this.hud.act === 1 && this.actRings === 0 && this.empties === 0 && this.actT > 30 && !this.sum.secrets.includes('pacifist')) {
        this.sum.secrets.push('pacifist'); h.tickets += 10;
        this.host.emit({ type: 'toast', text: 'Thirty seconds of nothing. The crowd is moved.' }); this.host.sfx('unlock');
      }
      if (!h.overtime) {
        const before = Math.ceil(h.timeLeft);
        h.timeLeft -= dt;
        if (h.timeLeft <= 5 && Math.ceil(h.timeLeft) < before) this.host.sfx('tick', 1 - h.timeLeft / 5);
        if (h.timeLeft <= 0) { h.timeLeft = 0; h.overtime = true; this.overTick = 1.6; this.host.emit({ type: 'overtime' }); this.host.sfx('overtime'); }
      } else {
        this.overT += dt; this.overTick -= dt;
        if (this.overTick <= 0) { this.overTick = Math.max(0.16, 0.8 - this.overT * 0.018); this.throwTomato(); }
      }
    } else if (this.state === 'clearing') {
      this.each(() => { this.hud.dash = 1; });
    }
    this.moveBeasts(dt);
    this.updateShots(dt);
    this.updateWorld(dt);
    for (const r of this.riders) if (this.state === 'act' && !r.p.dead) this.as(r, () => this.collide(dt));
  }

  private movePlayer(dt: number) {
    this.slip = Math.max(0, this.slip - dt);
    if (this.me.steps) this.follow(dt); else this.steer(dt);
    this.endDash(dt);
    this.curb();
  }
  private get floorTurn() { return this.mut('spinning') ? 0.22 : this.spinV; }
  private steer(dt: number) {
    const p = this.p, dashing = p.dashT > 0;
    if (this.want !== null) {
      const d = wrap(this.want - p.angle);
      const t = this.turn * (dashing ? 0.55 : 1) * (this.slip > 0 ? 0.22 : 1);
      const s = clamp(d * 14, -t, t);
      p.angle = wrap(p.angle + clamp(s * dt, -Math.abs(d), Math.abs(d)));
      p.lean += (clamp(s / t, -1, 1) - p.lean) * Math.min(1, dt * 10);
    } else p.lean *= Math.exp(-dt * 8);
    this.roll(dt);
  }
  private roll(dt: number) {
    const p = this.p, sp = this.speed * (p.dashT > 0 ? 2.5 : 1) * (this.slip > 0 ? 1.15 : 1);
    // on ice the wheel points one way for a moment while you go another
    const grip = this.cfg.place === 'lake' ? Math.min(1, dt * (p.dashT > 0 ? 16 : ICE_GRIP)) : 1;
    p.vx += (Math.cos(p.angle) * sp - p.vx) * grip; p.vy += (Math.sin(p.angle) * sp - p.vy) * grip;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.wheel += (sp * dt) / 14;
  }
  private endDash(dt: number) {
    const p = this.p;
    if (p.dashT <= 0) return;
    p.dashT -= dt;
    if (p.dashT > 0) return;
    p.dashT = 0;
    if (this.me.dashCatch.length) {
      const alive = this.me.dashCatch.filter((b) => this.beasts.includes(b));
      this.me.dashCatch = [];
      if (alive.length) this.closeRing(circlePoly(p.x, p.y, 60), 'dashhit', alive);
    }
  }
  private curb() {
    const p = this.p, rx = this.rx - 22, ry = this.ry - 22;
    const k = Math.hypot(p.x / rx, p.y / ry);
    if (k <= 1) return;
    p.x /= k; p.y /= k;
    // glance off the curb: bend the heading along the wall
    const nx = p.x / (rx * rx), ny = p.y / (ry * ry), nl = Math.hypot(nx, ny);
    const push = (p.vx * nx + p.vy * ny) / nl;
    if (push > 0) { p.vx -= (push * nx) / nl; p.vy -= (push * ny) / nl; }
    const dot = (Math.cos(p.angle) * nx + Math.sin(p.angle) * ny) / nl;
    if (dot > 0) {
      const tx = Math.cos(p.angle) - (dot * nx) / nl, ty = Math.sin(p.angle) - (dot * ny) / nl;
      if (Math.hypot(tx, ty) > 0.02) p.angle = Math.atan2(ty, tx);
      else p.angle += 0.3;
    }
  }
  private trail() {
    const p = this.p;
    if (this.extend(this.ribbon, p.x, p.y) && !this.tryClose(this.ribbon, p.x, p.y, false) && this.riders.length > 1) this.tryDuet();
    if (this.has('understudy') && this.extend(this.ghost, -p.x, -p.y)) this.tryClose(this.ghost, -p.x, -p.y, true);
  }

  // ───────────────────────── riders on other computers ─────────────────────────
  /** A step reported by another computer. Each one rides itself, so steering never waits for the network. */
  report(seat: number, st: Step) {
    const r = this.riders[seat];
    if (!r?.steps || r.gone) return;
    if (r.p.dead || r.steps.length > 120) { r.steps.length = 0; r.dashes = st.dash; r.quietT = 0; return; }
    r.steps.push(st);
  }
  private follow(dt: number) {
    const me = this.me, p = this.p, list = me.steps!.splice(0);
    if (!list.length) {
      // between messages, guess. After a longer silence, wait for them, and let nothing hurt them meanwhile
      me.quietT += dt;
      if (me.quietT < 0.2) this.roll(dt); else p.vx = p.vy = 0;
      if (me.quietT > 0.8) p.invuln = Math.max(p.invuln, 0.5);
      return;
    }
    me.quietT = 0;
    for (const st of list) {
      if (p.dead) return;
      if (st.dash > me.dashes) {
        me.dashes = st.dash;
        // their gauge can run a moment ahead of ours
        if (this.hud.dash > 0.6) { this.hud.dash = 1; this.dash(); }
      }
      p.wheel += Math.min(60, dist(p.x, p.y, st.x, st.y)) / 14;
      p.x = st.x; p.y = st.y; p.angle = st.angle; p.lean = st.lean;
      const k = Math.hypot(p.x / (this.rx - 22), p.y / (this.ry - 22));
      if (k > 1) { p.x /= k; p.y /= k; }
      this.trail();
    }
    const sp = this.speed * (p.dashT > 0 ? 2.5 : 1);
    p.vx = Math.cos(p.angle) * sp; p.vy = Math.sin(p.angle) * sp;
  }
  /** The other side of `report`: ride only our own rider, and leave the rest of the show to the host. */
  rideAlong(dt: number) {
    if (this.p.dead) return;
    this.slip = Math.max(0, this.slip - dt);
    this.steer(dt);
    this.p.dashT = Math.max(0, this.p.dashT - dt);
    this.curb();
    if (this.floorTurn) this.turned(this.floorTurn * dt)(this.p);
  }
  /** Turns a point in circle-space, so everything stays on the elliptical stage. */
  private turned(a: number) {
    const c = Math.cos(a), s = Math.sin(a), q = this.rx / this.ry;
    return (o: Pt) => { const y = o.y * q, x = o.x; o.x = x * c - y * s; o.y = (x * s + y * c) / q; };
  }
  private rotateAll(a: number) {
    this.spin += a;
    const rot = this.turned(a);
    for (const o of this.riders) { rot(o.p); o.ribbon.pts.forEach(rot); o.ghost.pts.forEach(rot); }
    this.beasts.forEach(rot);
    this.bananas.forEach(rot); this.holes.forEach(rot);
    for (const e of this.echoes) e.poly.forEach(rot);
    // the stage is an ellipse, so turning it stretches and squeezes the ribbon
    for (const o of this.riders) for (const rb of [o.ribbon, o.ghost]) rb.len = lengthOf(rb.pts);
  }

  private moveBeasts(dt: number) {
    const sp = this.critSpeed, act = this.state === 'act';
    const gone: Beast[] = [];
    this.snipT = Math.max(0, this.snipT - dt);
    for (let i = 0; i < this.beasts.length; i++) {
      const b = this.beasts[i], p = this.nearest(b.x, b.y).p; // everyone reacts to whoever is closest
      b.t += dt; b.stateT += dt; b.near -= dt; b.hold -= dt;
      b.flash = Math.max(0, b.flash - dt * 4); b.squash *= Math.exp(-dt * 7);
      if (b.state === 'enter') {
        const k = Math.min(1, b.stateT / 0.5);
        b.scale = k < 1 ? 1 - Math.pow(1 - k, 3) * Math.cos(k * 5) : 1;
        if (b.stateT > 0.55) { b.state = 'roam'; b.stateT = 0; b.scale = 1; if (this.boss.includes(b)) b.squash = 0.4; }
        if (!b.march) continue;
      }
      const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 1;
      let ax = 0, ay = 0, grip = 5; // target velocity
      if (b.state === 'stun') {
        grip = 3.5;
        if (b.stateT > (this.boss.includes(b) ? 1.1 : 1.3)) { b.state = 'roam'; b.stateT = 0; }
      } else if (b.dance !== undefined) {
        const a = b.dance + this.floor.a, r = DANCE_R + Math.sin(this.time * 5) * 7;
        ax = (this.floor.x + Math.cos(a) * r - b.x) * 5; ay = (this.floor.y + Math.sin(a) * r - b.y) * 5; grip = 12;
        const v = Math.hypot(ax, ay); if (v > 190) { ax *= 190 / v; ay *= 190 / v; }
        b.squash = Math.max(b.squash, Math.sin(this.time * 10 + (Math.round((b.dance / TAU) * 12) % 2) * Math.PI) * 0.16);
      } else if (b.march) {
        ax = b.march.x * 175 * sp; ay = b.march.y * 175 * sp; b.march.t -= dt;
        const far = b.march.x ? b.x * b.march.x > this.rx - 70 : b.y * b.march.y > this.ry - 70;
        if (far || b.march.t <= 0) b.march = null;
      } else if (!this.boss.includes(b)) switch (b.kind) {
        case 'honk': case 'wild': {
          const w = Math.sin(b.t * 1.7 + b.seed * 9) * 0.7;
          const a = Math.atan2(dy, dx) + w; const v = 66 * sp;
          ax = Math.cos(a) * v; ay = Math.sin(a) * v;
          break;
        }
        case 'seal': {
          const v = 122 * sp; grip = 2.5;
          if (b.hold <= 0) { b.hold = 2.5 + this.rs() * 2; b.face += (this.rs() - 0.5) * 1.2; }
          ax = Math.cos(b.face) * v; ay = Math.sin(b.face) * v;
          break;
        }
        case 'rabbit': {
          const scared = d < 165;
          if (b.hold <= 0) {
            b.hold = scared ? 0.42 : 0.7 + this.rs() * 0.7;
            b.face = scared ? Math.atan2(-dy, -dx) + (this.rs() - 0.5) * 1.6 : this.rs() * TAU;
            const e = Math.hypot(b.x / this.rx, b.y / this.ry);
            if (e > 0.78) b.face = Math.atan2(-b.y, -b.x) + (this.rs() - 0.5);
            const v = (scared ? 330 : 190) * sp;
            b.vx = Math.cos(b.face) * v; b.vy = Math.sin(b.face) * v; b.stateT = 0;
          }
          break;
        }
        case 'mime':
          ax = -p.vx * 0.3 * sp + Math.sin(b.t + b.seed * 7) * 15; ay = -p.vy * 0.3 * sp + Math.cos(b.t * 0.8 + b.seed * 7) * 15;
          break;
        case 'bear':
          if (b.state === 'tell') { if (b.stateT > 0.75) { b.state = 'charge'; b.stateT = 0; b.vx = Math.cos(b.face) * 430 * sp; b.vy = Math.sin(b.face) * 430 * sp; } }
          else if (b.state === 'charge') { grip = 0; if (b.stateT > 0.65) { b.state = 'roam'; b.stateT = 0; b.hold = 2.5 + this.rs() * 2; } }
          else {
            const a = b.face + Math.sin(b.t * 0.7) * 0.8;
            ax = Math.cos(a) * 48 * sp; ay = Math.sin(a) * 48 * sp;
            if (b.hold <= 0 && act && d < 420) { b.state = 'tell'; b.stateT = 0; b.face = Math.atan2(dy + p.vy * 0.25, dx + p.vx * 0.25); this.host.sfx('growl', 0.4); }
            else if (b.hold <= 0) { b.hold = 1.5; b.face = this.rs() * TAU; }
          }
          break;
        case 'snip': {
          if (this.snipT > 0) { // nothing to cut yet, so potter about
            const a = b.face + Math.sin(b.t * 1.3 + b.seed * 6) * 0.9;
            ax = Math.cos(a) * 50 * sp; ay = Math.sin(a) * 50 * sp;
            break;
          }
          let tx = p.x, ty = p.y, bd = 1e9;
          for (const { ribbon: { pts: rib } } of this.riders) for (let [j, end] = snippable(rib); j < end; j += 4) { const e = dist(rib[j].x, rib[j].y, b.x, b.y); if (e < bd) { bd = e; tx = rib[j].x; ty = rib[j].y; } }
          const a = Math.atan2(ty - b.y, tx - b.x); const v = 92 * sp;
          b.face = a; ax = Math.cos(a) * v; ay = Math.sin(a) * v;
          break;
        }
        case 'bomb': {
          ax = Math.cos(b.face + b.t * 0.6) * 38; ay = Math.sin(b.face + b.t * 0.6) * 38;
          if (b.t > FUSE && act) { gone.push(b); this.blow(b); }
          break;
        }
        case 'goose': {
          const a = Math.atan2(-dy, -dx) + Math.sin(b.t * 3) * 0.7;
          const v = (d < 260 ? 235 : 90) * Math.min(1.2, sp);
          const e = Math.hypot(b.x / this.rx, b.y / this.ry);
          const c = Math.atan2(-b.y, -b.x), k = clamp((e - 0.6) * 3, 0, 1);
          ax = (Math.cos(a) * (1 - k) + Math.cos(c + 0.9) * k) * v; ay = (Math.sin(a) * (1 - k) + Math.sin(c + 0.9) * k) * v;
          if (b.t > 12) { gone.push(b); this.host.puff(b.x, b.y); this.host.sfx('goose'); this.host.text(b.x, b.y - 40, 'It left.'); }
          break;
        }
        case 'wisp': {
          const to = this.errand?.prey(b);
          const a = to ? Math.atan2(to.y - b.y, to.x - b.x) + Math.sin(b.t * 2.3 + b.seed * 6) * 0.5 : b.face + Math.sin(b.t * 0.9) * 1.2;
          const v = (to && dist(to.x, to.y, b.x, b.y) < 26 ? 0 : 72) * sp;
          ax = Math.cos(a) * v; ay = Math.sin(a) * v;
          break;
        }
        case 'partyLion':
          if (b.state === 'tell') { if (b.stateT > 0.7) { b.state = 'charge'; b.stateT = 0; b.vx = Math.cos(b.face) * 460 * sp; b.vy = Math.sin(b.face) * 460 * sp; } }
          else if (b.state === 'charge') { grip = 0; if (b.stateT > POUNCE) { b.state = 'roam'; b.stateT = 0; b.squash = 0.4; b.hold = 2.2 + this.rs() * 1.5; } }
          else if (b.t > LION_STAY) { gone.push(b); this.host.puff(b.x, b.y); this.host.sfx('honk'); this.host.text(b.x, b.y - 60, 'It had other parties.'); }
          else {
            // dances round the player, then pounces
            const a = Math.atan2(dy, dx) + (d < 240 ? 1.5 : 0.5) * Math.sin(b.t * 2.1 + b.seed * 6), v = 78 * sp;
            ax = Math.cos(a) * v; ay = Math.sin(a) * v; b.face = Math.atan2(dy, dx);
            if (b.hold <= 0 && act && d < 440) { b.state = 'tell'; b.stateT = 0; b.face = Math.atan2(dy + p.vy * 0.3, dx + p.vx * 0.3); this.host.sfx('honk', 0.6); }
          }
          break;
      } else { ax = b.vx; ay = b.vy; }
      if (this.p.char === 'pigeons' && !this.boss.includes(b) && b.state === 'roam' && !b.march) { ax += (dx / d) * 45; ay += (dy / d) * 45; }

      if (grip) { const k = Math.min(1, dt * grip); b.vx += (ax - b.vx) * k; b.vy += (ay - b.vy) * k; }
      for (const o of this.holes) {
        const hx = o.x - b.x, hy = o.y - b.y, hd = Math.hypot(hx, hy) || 1;
        if (hd < 330 && !this.boss.includes(b)) { const f = (1 - hd / 330) * 260 + 60; b.x += (hx / hd) * Math.min(hd, f * dt); b.y += (hy / hd) * Math.min(hd, f * dt); }
      }
      // soft separation
      for (let j = i + 1; j < this.beasts.length; j++) {
        const o = this.beasts[j], sx = b.x - o.x, sy = b.y - o.y, m = (b.r + o.r) * 0.78;
        const q = sx * sx + sy * sy;
        if (q < m * m && q > 0.01) {
          const l = Math.sqrt(q), push = ((m - l) / l) * 0.5 * Math.min(1, dt * 9);
          const bb = this.boss.includes(b), ob = this.boss.includes(o);
          if (!bb) { b.x += sx * push; b.y += sy * push; }
          if (!ob) { o.x -= sx * push; o.y -= sy * push; }
        }
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (!(b.march && b.state === 'enter')) {
        const m = b.r + 6, k = Math.hypot(b.x / (this.rx - m), b.y / (this.ry - m));
        const entering = b.march && (b.march.x ? b.x * b.march.x < 0 : b.y * b.march.y < 0);
        if (k > 1 && !entering) {
          b.x /= k; b.y /= k;
          let nx = b.x / (this.rx * this.rx), ny = b.y / (this.ry * this.ry); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
          const dot = b.vx * nx + b.vy * ny;
          if (dot > 0) { b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny; b.face = Math.atan2(b.vy, b.vx); if (b.kind === 'seal') b.squash = 0.3; }
        }
      }
      // ribbon interactions
      for (const o of this.riders) {
        const rib = o.ribbon.pts, wall = o.p.char === 'marcel' && !o.p.dead, stat = o.lv.staticRibbon;
        if (rib.length <= 8 || b.state === 'enter' || !(b.kind === 'snip' || wall || stat)) continue;
        if (b.kind === 'snip' && this.snipT > 0) continue;
        const [from, to] = b.kind === 'snip' ? snippable(rib) : [1, rib.length - 4];
        for (let j = from; j < to; j++) {
          const reach = b.kind === 'snip' ? 15 : b.r * 0.6;
          if (Math.abs(rib[j].x - b.x) > reach + 30 || Math.abs(rib[j].y - b.y) > reach + 30) continue;
          if (distToSeg(b.x, b.y, rib[j - 1], rib[j]) > reach) continue;
          if (b.kind === 'snip') {
            if (b.state === 'stun') break;
            this.snipT = SNIP_REST;
            const off = rib.splice(0, j); this.as(o, () => this.host.cut(off)); this.host.sfx('snip');
            this.host.text(b.x, b.y - 40, 'Snip!');
            let l = 0; for (let q = 1; q < off.length; q++) l += dist(off[q].x, off[q].y, off[q - 1].x, off[q - 1].y);
            l += dist(off[off.length - 1].x, off[off.length - 1].y, rib[0].x, rib[0].y);
            o.ribbon.len = Math.max(0, o.ribbon.len - l); o.ribbon.cut += l;
            b.state = 'stun'; b.stateT = 0.2; b.squash = 0.3;
          } else if (!this.boss.includes(b)) {
            if (stat && b.state !== 'stun' && b.near < -0.6) { b.state = 'stun'; b.stateT = -0.4; b.flash = 1; b.near = 0; }
            if (wall) {
              const a = rib[j - 1], c = rib[j]; let nx = -(c.y - a.y), ny = c.x - a.x; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
              const side = (b.x - a.x) * nx + (b.y - a.y) * ny >= 0 ? 1 : -1;
              const v = (b.vx * nx + b.vy * ny) * side;
              if (v < 0) { b.vx -= 1.8 * v * nx * side; b.vy -= 1.8 * v * ny * side; b.face = Math.atan2(b.vy, b.vx); }
              b.x += nx * side * 2.5; b.y += ny * side * 2.5;
            }
          }
          break;
        }
      }
    }
    if (gone.length) this.beasts = this.beasts.filter((b) => !gone.includes(b));
  }
  private blow(b: Beast) {
    this.host.boom(b.x, b.y, 135, false); this.host.sfx('boom');
    this.each(() => { if (dist(b.x, b.y, this.p.x, this.p.y) < 130) this.hurt('Stood next to a bomb. It did bomb things.', b.x, b.y); });
    for (const o of this.beasts) if (o !== b && !this.boss.includes(o) && dist(o.x, o.y, b.x, b.y) < 150) {
      const a = Math.atan2(o.y - b.y, o.x - b.x); o.vx = Math.cos(a) * 500; o.vy = Math.sin(a) * 500; o.state = 'stun'; o.stateT = 0; o.march = null; o.dance = undefined;
    }
  }

  private updateBoss(dt: number) {
    const p = this.p, rage = this.hud.actScore / this.hud.quota;
    this.bossTick -= dt;
    const b = this.boss[0];
    if (this.bossType === 'twins') {
      const [a, c] = this.boss;
      // the twins swing together, then storm apart
      const cyc = (this.actT * (1 + rage * 0.3)) % 8.5;
      const sep = cyc < 5 ? 58 : cyc < 5.8 ? 58 + (cyc - 5) * 330 : cyc < 7.7 ? 322 : 322 - (cyc - 7.7) * 330;
      const mx = Math.sin(this.actT * 0.42) * this.rx * 0.42, my = Math.sin(this.actT * 0.61 + 1) * this.ry * 0.36;
      const ang = this.actT * 0.9;
      [a, c].forEach((q, i) => {
        if (q.state === 'enter') return;
        const s = i ? 1 : -1;
        const t = this.inside(mx + Math.cos(ang) * sep * s, my + Math.sin(ang) * sep * s, 70);
        const k = q.state === 'stun' ? 0.25 : 2.3;
        q.vx = clamp((t.x - q.x) * k, -330, 330); q.vy = clamp((t.y - q.y) * k, -330, 330);
        if (q.state !== 'stun') q.state = cyc > 4.3 && cyc < 5 ? 'tell' : cyc >= 5 && cyc < 7.7 ? 'charge' : 'roam';
      });
      if (this.bossTick <= 0) {
        this.bossTick = 2.6 - rage;
        for (const q of this.boss) this.shoot('cannon', ...this.lead(0.8), 1.1, 62, { x: q.x, y: q.y });
      }
      return;
    }
    if (b.state === 'enter' || b.state === 'stun') return;
    const dx = p.x - b.x, dy = p.y - b.y, ang = Math.atan2(dy, dx);
    if (this.bossType === 'bertha') {
      if (b.state === 'tell') {
        b.vx *= 0.9; b.vy *= 0.9;
        if (b.stateT > 0.85) {
          if (this.bossPhase % 2) { b.state = 'charge'; b.stateT = 0; b.face = ang; b.vx = Math.cos(ang) * 430; b.vy = Math.sin(ang) * 430; this.host.sfx('growl', 1); }
          else {
            for (let i = 0; i < (rage > 0.5 ? 2 : 1); i++) this.waves.push({ x: b.x, y: b.y, r: 40 - i * 130, max: 520, hit: 0 });
            b.state = 'roam'; b.stateT = 0; b.squash = 0.6; this.host.sfx('boom', 0.7); this.host.boom(b.x, b.y, 60, false);
          }
          this.bossPhase++; this.bossTick = 3.4 - rage * 1.2;
        }
      } else if (b.state === 'charge') {
        if (b.stateT > 0.95) { b.state = 'roam'; b.stateT = 0; }
      } else {
        b.face = ang; const v = 58 + rage * 35;
        b.vx += (Math.cos(ang) * v - b.vx) * Math.min(1, dt * 3); b.vy += (Math.sin(ang) * v - b.vy) * Math.min(1, dt * 3);
        if (this.bossTick <= 0) { b.state = 'tell'; b.stateT = 0; this.host.sfx('growl', 0.8); }
      }
    } else {
      // the Critic drifts about and files notes
      const tx = Math.sin(this.actT * 0.5) * this.rx * 0.55, ty = Math.cos(this.actT * 0.37) * this.ry * 0.5;
      b.vx = clamp((tx - b.x) * 1.4, -170, 170); b.vy = clamp((ty - b.y) * 1.4, -170, 170); b.face = ang;
      if (b.state === 'tell') {
        b.vx *= 0.2; b.vy *= 0.2;
        if (b.stateT > 0.6) {
          b.state = 'roam'; b.stateT = 0; b.squash = -0.3;
          const n = 3 + Math.floor(rage * 4);
          if (this.bossPhase % 3 === 2) for (let i = 0; i < 10; i++) { const q = this.inside(b.x + Math.cos((i / 10) * TAU) * 210, b.y + Math.sin((i / 10) * TAU) * 210, 10); this.shoot('ink', q.x, q.y, 0.95, 46, b); }
          else for (let i = 0; i < n; i++) this.shoot('ink', ...this.lead(0.3 + i * 0.3, 60), 0.8 + i * 0.16, 48, b);
          this.bossPhase++; this.bossTick = 2.4 - rage * 0.9; this.host.sfx('splat', 0.4);
          if (this.bossPhase % 3 === 0 && this.beasts.filter((q) => q.kind === 'snip').length < 2) { const q = this.spot(); this.beasts.push(this.make('snip', q.x, q.y)); }
        }
      } else if (this.bossTick <= 0) { b.state = 'tell'; b.stateT = 0; }
    }
  }
  private lead(t: number, j = 90): [number, number] {
    const q = this.inside(this.p.x + this.p.vx * t + (this.rs() - 0.5) * j, this.p.y + this.p.vy * t + (this.rs() - 0.5) * j, 10);
    return [q.x, q.y];
  }

  private updateShots(dt: number) {
    // a landing shot can end the act and clear this.shots, so walk a copy
    for (const s of [...this.shots]) {
      s.t += dt;
      if (s.t < s.dur) continue;
      const i = this.shots.indexOf(s);
      if (i < 0) return;
      this.shots.splice(i, 1);
      this.host.splat(s.x, s.y, s.type);
      this.host.sfx(s.type === 'cannon' ? 'boom' : s.type === 'rocket' ? 'firework' : 'splat', 0.5);
      if (s.type !== 'rocket') this.each(() => {
        if (dist(s.x, s.y, this.p.x, this.p.y) < s.r + 4) this.hurt({ cannon: 'Tried to catch a cannonball.', tomato: LATE[this.cfg.place ?? 'top'], ink: 'Got a scathing write-up.', rocket: '' }[s.type], s.x, s.y);
      });
      if (s.type === 'cannon' || s.type === 'rocket') for (const b of this.beasts) if (!this.boss.includes(b) && dist(b.x, b.y, s.x, s.y) < s.r) { b.state = 'stun'; b.stateT = s.type === 'rocket' ? -0.9 : 0; b.squash = 0.6; b.march = null; b.dance = undefined; }
    }
  }

  private updateWorld(dt: number) {
    for (const w of this.waves) {
      w.r += 340 * dt;
      this.each(() => {
        const p = this.p, bit = 1 << this.me.seat;
        if (!(w.hit & bit) && w.r > 0 && Math.abs(dist(p.x, p.y, w.x, w.y) - w.r) < 14 && (p.invuln > 0 || this.hurt('Stood under an elephant, briefly.', w.x, w.y))) w.hit |= bit;
      });
    }
    this.waves = this.waves.filter((w) => w.r < w.max);
    for (const o of this.holes) o.t += dt;
    this.holes = this.holes.filter((o) => o.t < o.dur);
    for (const e of [...this.echoes]) if ((e.t -= dt) <= 0) { this.echoes.splice(this.echoes.indexOf(e), 1); if (this.state === 'act') this.as(e.by, () => this.closeRing(e.poly, 'echo')); }

    for (const b of this.balloons) {
      if (b.t < 0) continue;
      b.t += dt; b.y += b.vy * dt; b.x += Math.sin(b.t * 1.5 + b.c) * 22 * dt;
      if (this.riding.some(({ p }) => dist(b.x, b.y, p.x, p.y - 20) < 44)) { b.t = -99; this.hud.tickets++; this.host.pop(b.x, b.y, 1); this.host.sfx('pop'); this.host.sfx('ticket'); }
    }
    this.balloons = this.balloons.filter((b) => b.t >= 0 && b.y > -this.ry * 1.5);

    for (const n of [...this.bananas]) {
      n.t += dt;
      if (n.t < 0.4) continue;
      const slipped = this.riding.find(({ p }) => dist(n.x, n.y, p.x, p.y) < 26 && p.dashT <= 0);
      if (slipped) {
        this.bananas.splice(this.bananas.indexOf(n), 1);
        this.as(slipped, () => {
          const p = this.p;
          this.slip = 0.85; this.turnBy((Math.random() < 0.5 ? -1 : 1) * 0.7); p.squash = 0.4;
          this.host.sfx('squeak'); this.host.text(p.x, p.y - 90, 'Whoops');
        });
        continue;
      }
      for (const b of this.beasts) if (!this.boss.includes(b) && b.state !== 'enter' && dist(n.x, n.y, b.x, b.y) < b.r) {
        this.bananas.splice(this.bananas.indexOf(n), 1); b.state = 'stun'; b.stateT = -0.8; b.squash = 0.5; b.march = null; b.dance = undefined; this.host.sfx('squeak', 0.5); break;
      }
    }

    // confetti darts
    for (const d of [...this.darts]) {
      d.t += dt;
      if (!d.target || !this.beasts.includes(d.target)) {
        d.target = null; let bd = 1e9;
        for (const b of this.beasts) if (!b.marked && b.state !== 'enter' && b.kind !== 'bomb' && !this.boss.includes(b)) { const q = dist(b.x, b.y, d.x, d.y); if (q < bd) { bd = q; d.target = b; } }
        if (d.target) d.target.marked = true;
      }
      if (d.target) { const a = Math.atan2(d.target.y - d.y, d.target.x - d.x); d.a += clamp(wrap(a - d.a), -9 * dt * (1 + d.t * 2), 9 * dt * (1 + d.t * 2)); }
      d.x += Math.cos(d.a) * 560 * dt; d.y += Math.sin(d.a) * 560 * dt;
      if (d.target && dist(d.x, d.y, d.target.x, d.target.y) < d.target.r) {
        const b = d.target; this.darts.splice(this.darts.indexOf(d), 1);
        const v = this.as(d.by, () => Math.round(this.chipsFor(b) * 3 * (1 + 0.1 * Math.min(20, Math.max(0, this.hud.combo - 1)))));
        this.hud.score += v; if (!this.boss.length && !this.errand) this.hud.actScore += v;
        this.host.text(b.x, b.y - 30, `+${v}`); this.host.sfx('catch', 2);
        this.remove([b], b.x, b.y);
        if (!this.errand && this.state === 'act' && this.hud.actScore >= this.hud.quota) { this.finishAct(); return; }
      } else if (d.t > 2.2) { if (d.target) d.target.marked = false; this.darts.splice(this.darts.indexOf(d), 1); }
    }
  }

  private collide(_dt: number) {
    const p = this.p;
    let closest = 999;
    for (const b of this.beasts) {
      if (b.state === 'enter' || b.kind === 'goose') continue;
      const d = dist(b.x, b.y, p.x, p.y), hitR = b.r * 0.62 + 11;
      closest = Math.min(closest, d - hitR);
      if (d < hitR) {
        if (p.dashT > 0) {
          if (this.has('excuseMe') && !this.boss.includes(b) && !this.me.brushed.includes(b)) {
            this.me.brushed.push(b); b.rattled = true; b.flash = 1; b.near = 1.6;
            this.nearMiss();
            this.host.text(p.x, p.y - 88, 'Excuse me!');
          }
          if (this.p.char === 'fuse' && !this.boss.includes(b) && !this.me.dashCatch.includes(b)) { this.me.dashCatch.push(b); b.flash = 1; b.state = 'stun'; b.stateT = 0; b.squash = 0.5; this.host.sfx('catch', this.me.dashCatch.length); }
          continue;
        }
        if (b.state === 'stun' && !this.boss.includes(b)) continue; // dizzy critters are harmless
        if (this.hurt(this.blame(b.kind), b.x, b.y)) return;
      } else if (d < hitR + 15 && b.near <= 0 && p.invuln <= 0 && b.state !== 'stun') {
        b.near = 1.6; this.nearMiss(); this.hud.dash = Math.min(1, this.hud.dash + 0.12);
        this.host.text(p.x, p.y - 88, 'Close!');
      }
    }
    if (p.hats === 1 && closest < 30 && this.me.lastGasp > 6) { this.me.lastGasp = 0; this.host.sfx('gasp', 0.5); }
    this.me.lastGasp += _dt;
  }
  private nearMiss() {
    this.sum.closeCalls++;
    this.me.shaves = Math.min(SHAVES, this.me.shaves + 1); this.me.nerve = Math.min(NERVES, this.me.nerve + 1);
    this.retally();
  }
  private blame(k: CritterKind): string {
    return {
      honk: 'Accepted the hug.', seal: 'Rear-ended by a seal.', rabbit: 'Lost a fight with a rabbit.', mime: 'Walked into something. Nobody knows what.',
      bear: 'Ignored the pawing. Bears do that for a reason.', wild: 'Joked to death.', snip: 'Pinched.', bomb: 'Picked up the bomb.', goose: '', wisp: 'Walked through a ghost. It walked back.', partyLion: 'Flattened by a pink lion. The papers will never print it.',
      bertha: 'Eleven tons. One of you moved.', twinA: 'Caught in a family argument.', twinB: 'Caught in a family argument.', critic: 'Panned.',
    }[k];
  }
}
