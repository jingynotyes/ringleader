// Shared contracts between engine, art, audio, meta and UI.
import type { GuestMsg, HostMsg, Wire } from './engine/wire';

/** The five "suits". A ring's contents are scored like a poker hand of species. */
export type Species = 'honk' | 'seal' | 'rabbit' | 'mime' | 'bear';
export type CritterKind =
  | Species
  | 'wild'   // jester that counts as any species
  | 'snip'   // scissor-crab: cuts the ribbon
  | 'bomb'   // lit juggling bomb: ring it to make it blow up in your favour
  | 'goose'  // golden goose: rare jackpot, flees
  | 'partyLion' // secret: turns up on rare nights, pounces, pays well
  | 'wisp'   // lives in the Dark Garden: puts out lamps
  | 'bertha' | 'twinA' | 'twinB' | 'critic'; // bosses

export type CritterState = 'enter' | 'roam' | 'tell' | 'charge' | 'stun';

export interface Critter {
  id: number;
  kind: CritterKind;
  x: number; y: number; vx: number; vy: number;
  /** collision radius in world units (critters ~26, bosses ~70) */
  r: number;
  /** seconds alive; use for idle/walk animation */
  t: number;
  /** per-critter random 0..1 so they don't animate in lockstep */
  seed: number;
  state: CritterState;
  /** seconds in current state */
  stateT: number;
  /** 0..1 white hit flash, decays */
  flash: number;
  /** squash&stretch: 0 = none, + = squashed flat, - = stretched tall */
  squash: number;
  /** extra draw scale (0..1 during enter/removal) */
  scale: number;
  /** direction it wants to move/look, radians */
  face: number;
}

export interface Player {
  x: number; y: number; vx: number; vy: number;
  angle: number;       // travel direction
  lean: number;        // -1..1 steering lean
  wheel: number;       // wheel rotation, radians
  hats: number;        // health: literally the stack of hats on the head
  invuln: number;      // seconds left; blink while > 0
  dashT: number;       // seconds of dash left (>0 = dashing)
  squash: number;
  t: number;
  char: CharacterId;
  /** missing = the clothes they came in */
  look?: Look;
  dead: boolean;
}

export type CharacterId = 'barnaby' | 'twyla' | 'fuse' | 'marcel' | 'pigeons';
export type Rarity = 'common' | 'rare' | 'legendary';

export type HandId =
  | 'empty' | 'solo' | 'oddCouple' | 'doubleAct' | 'doubleDate' | 'triple' | 'parade'
  | 'fullHouse' | 'fabFour' | 'grandParade' | 'quints' | 'pandemonium'
  | 'unlucky13' | 'cleanSweep';

export type PropId =
  | 'longRibbon' | 'greasedWheel' | 'freshHat' | 'whistle' | 'tightTurns' | 'bigTips' | 'twinBilling'
  | 'crowdPleaser' | 'cattleCall' | 'mixedNuts' | 'closeShave' | 'shortSpan' | 'carrot' | 'fishBucket' | 'pieTin' | 'honeyPot' | 'invisibleBox'
  | 'staticRibbon' | 'magnetFinish' | 'encoreEcho' | 'hatTrick' | 'wildCard' | 'perfectionist'
  | 'confettiCannon' | 'soreLoser' | 'dashRing' | 'starTreatment' | 'openAuditions' | 'excuseMe' | 'peanutGallery'
  | 'mobius' | 'blackTent' | 'doubleFeature' | 'understudy' | 'typecast' | 'longParade' | 'noNet' | 'clownCar';

export type EventId = 'stampede' | 'dance' | 'spotlight' | 'fireworks' | 'lightsOut' | 'goose' | 'cannons' | 'balloons' | 'banana' | 'turntable' | 'tomatoes';

/** Worlds to play in besides the Big Top. Each has its own job to do; see content.ts and engine/errand.ts */
export type PlaceId = 'harbour' | 'lake' | 'garden';

export type MutatorId = 'giants' | 'tiny' | 'speedy' | 'oneHat' | 'dark' | 'wilds' | 'snips' | 'spinning';

/** Cosmetics: what the ringleader wears and rides. Never read by the sim's rules. */
export type HatId = 'topper' | 'party' | 'bowler' | 'fez' | 'teacup' | 'cake' | 'halo' | 'crown' | 'captain' | 'bobble' | 'pumpkin';
export type CoatId = 'own' | 'pistachio' | 'moonlight' | 'grape' | 'undertaker' | 'snow' | 'footlights';
export type WheelId = 'own' | 'wagon' | 'daisy' | 'record' | 'donut' | 'pizza' | 'hypno';
export interface Look { hat: HatId; coat: CoatId; wheel: WheelId }
export type LookSlot = keyof Look;

/** Things won from crates. One can be carried into a show. */
export type HeldId =
  | 'spareSpool' | 'swivelSeat' | 'pocketWatch' | 'smellingSalts' | 'blackBook' | 'luckyPenny'
  | 'hatBox' | 'starterPistol' | 'travelTrunk' | 'megaphone'
  | 'safetyNet' | 'goldenCane';
export interface Held { id: HeldId; level: number }

export type RibbonId = 'classic' | 'mustard' | 'mint' | 'licorice' | 'candy' | 'gold' | 'rainbow';

/** What one player brings to a show with friends. */
/** What a rider brings to a show. */
export interface PartyMember { char: CharacterId; ribbon: RibbonId; look?: Look; held?: Held | null; /** props they have unlocked */ pool: PropId[] }

export interface RunConfig {
  /** where the show is. Missing = the Big Top */
  place?: PlaceId;
  char: CharacterId;
  ribbon: RibbonId;
  look?: Look;
  /** difficulty 0..4, see BILLINGS */
  billing: number;
  /** props that may appear in drafts (unlocked ones) */
  pool: PropId[];
  seed: number;
  daily: string | null;         // 'YYYY-MM-DD' or null
  mutators: MutatorId[];
  startProps: PropId[];
  /** held item carried into this show. Left out of the daily, which is the same for everyone */
  held?: Held | null;
  /** show first-run coaching prompts */
  tutorial: boolean;
  /** everyone else in the world, in seat order. The player whose computer runs the show is not listed. */
  party?: PartyMember[];
}

/** `to` says which number it went into; 'ring' means it made or filled the ring itself. */
export interface PropShare { id: PropId; to: 'chips' | 'mult' | 'ring'; text: string }
export interface HandResult {
  hand: HandId; name: string;
  chips: number; mult: number; total: number;
  count: number;
  /** 0..1 how circular; >= PERFECT_ROUNDNESS counts as a perfect ring */
  roundness: number; perfect: boolean;
  combo: number;
  /** for boss acts: did the ring contain the boss (or both twins)? */
  hitBoss: boolean;
  /** what each of the rider's props did for this ring, in the order it was scored */
  added: PropShare[];
}

export interface RunSummary {
  score: number; act: number; won: boolean; char: CharacterId; billing: number; daily: string | null;
  /** missing = the Big Top. Elsewhere, acts are nights */
  place?: PlaceId;
  time: number; loops: number; perfects: number; biggest: number; bestCombo: number; hatsLost: number;
  tickets: number;
  bestHand: { hand: HandId; total: number } | null;
  hands: Partial<Record<HandId, number>>;
  caught: Partial<Record<CritterKind, number>>;
  props: PropId[];
  /** props seen in drafts, for the collection */
  seenProps: PropId[];
  cause: string;               // funny cause of failure, or victory line
  bossesBeaten: CritterKind[];
  closeCalls: number;          // near misses
  maxOvertime: number;         // seconds survived in overtime in a cleared act
  /** how many were in the show, when it was more than one */
  party?: number;
  secrets: string[];           // ids: 'unlucky13' | 'pigeonFriend' | 'pacifist'
}

/** Mutated in place every frame by the engine. UI must poll with rAF, never setState per frame. */
export interface HudState {
  score: number;
  act: number; actName: string;
  /** points banked this act / points needed. On boss acts this is boss damage / boss HP */
  actScore: number; quota: number;
  boss: string | null;
  place: PlaceId | null;
  /** what the ferry is waiting for. Replaced, never mutated */
  orders: Species[][];
  timeLeft: number;            // seconds; 0 when overtime
  overtime: boolean;
  hats: number; maxHats: number;
  combo: number; comboT: number;   // comboT: 1 → 0 time left
  dash: number;                // 0..1 charge, 1 = ready
  tickets: number;
  props: PropId[];
  /** short labels for owned props that are building something up, e.g. '+15'. Replaced, never mutated */
  tally: Partial<Record<PropId, string>>;
  held: Held | null;
  /** the held item only works once, and has */
  heldSpent: boolean;
  event: EventId | null;
}

export interface DraftOption { id: PropId; owned: number }

export type Phase = 'attract' | 'playing' | 'draft' | 'paused' | 'dying' | 'over';

export type EngineEvent =
  | { type: 'phase'; phase: Phase }
  | { type: 'actStart'; act: number; name: string; boss: string | null; bossLine: string | null }
  | { type: 'actClear'; act: number; overtime: boolean }
  | { type: 'draft'; options: DraftOption[]; rerolls: number }
  | { type: 'hand'; result: HandResult }
  | { type: 'event'; id: EventId; name: string; blurb: string }
  | { type: 'overtime' }
  | { type: 'hatLost'; left: number }
  | { type: 'coach'; text: string | null }     // tutorial prompt (null = hide)
  | { type: 'toast'; text: string }
  | { type: 'victory' }                          // last act cleared; run continues into encore if they choose
  | { type: 'checkpoint'; run: RunSave }           // safe point reached: persist it
  | { type: 'runEnd'; summary: RunSummary };

/** Everything needed to pick a run back up at the start of an act (or at the prop pick after one). */
export interface RunSave {
  v: 1; stage: 'act' | 'draft';
  cfg: RunConfig; act: number; score: number; hats: number; maxHats: number; tickets: number; props: PropId[];
  rerolls: number; won: boolean; time: number; sum: RunSummary;
  /** Star Treatment chips per species and Long Parade count; missing from runs saved before those props */
  fame?: Partial<Record<Species, number>>; parades?: number;
  heldSpent?: boolean;
}

/** What React talks to. Implemented by src/engine/engine.ts */
export interface EngineApi {
  readonly hud: HudState;
  readonly phase: Phase;
  on(fn: (e: EngineEvent) => void): () => void;
  /** with a wire, the riders in `cfg.party` play from their own computers */
  startRun(cfg: RunConfig, wire?: Wire | null): void;
  /** ride in a show that someone else's computer is running */
  joinRun(m: Extract<HostMsg, { t: 'start' }>, wire: Wire): void;
  receive(from: number, m: HostMsg | GuestMsg): void;
  seatLeft(seat: number): void;
  /** continue a saved run */
  resumeRun(run: RunSave): void;
  pause(): void;
  resume(): void;
  /** abandon the run and go back to attract mode (emits no runEnd) */
  quit(): void;
  pickProp(id: PropId): void;
  reroll(): void;
  /** trigger a dash (touch button) */
  dash(): void;
  /** after 'victory': true = continue into endless Encore, false = take a bow (emits runEnd) */
  encore(go: boolean): void;
  applySettings(s: Settings): void;
  destroy(): void;
}

export type Action = 'up' | 'down' | 'left' | 'right' | 'dash' | 'pause';
export interface Settings {
  music: number; sfx: number;          // 0..1
  shake: boolean; reducedFx: boolean;
  bindings: Record<Action, string>;    // KeyboardEvent.code
}

export type Sfx =
  | 'loop' | 'loopBig' | 'perfect' | 'empty' | 'catch' | 'tick' | 'dash' | 'hurt' | 'snip' | 'boom'
  | 'honk' | 'squeak' | 'growl' | 'goose' | 'jackpot' | 'whistle' | 'cannon' | 'splat' | 'pop' | 'ticket'
  | 'actStart' | 'actClear' | 'bossIn' | 'bossHit' | 'bossDown' | 'overtime' | 'hook' | 'gasp' | 'cheer' | 'crickets'
  | 'hover' | 'click' | 'card' | 'legendary' | 'unlock' | 'victory' | 'comboUp' | 'comboLost' | 'firework' | 'fanfare' | 'dance';

/** Implemented by src/audio/audio.ts as `export const audio: AudioApi` */
export interface AudioApi {
  /** call from a user gesture; safe to call repeatedly */
  unlock(): void;
  /** intensity shifts pitch/gain; for 'catch' pass index in the ring (0..n) so notes climb a scale */
  play(id: Sfx, intensity?: number): void;
  setVolumes(music: number, sfx: number): void;
  /** crossfades between arrangements */
  music(track: 'menu' | 'show' | 'boss' | 'draft' | 'none'): void;
  /** 0..1: adds layers / tempo as combo and danger climb */
  setIntensity(v: number): void;
  /** muffle (pause / tab hidden) */
  duck(on: boolean): void;
}
