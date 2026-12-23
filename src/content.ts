import type { CharacterId, CritterKind, EventId, HandId, HeldId, MutatorId, PropId, Rarity, RibbonId, Species } from './types';

/** Circus-poster palette. Everything on canvas and in the UI draws from this. */
export const PAL = {
  ink: '#1a1230',      // outlines, darkest night
  night: '#241a44',    // tent darkness
  plum: '#3b2566',
  floor: '#14606b',    // painted ring floor
  floorLit: '#1c7d85',
  tomato: '#f0432f',
  rust: '#b82a26',
  mustard: '#ffb81f',
  butter: '#ffd971',
  cream: '#fff0cf',
  mint: '#7fe0c0',
  sky: '#58b9e8',
  pink: '#ff86a5',
  fur: '#a8623a',
} as const;

export const SPECIES: Species[] = ['honk', 'seal', 'rabbit', 'mime', 'bear'];
export const PERFECT_ROUNDNESS = 0.8;

export const CRITTERS: Record<CritterKind, { name: string; color: string; note: string }> = {
  honk: { name: 'Honk', color: PAL.tomato, note: 'A clown that is mostly nose. Waddles straight at you because it wants a hug. Do not accept the hug.' },
  seal: { name: 'Slick', color: PAL.sky, note: 'Slides on its belly and bounces off the ringside. Has never once looked where it is going.' },
  rabbit: { name: 'Hatless', color: PAL.cream, note: 'Got out of the hat and is not going back in. Hops away when you get close.' },
  mime: { name: 'Hush', color: PAL.mint, note: 'Copies your steering in reverse. Trapped in a box of its own making.' },
  bear: { name: 'Bruno', color: PAL.fur, note: 'Trained on a tricycle. Paws the ground, then charges in a straight line.' },
  wild: { name: 'The Jester', color: PAL.pink, note: 'Counts as whatever species your ring needs most.' },
  snip: { name: 'Snips', color: PAL.mustard, note: 'A crab with a grudge against ribbon. Cuts any trail it walks across.' },
  bomb: { name: 'Fizz', color: PAL.night, note: 'A juggling bomb, already lit. Ring it before it blows and the blast works for you.' },
  goose: { name: 'The Golden Goose', color: PAL.butter, note: 'Worth a fortune. Knows it.' },
  bertha: { name: 'Big Bertha', color: '#8f8ac0', note: 'Headliner. Eleven tons. Stomps when ignored.' },
  twinA: { name: 'Castor', color: PAL.tomato, note: 'Half of the Flying Twins. Only counts when ringed with his brother.' },
  twinB: { name: 'Pollux', color: PAL.sky, note: 'The other half. Refuses to share a dressing room.' },
  critic: { name: 'The Critic', color: PAL.cream, note: 'Has seen better. Throws ink, snips ribbons, and leaves early.' },
};

export interface HandDef { name: string; mult: number; desc: string; secret?: boolean }
/** Ordered weakest to strongest. */
export const HANDS: Record<HandId, HandDef> = {
  empty: { name: 'Empty Stage', mult: 0, desc: 'Nothing in the ring. The crowd coughs.' },
  solo: { name: 'Solo Act', mult: 1, desc: 'One critter' },
  oddCouple: { name: 'Odd Couple', mult: 1.5, desc: 'Two or more, no match' },
  doubleAct: { name: 'Double Act', mult: 2, desc: 'Two of a kind' },
  doubleDate: { name: 'Double Date', mult: 3, desc: 'Two pairs' },
  triple: { name: 'Triple Threat', mult: 4, desc: 'Three of a kind' },
  parade: { name: 'Parade', mult: 5, desc: 'Four different species' },
  fullHouse: { name: 'Full House', mult: 7, desc: 'Three of one, two of another' },
  fabFour: { name: 'Fab Four', mult: 8, desc: 'Four of a kind' },
  grandParade: { name: 'Grand Parade', mult: 10, desc: 'All five species' },
  quints: { name: 'Quintuplets', mult: 14, desc: 'Five of a kind' },
  pandemonium: { name: 'Pandemonium', mult: 20, desc: 'Ten or more of anything' },
  cleanSweep: { name: 'Clean Sweep', mult: 24, desc: 'Every last critter on stage, six or more', secret: true },
  unlucky13: { name: 'Unlucky Thirteen', mult: 31, desc: 'Exactly thirteen', secret: true },
};
export const HAND_ORDER = Object.keys(HANDS) as HandId[];

export interface PropDef { name: string; rarity: Rarity; desc: string; max: number; species?: Species; unlock?: string }
/** `unlock` = locked out of the draft pool until that feat id is achieved (see meta/feats.ts). */
export const PROPS: Record<PropId, PropDef> = {
  longRibbon: { name: 'More Ribbon', rarity: 'common', max: 5, desc: 'Ribbon is 30% longer.' },
  greasedWheel: { name: 'Greased Wheel', rarity: 'common', max: 4, desc: 'Ride 12% faster.' },
  freshHat: { name: 'Fresh Hat', rarity: 'common', max: 9, desc: 'Gain a hat. Hats are the only thing keeping you employed.' },
  whistle: { name: 'Tin Whistle', rarity: 'common', max: 3, desc: 'Dash recharges 25% faster.' },
  tightTurns: { name: 'Loose Bearings', rarity: 'common', max: 3, desc: 'Turn 25% tighter.' },
  bigTips: { name: 'Tip Jar', rarity: 'common', max: 5, desc: '+5 chips for every critter.' },
  twinBilling: { name: 'Twin Billing', rarity: 'common', max: 3, desc: 'Double Act and Double Date get +3 mult.' },
  crowdPleaser: { name: 'Crowd Pleaser', rarity: 'common', max: 3, desc: 'Combos last 1.5 seconds longer.' },
  carrot: { name: 'Big Carrot', rarity: 'common', max: 3, species: 'rabbit', desc: 'Hatless: +20 chips each, and they show up more.' },
  fishBucket: { name: 'Fish Bucket', rarity: 'common', max: 3, species: 'seal', desc: 'Slick: +20 chips each, and they show up more.' },
  pieTin: { name: 'Pie Tin', rarity: 'common', max: 3, species: 'honk', desc: 'Honk: +20 chips each, and they show up more.' },
  honeyPot: { name: 'Honey Pot', rarity: 'common', max: 3, species: 'bear', desc: 'Bruno: +20 chips each, and they show up more.' },
  invisibleBox: { name: 'Invisible Box', rarity: 'common', max: 3, species: 'mime', desc: 'Hush: +20 chips each, and they show up more.' },
  staticRibbon: { name: 'Static Ribbon', rarity: 'rare', max: 1, desc: 'Critters that touch your ribbon are stunned.' },
  magnetFinish: { name: 'Horseshoe Magnet', rarity: 'rare', max: 2, desc: 'Closing a ring also grabs critters just outside it.' },
  encoreEcho: { name: 'Echo', rarity: 'rare', max: 1, desc: 'Every ring snaps shut a second time, one second later.' },
  hatTrick: { name: 'Hat Trick', rarity: 'rare', max: 1, desc: 'Every third ring scores triple.' },
  wildCard: { name: 'Wild Card', rarity: 'rare', max: 2, desc: 'Jesters join the show. They count as any species.' },
  perfectionist: { name: 'Compass', rarity: 'rare', max: 2, desc: 'Perfect rings score double again, and are easier to land.' },
  confettiCannon: { name: 'Confetti Cannon', rarity: 'rare', max: 3, desc: 'Each ring fires 3 homing darts that catch whatever they hit.' },
  soreLoser: { name: 'Sore Loser', rarity: 'rare', max: 1, desc: 'Losing a hat catches everything near you.' },
  dashRing: { name: 'Pirouette', rarity: 'rare', max: 1, unlock: 'perfect10', desc: 'Dashing stamps a small ring around you.' },
  mobius: { name: 'Möbius Strip', rarity: 'legendary', max: 1, unlock: 'combo10', desc: 'Your ribbon is never used up when you close a ring.' },
  blackTent: { name: 'The Black Tent', rarity: 'legendary', max: 1, unlock: 'boss1', desc: 'Every ring leaves a hole that drags critters in.' },
  doubleFeature: { name: 'Double Feature', rarity: 'legendary', max: 1, unlock: 'fullHouse5', desc: 'Every hand is scored twice.' },
  understudy: { name: 'The Understudy', rarity: 'legendary', max: 1, unlock: 'act6', desc: 'A mirror-image double rides across from you with a ribbon of their own.' },
};
export const PROP_IDS = Object.keys(PROPS) as PropId[];

export interface CharacterDef {
  name: string; title: string; blurb: string; perk: string; flaw: string;
  unlock: { type: 'free' } | { type: 'tickets'; cost: number } | { type: 'feat'; feat: string; hint: string };
  hats: number; speed: number; turn: number; ribbon: number; dash: number; // multipliers except hats
}
export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  barnaby: { name: 'Barnaby', title: 'The Ringleader', blurb: 'Inherited a circus. Did not inherit the brakes.', perk: 'No surprises', flaw: 'No surprises', unlock: { type: 'free' }, hats: 3, speed: 1, turn: 1, ribbon: 1, dash: 1 },
  twyla: { name: 'Twyla', title: 'The Tightrope', blurb: 'Has never fallen. Has never been asked to do it twice.', perk: 'Ribbon is twice as long', flaw: 'Only one hat', unlock: { type: 'tickets', cost: 120 }, hats: 1, speed: 1.05, turn: 1, ribbon: 2, dash: 1 },
  fuse: { name: 'Fuse', title: 'The Human Cannonball', blurb: 'Insurance will not return the calls.', perk: 'Dash recharges fast and catches what it hits', flaw: 'Short ribbon', unlock: { type: 'tickets', cost: 300 }, hats: 3, speed: 1.12, turn: 0.9, ribbon: 0.65, dash: 2.2 },
  marcel: { name: 'Marcel', title: 'The Mime', blurb: '(gestures vaguely at a wall that is not there)', perk: 'Ribbon is a solid wall critters cannot cross', flaw: 'Rides slower', unlock: { type: 'feat', feat: 'act6', hint: 'Reach Act 6' }, hats: 3, speed: 0.88, turn: 1.1, ribbon: 1.1, dash: 1 },
  pigeons: { name: 'Three Pigeons', title: 'In A Coat', blurb: 'A normal human ringleader. Please do not look at the feet.', perk: 'Every critter is worth triple chips', flaw: 'Mults are halved, and everything flocks to you', unlock: { type: 'feat', feat: 'unlucky13', hint: 'A certain unlucky number…' }, hats: 3, speed: 1, turn: 1.15, ribbon: 1, dash: 1.2 },
};
export const CHARACTER_IDS = Object.keys(CHARACTERS) as CharacterId[];

export const RIBBONS: Record<RibbonId, { name: string; colors: string[]; unlock: { type: 'free' } | { type: 'tickets'; cost: number } | { type: 'feat'; feat: string; hint: string } }> = {
  classic: { name: 'Big Top', colors: [PAL.tomato, PAL.cream], unlock: { type: 'free' } },
  mustard: { name: 'Hot Dog', colors: [PAL.mustard, PAL.rust], unlock: { type: 'tickets', cost: 40 } },
  mint: { name: 'Toothpaste', colors: [PAL.mint, PAL.cream], unlock: { type: 'tickets', cost: 40 } },
  licorice: { name: 'Licorice', colors: ['#4a3a72', PAL.pink], unlock: { type: 'tickets', cost: 80 } },
  candy: { name: 'Taffy', colors: [PAL.pink, PAL.sky], unlock: { type: 'tickets', cost: 80 } },
  gold: { name: 'Goose Down', colors: [PAL.butter, '#fff7e0'], unlock: { type: 'feat', feat: 'goose3', hint: 'Catch three Golden Geese' } },
  rainbow: { name: 'Curtain Call', colors: [PAL.tomato, PAL.mustard, PAL.mint, PAL.sky, PAL.pink], unlock: { type: 'feat', feat: 'win1', hint: 'Finish the show' } },
};
export const RIBBON_IDS = Object.keys(RIBBONS) as RibbonId[];

export interface HeldDef { name: string; rarity: Rarity; /** what `desc` is given at each level; its length is the top level */ levels: number[]; desc: (n: number) => string }
/** Won from crates, kept for good, carried one at a time. A second copy raises the level. */
export const HELD: Record<HeldId, HeldDef> = {
  spareSpool: { name: 'Spare Spool', rarity: 'common', levels: [10, 15, 20], desc: (n) => `Ribbon is ${n}% longer.` },
  swivelSeat: { name: 'Swivel Seat', rarity: 'common', levels: [8, 12, 16], desc: (n) => `Turn ${n}% tighter.` },
  pocketWatch: { name: 'Pocket Watch', rarity: 'common', levels: [3, 5, 7], desc: (n) => `Every act lasts ${n} seconds longer.` },
  smellingSalts: { name: 'Smelling Salts', rarity: 'common', levels: [0.6, 1, 1.4], desc: (n) => `Losing a hat keeps you safe for ${n} more second${n === 1 ? '' : 's'}.` },
  blackBook: { name: 'Little Black Book', rarity: 'common', levels: [1, 2, 3], desc: (n) => `${n} extra prop swap${n === 1 ? '' : 's'} each show.` },
  luckyPenny: { name: 'Lucky Penny', rarity: 'common', levels: [25, 40, 60], desc: (n) => `Clearing an act pays ${n}% more tickets.` },
  hatBox: { name: 'Hat Box', rarity: 'rare', levels: [1, 2], desc: (n) => `Start with ${n === 1 ? 'an extra hat' : `${n} extra hats`}.` },
  starterPistol: { name: 'Starter Pistol', rarity: 'rare', levels: [1.5, 2, 2.5], desc: (n) => `The first ring of every act scores ×${n}.` },
  travelTrunk: { name: 'Travel Trunk', rarity: 'rare', levels: [1, 2], desc: (n) => `Start with ${n === 1 ? 'a random common prop' : `${n} random common props`}.` },
  megaphone: { name: 'Megaphone', rarity: 'rare', levels: [1, 1.5, 2], desc: (n) => `Rings of three or more critters get +${n} mult.` },
  safetyNet: { name: 'Safety Net', rarity: 'legendary', levels: [2, 3], desc: (n) => `Once a show, losing your last hat gets you ${n === 2 ? 'two' : 'three'} back instead.` },
  goldenCane: { name: 'Golden Cane', rarity: 'legendary', levels: [30, 45, 60], desc: (n) => `Every ring scores ${n}% more.` },
};
export const HELD_IDS = Object.keys(HELD) as HeldId[];
export const heldDesc = (id: HeldId, level: number) => HELD[id].desc(HELD[id].levels[level - 1]);
/** In tickets. A middling show earns about 20. */
export const CRATE_PRICE = 25;
/** Chance of each rarity, in percent, while there is still something of that rarity to win. */
export const CRATE_ODDS: Record<Rarity, number> = { common: 70, rare: 25, legendary: 5 };

export const EVENTS: Record<EventId, { name: string; blurb: string }> = {
  stampede: { name: 'Stampede!', blurb: 'One species. All of them.' },
  lightsOut: { name: 'Lights Out!', blurb: 'Someone forgot the electric bill.' },
  goose: { name: 'Golden Goose!', blurb: 'Ring it before it leaves.' },
  cannons: { name: 'Cannon Salute!', blurb: 'Stay out of the circles.' },
  balloons: { name: 'Balloon Drop!', blurb: 'Pop them for tickets.' },
  banana: { name: 'Banana Shipment!', blurb: 'Traction is cancelled.' },
  turntable: { name: 'Revolving Stage!', blurb: 'The floor is moving.' },
  tomatoes: { name: 'Tough Crowd!', blurb: 'Incoming produce.' },
};

export const MUTATORS: Record<MutatorId, { name: string; desc: string }> = {
  giants: { name: 'Overfed', desc: 'Critters are huge.' },
  tiny: { name: 'Flea Circus', desc: 'Critters are tiny and there are far more.' },
  speedy: { name: 'Sugar Rush', desc: 'Everyone is faster, you included.' },
  oneHat: { name: 'Hat Shortage', desc: 'You start with one hat.' },
  dark: { name: 'Power Cut', desc: 'The lights stay off.' },
  wilds: { name: 'Fools Rush In', desc: 'Jesters everywhere.' },
  snips: { name: 'Crab Season', desc: 'Snips from the first act.' },
  spinning: { name: 'Motion Sickness', desc: 'The stage never stops turning.' },
};
export const MUTATOR_IDS = Object.keys(MUTATORS) as MutatorId[];

export const BILLINGS = [
  { name: 'Matinee', desc: 'The standard show.' },
  { name: 'Evening', desc: 'Critters move 12% faster.' },
  { name: 'Late Show', desc: 'Quotas are 25% higher, too.' },
  { name: 'Midnight', desc: 'And you start one hat short.' },
  { name: 'Witching Hour', desc: 'And Snips never leaves.' },
];

export const ACT_NAMES = ['Doors Open', 'Warm-Up', 'Big Bertha', 'Loose Cages', 'High Wire', 'The Flying Twins', 'No Refunds', 'House on Fire', 'The Critic'];
export const FINAL_ACT = 9;
