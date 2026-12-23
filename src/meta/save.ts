import { useSyncExternalStore } from 'react';
import type { CharacterId, CritterKind, HandId, Held, HeldId, PlaceId, PropId, RibbonId, RunSave, RunSummary, Settings } from '../types';
import { BILLINGS, CHARACTERS, CHARACTER_IDS, CRITTERS, FAME_CAP, HANDS, HELD, HELD_IDS, PARADE_CAP, PLACES, MUTATORS, PROPS, PROP_IDS, RIBBONS, RIBBON_IDS, SPECIES } from '../content';
import { FEATS, FEAT_BY_ID, type Feat, type Lifetime } from './feats';
import type { Look, LookSlot } from '../types';
import { LOOKS, LOOK_SLOTS, PLAIN } from '../content';
import { validName } from './names';

const KEY = 'ringleader.save';
const VERSION = 1;

export interface DailyRecord { score: number; act: number; won: boolean; tries: number }
/** What you have managed in a world other than the Big Top. */
export interface PlaceRecord { score: number; night: number; won: boolean; tries: number }
export interface RunLog { place?: PlaceId; score: number; act: number; won: boolean; char: CharacterId; billing: number; daily: string | null; cause: string; at: number }
export interface Save {
  v: number;
  tickets: number;
  chars: CharacterId[]; ribbons: RibbonId[];
  char: CharacterId; ribbon: RibbonId; billing: number;
  maxBilling: number;
  /** Cosmetics paid for with tickets. Ones that come with a feat are not listed: having the feat is having the item. */
  wardrobe: Record<LookSlot, string[]>;
  look: Look;
  /** held items won from crates → level, from 1. Key present = owned */
  items: Partial<Record<HeldId, number>>;
  /** the one being carried */
  held: HeldId | null;
  /** crates opened, ever */
  crates: number;
  life: Lifetime;
  best: { score: number[]; act: number; combo: number; biggest: number; hand: { hand: HandId; total: number } | null };
  /** key present = discovered. Props count how often they were picked, so 0 means seen but snubbed. */
  found: { hands: Partial<Record<HandId, number>>; props: Partial<Record<PropId, number>>; critters: Partial<Record<CritterKind, number>> };
  /** feat id → when it was earned */
  feats: Record<string, number>;
  daily: Record<string, DailyRecord>;
  places: Partial<Record<PlaceId, PlaceRecord>>;
  /** where shows with friends are put on. Null = the Big Top */
  crewPlace: PlaceId | null;
  runs: RunLog[];
  settings: Settings;
  seenTutorial: boolean;
  /** Signed up for the leaderboard. The key is what lets this career, and no other, change its scores there. */
  rider: { key: string; name: string } | null;
}

export const DEFAULT_SETTINGS: Settings = {
  music: 0.6, sfx: 0.8, shake: true, reducedFx: false,
  bindings: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', dash: 'Space', pause: 'Escape' },
};

const prefersReduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function freshSave(): Save {
  const calm = prefersReduced();
  return {
    v: VERSION, tickets: 0, chars: ['barnaby'], ribbons: ['classic'], char: 'barnaby', ribbon: 'classic', billing: 0, maxBilling: 0,
    wardrobe: { hat: [], coat: [], wheel: [] }, look: { ...PLAIN },
    items: {}, held: null, crates: 0,
    life: { runs: 0, wins: 0, time: 0, loops: 0, perfects: 0, score: 0, tickets: 0, hatsLost: 0, closeCalls: 0, hands: {}, caught: {}, bosses: {}, chars: {}, dailies: 0, knocks: 0 },
    best: { score: BILLINGS.map(() => 0), act: 0, combo: 0, biggest: 0, hand: null },
    found: { hands: {}, props: {}, critters: {} },
    feats: {}, daily: {}, places: {}, crewPlace: null, runs: [],
    settings: { ...DEFAULT_SETTINGS, shake: !calm, reducedFx: calm, bindings: { ...DEFAULT_SETTINGS.bindings } },
    seenTutorial: false, rider: null,
  };
}

// ---- parsing: trust nothing that comes out of localStorage ----
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown, d = 0, lo = 0, hi = Infinity) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const has = (o: object, k: unknown): boolean => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const counts = <K extends string>(v: unknown, known: Record<K, unknown>) =>
  Object.fromEntries(Object.entries(obj(v)).filter(([k, n]) => has(known, k) && typeof n === 'number' && n >= 0)) as Partial<Record<K, number>>;

function parseHand(v: unknown): { hand: HandId; total: number } | null {
  const h = obj(v);
  return has(HANDS, h.hand) ? { hand: h.hand as HandId, total: num(h.total) } : null;
}

/** Anything unknown falls back to the plain version. */
export function parseLook(v: unknown): Look {
  const o = obj(v);
  return Object.fromEntries(LOOK_SLOTS.map((k) => [k, has(LOOKS[k], o[k]) ? o[k] : PLAIN[k]])) as unknown as Look;
}

export function ownsLook(s: Pick<Save, 'wardrobe' | 'feats'>, slot: LookSlot, id: string): boolean {
  const u = LOOKS[slot][id].unlock;
  return u.type === 'free' || (u.type === 'feat' ? !!s.feats[u.feat] : s.wardrobe[slot].includes(id));
}

/** A level the item really has. */
const level = (id: HeldId, v: unknown) => Math.floor(num(v, 1, 1, HELD[id].levels.length));
/** Null for anything that is not a held item. */
export function parseHeld(v: unknown): Held | null {
  const h = obj(v) as Partial<Held>;
  return has(HELD, h.id) ? { id: h.id!, level: level(h.id!, h.level) } : null;
}

function parseRider(v: unknown): Save['rider'] {
  const { key, name } = obj(v);
  return typeof key === 'string' && /^[0-9a-f]{32}$/.test(key) && validName(name) ? { key, name } : null;
}

export function parseSave(raw: string | null): Save {
  const d = freshSave();
  if (!raw) return d;
  let s: Obj;
  try { s = obj(JSON.parse(raw)); } catch { return d; }
  // Future versions migrate `s` here, oldest first, before the fields below are read.
  const life = obj(s.life), best = obj(s.best), found = obj(s.found), set = obj(s.settings), bind = obj(set.bindings);
  const chars = CHARACTER_IDS.filter((c) => c === 'barnaby' || arr(s.chars).includes(c));
  const ribbons = RIBBON_IDS.filter((r) => r === 'classic' || arr(s.ribbons).includes(r));
  const maxBilling = Math.floor(num(s.maxBilling, 0, 0, BILLINGS.length - 1));
  const bindings = { ...d.settings.bindings };
  for (const k of Object.keys(bindings) as (keyof typeof bindings)[]) if (typeof bind[k] === 'string' && bind[k]) bindings[k] = bind[k] as string;
  if (new Set(Object.values(bindings)).size < 6) Object.assign(bindings, DEFAULT_SETTINGS.bindings);
  const items = Object.fromEntries(HELD_IDS.filter((id) => has(obj(s.items), id)).map((id) => [id, level(id, obj(s.items)[id])])) as Save['items'];
  const n = (k: keyof Lifetime) => num(life[k]);
  const feats = counts(s.feats, FEAT_BY_ID) as Record<string, number>;
  const closet = obj(s.wardrobe), look = parseLook(s.look);
  const wardrobe = Object.fromEntries(LOOK_SLOTS.map((k) => [k, Object.keys(LOOKS[k]).filter((id) => arr(closet[k]).includes(id))])) as Save['wardrobe'];
  for (const k of LOOK_SLOTS) if (!ownsLook({ wardrobe, feats }, k, look[k])) Object.assign(look, { [k]: PLAIN[k] });
  return {
    v: VERSION, tickets: Math.floor(num(s.tickets)), chars, ribbons, maxBilling, wardrobe, look,
    char: chars.includes(s.char as CharacterId) ? (s.char as CharacterId) : 'barnaby',
    ribbon: ribbons.includes(s.ribbon as RibbonId) ? (s.ribbon as RibbonId) : 'classic',
    billing: Math.floor(num(s.billing, 0, 0, maxBilling)),
    items, held: has(items, s.held) ? (s.held as HeldId) : null, crates: Math.floor(num(s.crates)),
    life: {
      runs: n('runs'), wins: n('wins'), time: n('time'), loops: n('loops'), perfects: n('perfects'), score: n('score'), tickets: n('tickets'),
      hatsLost: n('hatsLost'), closeCalls: n('closeCalls'), dailies: n('dailies'), knocks: n('knocks'),
      hands: counts(life.hands, HANDS), caught: counts(life.caught, CRITTERS), bosses: counts(life.bosses, CRITTERS), chars: counts(life.chars, CHARACTERS),
    },
    best: { score: BILLINGS.map((_, i) => num(arr(best.score)[i])), act: num(best.act), combo: num(best.combo), biggest: num(best.biggest), hand: parseHand(best.hand) },
    found: { hands: counts(found.hands, HANDS), props: counts(found.props, PROPS), critters: counts(found.critters, CRITTERS) },
    feats,
    daily: Object.fromEntries(Object.entries(obj(s.daily)).filter(([k]) => /^\d{4}-\d\d-\d\d$/.test(k)).map(([k, v]) => {
      const r = obj(v);
      return [k, { score: num(r.score), act: num(r.act, 1), won: bool(r.won, false), tries: num(r.tries, 1) }];
    })),
    places: Object.fromEntries(Object.entries(obj(s.places)).filter(([k]) => has(PLACES, k)).map(([k, v]) => {
      const r = obj(v);
      return [k, { score: num(r.score), night: num(r.night, 1), won: bool(r.won, false), tries: num(r.tries, 1) }];
    })),
    crewPlace: has(PLACES, s.crewPlace) ? (s.crewPlace as PlaceId) : null,
    runs: arr(s.runs).map(obj).filter((r) => has(CHARACTERS, r.char)).slice(0, 10).map((r) => ({
      ...(has(PLACES, r.place) && { place: r.place as PlaceId }),
      score: num(r.score), act: num(r.act, 1), won: bool(r.won, false), char: r.char as CharacterId, billing: Math.floor(num(r.billing, 0, 0, BILLINGS.length - 1)),
      daily: typeof r.daily === 'string' ? r.daily : null, cause: typeof r.cause === 'string' ? r.cause : '', at: num(r.at),
    })),
    settings: { music: num(set.music, d.settings.music, 0, 1), sfx: num(set.sfx, d.settings.sfx, 0, 1), shake: bool(set.shake, d.settings.shake), reducedFx: bool(set.reducedFx, d.settings.reducedFx), bindings },
    seenTutorial: bool(s.seenTutorial, false), rider: parseRider(s.rider),
  };
}

// ---- store ----
let current: Save = (() => { try { return parseSave(localStorage.getItem(KEY)); } catch { return freshSave(); } })();
const subs = new Set<() => void>();
export const getSave = () => current;
export function setSave(next: Save | ((s: Save) => Save)): Save {
  current = typeof next === 'function' ? next(current) : next;
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* private mode or full: play on from memory */ }
  subs.forEach((f) => f());
  return current;
}
export const useSave = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, getSave);
/** Wipes progress but keeps settings: nobody wants to rebind keys as punishment.
 *  The leaderboard name stays too, or its scores could never be taken down. */
export const resetSave = () => { saveRun(null); return setSave((s) => ({ ...freshSave(), settings: s.settings, rider: s.rider })); };

// ---- the run in progress ----
const RUN_KEY = 'ringleader.run';
export function saveRun(run: RunSave | null) {
  try { if (run) localStorage.setItem(RUN_KEY, JSON.stringify(run)); else localStorage.removeItem(RUN_KEY); } catch { /* no storage, no continue */ }
}
/** Returns null for anything that could not be played. Names this version does not know are dropped. */
export function parseRun(raw: string | null): RunSave | null {
  try {
    const r = JSON.parse(raw ?? 'null') as RunSave | null;
    if (!r || r.v !== 1 || !has(CHARACTERS, r.cfg?.char) || !has(RIBBONS, r.cfg?.ribbon) || !Array.isArray(r.cfg.pool) || !Array.isArray(r.cfg.mutators) || (r.cfg.place != null && !has(PLACES, r.cfg.place))) return null;
    if (!Array.isArray(r.props) || !r.props.every((p) => has(PROPS, p)) || !r.sum || ![r.act, r.score, r.hats, r.maxHats, r.tickets, r.rerolls, r.time].every(Number.isFinite) || r.act < 1 || r.hats < 1) return null;
    const fame = (r.fame ?? {}) as Record<string, unknown>;
    const props = (v: unknown) => arr(v).filter((p) => has(PROPS, p)) as PropId[];
    return {
      ...r,
      fame: Object.fromEntries(SPECIES.map((s) => [s, num(fame[s], 0, 0, FAME_CAP)])), parades: num(r.parades, 0, 0, PARADE_CAP),
      cfg: {
        ...r.cfg, pool: props(r.cfg.pool), startProps: props(r.cfg.startProps), mutators: r.cfg.mutators.filter((m) => has(MUTATORS, m)),
        billing: Math.floor(num(r.cfg.billing, 0, 0, BILLINGS.length - 1)), seed: num(r.cfg.seed),
        look: parseLook(r.cfg.look),
        held: parseHeld(r.cfg.held),
      },
    };
  } catch { return null; }
}
export function loadRun(): RunSave | null {
  try { return parseRun(localStorage.getItem(RUN_KEY)); } catch { return null; }
}

// ---- moving a career between browsers ----
const CODE = 'RING1-';
export const canStore = (() => { try { localStorage.setItem('ringleader.test', '1'); localStorage.removeItem('ringleader.test'); return true; } catch { return false; } })();
export const exportCode = () => CODE + btoa(unescape(encodeURIComponent(JSON.stringify(current))));
/** Returns false, changing nothing, when the text is not a Ringleader save. */
export function importCode(text: string): boolean {
  try {
    const t = text.replace(/\s+/g, '');
    if (!t.startsWith(CODE)) return false;
    const raw = decodeURIComponent(escape(atob(t.slice(CODE.length))));
    const o = JSON.parse(raw);
    if (typeof o?.v !== 'number' || !o.life) return false;
    const next = parseSave(raw);
    setSave((s) => ({ ...next, rider: next.rider ?? s.rider }));
    saveRun(null);
    return true;
  } catch { return false; }
}

// ---- progression ----
export const unlockedProps = (s: Save): PropId[] => PROP_IDS.filter((p) => { const u = PROPS[p].unlock; return !u || !!s.feats[u]; });
export const bestScore = (s: Save) => Math.max(0, ...s.best.score);

export interface Unlocks { props: PropId[]; chars: CharacterId[]; ribbons: RibbonId[]; looks: { slot: LookSlot; id: string }[]; billing: number | null }
export interface RunResult { save: Save; newRecords: string[]; newFeats: Feat[]; newUnlocks: Unlocks; ticketsEarned: number }

function grantFeats(s: Save, earned: Feat[]): Unlocks {
  const now = Date.now(), ids = new Set(earned.map((f) => f.id));
  s.feats = { ...s.feats };
  for (const f of earned) s.feats[f.id] = now;
  const byFeat = (u: { type: string; feat?: string }) => u.type === 'feat' && ids.has(u.feat ?? '');
  const props = PROP_IDS.filter((p) => ids.has(PROPS[p].unlock ?? ''));
  const chars = CHARACTER_IDS.filter((c) => !s.chars.includes(c) && byFeat(CHARACTERS[c].unlock));
  const ribbons = RIBBON_IDS.filter((r) => !s.ribbons.includes(r) && byFeat(RIBBONS[r].unlock));
  s.chars = [...s.chars, ...chars];
  s.ribbons = [...s.ribbons, ...ribbons];
  const looks = LOOK_SLOTS.flatMap((slot) => Object.keys(LOOKS[slot]).filter((id) => byFeat(LOOKS[slot][id].unlock)).map((id) => ({ slot, id })));
  return { props, chars, ribbons, looks, billing: null };
}

const add = <K extends string>(a: Partial<Record<K, number>>, b: Partial<Record<K, number>>) => {
  const out = { ...a };
  for (const k in b) out[k] = (out[k] ?? 0) + (b[k] ?? 0);
  return out;
};

/** Pure: returns the updated save alongside what changed. Caller stores it. */
export function applyRun(prev: Save, r: RunSummary): RunResult {
  const s: Save = { ...prev, best: { ...prev.best, score: [...prev.best.score] } };
  const log = (): RunLog[] => [{ ...(r.place && { place: r.place }), score: r.score, act: r.act, won: r.won, char: r.char, billing: r.billing, daily: r.daily, cause: r.cause, at: Date.now() }, ...prev.runs].slice(0, 10);
  if (r.party) {
    // A crew's score is not one rider's record or feat. Everyone keeps the tickets.
    s.tickets += r.tickets;
    s.runs = log();
    return { save: s, newRecords: [], newFeats: [], newUnlocks: { props: [], chars: [], ribbons: [], looks: [], billing: null }, ticketsEarned: r.tickets };
  }
  const l = prev.life;
  const newDay = !!r.daily && !prev.daily[r.daily];
  s.life = {
    ...l, runs: l.runs + 1, wins: l.wins + (r.won && !r.place ? 1 : 0), time: l.time + r.time, loops: l.loops + r.loops, perfects: l.perfects + r.perfects,
    score: l.score + r.score, tickets: l.tickets + r.tickets, hatsLost: l.hatsLost + r.hatsLost, closeCalls: l.closeCalls + r.closeCalls,
    hands: add(l.hands, r.hands), caught: add(l.caught, r.caught), chars: add(l.chars, { [r.char]: 1 }), dailies: l.dailies + (newDay ? 1 : 0),
    bosses: r.bossesBeaten.reduce((o, b) => add(o, { [b]: 1 }), l.bosses),
  };

  const newRecords: string[] = [];
  if (r.place) {
    const was = prev.places[r.place];
    if (was && r.score > was.score) newRecords.push('High score');
    if (was && r.act > was.night) newRecords.push('Furthest night');
    s.places = { ...prev.places, [r.place]: { score: Math.max(r.score, was?.score ?? 0), night: Math.max(r.act, was?.night ?? 0), won: r.won || !!was?.won, tries: (was?.tries ?? 0) + 1 } };
  } else if (r.daily) {
    const d = prev.daily[r.daily];
    if (d && r.score > d.score) newRecords.push('Daily best');
    const top = !d || r.score > d.score;
    s.daily = { ...prev.daily, [r.daily]: { score: Math.max(r.score, d?.score ?? 0), act: top ? r.act : d.act, won: r.won || !!d?.won, tries: (d?.tries ?? 0) + 1 } };
  } else if (r.score > (s.best.score[r.billing] ?? 0)) {
    s.best.score[r.billing] = r.score;
    newRecords.push('High score');
  }
  // Beating a zero is not a record worth a stamp.
  const beat = (k: 'act' | 'combo' | 'biggest', v: number, label: string) => {
    if (v <= s.best[k]) return;
    if (s.best[k] > 0) newRecords.push(label);
    s.best[k] = v;
  };
  if (!r.place) beat('act', r.act, 'Furthest act');
  beat('combo', r.bestCombo, 'Best combo');
  beat('biggest', r.biggest, 'Biggest ring');
  if (r.bestHand && r.bestHand.total > (s.best.hand?.total ?? 0)) {
    if (s.best.hand) newRecords.push('Best hand');
    s.best.hand = r.bestHand;
  }

  const seen = Object.fromEntries([...r.seenProps, ...r.props].map((p) => [p, 0])) as Partial<Record<PropId, number>>;
  const picked = r.props.reduce<Partial<Record<PropId, number>>>((o, p) => add(o, { [p]: 1 }), seen);
  s.found = {
    hands: add(prev.found.hands, r.hands),
    critters: add(add(prev.found.critters, r.caught), Object.fromEntries(r.bossesBeaten.filter((b) => !r.caught[b]).map((b) => [b, 1]))),
    props: add(prev.found.props, picked),
  };

  const newFeats = FEATS.filter((f) => !prev.feats[f.id] && f.test(r, s.life));
  const newUnlocks = grantFeats(s, newFeats);
  if (r.won && !r.daily && !r.place && r.billing >= s.maxBilling && s.maxBilling < BILLINGS.length - 1) {
    s.maxBilling = Math.min(r.billing + 1, BILLINGS.length - 1); // the career may have been erased mid-run
    newUnlocks.billing = s.maxBilling;
  }
  const ticketsEarned = r.tickets + newFeats.reduce((a, f) => a + f.reward, 0);
  s.tickets += ticketsEarned;
  s.runs = log();
  return { save: s, newRecords, newFeats, newUnlocks, ticketsEarned };
}

/** The emblem secret. Returns the feat the moment it is earned. */
export function knock(): Feat | null {
  const s: Save = { ...current, life: { ...current.life, knocks: current.life.knocks + 1 } };
  const f = FEAT_BY_ID.knock13;
  const won = !s.feats.knock13 && s.life.knocks >= 13;
  if (won) { grantFeats(s, [f]); s.tickets += f.reward; }
  setSave(s);
  return won ? f : null;
}

export function buy(kind: 'char' | 'ribbon', id: CharacterId | RibbonId): boolean {
  const u = kind === 'char' ? CHARACTERS[id as CharacterId].unlock : RIBBONS[id as RibbonId].unlock;
  if (u.type !== 'tickets' || current.tickets < u.cost) return false;
  setSave((s) => kind === 'char'
    ? { ...s, tickets: s.tickets - u.cost, chars: [...s.chars, id as CharacterId], char: id as CharacterId }
    : { ...s, tickets: s.tickets - u.cost, ribbons: [...s.ribbons, id as RibbonId], ribbon: id as RibbonId });
  return true;
}

/** Buys a hat, coat or wheel and puts it on. */
export function buyLook(slot: LookSlot, id: string): boolean {
  const u = LOOKS[slot][id].unlock;
  if (u.type !== 'tickets' || current.tickets < u.cost || ownsLook(current, slot, id)) return false;
  setSave((s) => ({ ...s, tickets: s.tickets - u.cost, wardrobe: { ...s.wardrobe, [slot]: [...s.wardrobe[slot], id] }, look: { ...s.look, [slot]: id } }));
  return true;
}
export function wear(slot: LookSlot, id: string) {
  if (ownsLook(current, slot, id)) setSave((s) => ({ ...s, look: { ...s.look, [slot]: id } }));
}

export interface Goal { label: string; have: number; need: number; unit: string }
/** Whatever unlock the player is proportionally closest to. */
export function nextGoal(s: Save): Goal | null {
  const goals: Goal[] = [];
  const shop = (u: (typeof CHARACTERS)[CharacterId]['unlock'], name: string) => {
    if (u.type === 'tickets') goals.push({ label: name, have: Math.min(s.tickets, u.cost), need: u.cost, unit: 'tickets' });
  };
  for (const c of CHARACTER_IDS) if (!s.chars.includes(c)) shop(CHARACTERS[c].unlock, CHARACTERS[c].name);
  for (const r of RIBBON_IDS) if (!s.ribbons.includes(r)) shop(RIBBONS[r].unlock, `${RIBBONS[r].name} ribbon`);
  for (const p of PROP_IDS) {
    const f = FEAT_BY_ID[PROPS[p].unlock ?? ''];
    if (f?.progress && !s.feats[f.id]) { const [have, need] = f.progress(s.life); goals.push({ label: PROPS[p].name, have, need, unit: f.desc.replace(/\.$/, '').toLowerCase() }); }
  }
  // Clothes only once there is nothing left that changes how the game plays.
  if (!goals.length) for (const k of LOOK_SLOTS) for (const id of Object.keys(LOOKS[k])) if (!ownsLook(s, k, id)) shop(LOOKS[k][id].unlock, LOOKS[k][id].name);
  return goals.sort((a, b) => b.have / b.need - a.have / a.need || a.need - b.need)[0] ?? null;
}
