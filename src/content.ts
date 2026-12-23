import type { CharacterId, CoatId, CritterKind, EventId, HandId, HatId, HeldId, Look, LookSlot, MutatorId, PlaceId, PropId, Rarity, RibbonId, Species, WheelId } from './types';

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
/** The most Star Treatment adds per critter, and The Long Parade per hand. */
export const FAME_CAP = 60, PARADE_CAP = 20;
/** seconds the Pink Party Lion spends in the air */
export const POUNCE = 0.55;

export const CRITTERS: Record<CritterKind, { name: string; color: string; note: string; secret?: boolean }> = {
  honk: { name: 'Honk', color: PAL.tomato, note: 'A clown that is mostly nose. Waddles straight at you because it wants a hug. Do not accept the hug.' },
  seal: { name: 'Slick', color: PAL.sky, note: 'Slides on its belly and bounces off the ringside. Has never once looked where it is going.' },
  rabbit: { name: 'Hatless', color: PAL.cream, note: 'Got out of the hat and is not going back in. Hops away when you get close.' },
  mime: { name: 'Hush', color: PAL.mint, note: 'Copies your steering in reverse. Trapped in a box of its own making.' },
  bear: { name: 'Bruno', color: PAL.fur, note: 'Trained on a tricycle. Paws the ground, then charges in a straight line.' },
  wild: { name: 'The Jester', color: PAL.pink, note: 'Counts as whatever species your ring needs most.' },
  snip: { name: 'Snips', color: PAL.mustard, note: 'A crab with a grudge against ribbon. Cuts trails through the middle, then needs a breather.' },
  bomb: { name: 'Fizz', color: PAL.night, note: 'A juggling bomb, already lit. Ring it before it blows and the blast works for you.' },
  goose: { name: 'The Golden Goose', color: PAL.butter, note: 'Worth a fortune. Knows it.' },
  partyLion: { name: 'The Pink Party Lion', color: PAL.pink, note: 'Was not invited. Brought the hat, the horn and the cake. Pounces on anyone who is not dancing.', secret: true },
  wisp: { name: 'Will', color: '#9fe8ff', note: 'Lives in the Dark Garden and likes it dark. Blows out lamps, then says it was the wind.' },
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
  cattleCall: { name: 'Cattle Call', rarity: 'common', max: 3, desc: 'Ring only one species and more of them run in.' },
  mixedNuts: { name: 'Mixed Nuts', rarity: 'common', max: 3, desc: 'Each different species in a ring after the first adds +2 mult.' },
  closeShave: { name: 'Close Shave', rarity: 'common', max: 3, desc: 'A near miss gives your next ring +2 mult. Holds up to three.' },
  shortSpan: { name: 'Short Attention Span', rarity: 'common', max: 2, desc: 'Rings of three or fewer critters build one extra combo.' },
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
  starTreatment: { name: 'Star Treatment', rarity: 'rare', max: 2, desc: 'Ring only one species and they earn +5 chips each for the rest of the show.' },
  openAuditions: { name: 'Open Auditions', rarity: 'rare', max: 1, desc: 'Critters arrive in groups of four, all different species.' },
  excuseMe: { name: 'Excuse Me', rarity: 'rare', max: 1, desc: 'Dashing through a critter counts as a near miss. That critter pays triple chips.' },
  peanutGallery: { name: 'Peanut Gallery', rarity: 'rare', max: 2, desc: 'Rings of three or fewer critters get +1 mult for each combo after the first, up to +5.' },
  mobius: { name: 'Möbius Strip', rarity: 'legendary', max: 1, unlock: 'combo10', desc: 'Your ribbon is never used up when you close a ring.' },
  blackTent: { name: 'The Black Tent', rarity: 'legendary', max: 1, unlock: 'boss1', desc: 'Every ring leaves a hole that drags critters in.' },
  doubleFeature: { name: 'Double Feature', rarity: 'legendary', max: 1, unlock: 'fullHouse5', desc: 'Every hand is scored twice.' },
  understudy: { name: 'The Understudy', rarity: 'legendary', max: 1, unlock: 'act6', desc: 'A mirror-image double rides across from you with a ribbon of their own.' },
  typecast: { name: 'Typecast', rarity: 'legendary', max: 1, unlock: 'quints1', desc: 'If most of a ring is one species, everyone in it plays that part.' },
  longParade: { name: 'The Long Parade', rarity: 'legendary', max: 1, unlock: 'grandParade1', desc: 'Every Parade, Full House or Grand Parade makes the next one worth +2 mult, all show long.' },
  noNet: { name: 'No Net', rarity: 'legendary', max: 1, unlock: 'close20', desc: 'Each near miss adds 40% to every ring this act, up to triple. Get hit and it’s gone.' },
  clownCar: { name: 'Clown Car', rarity: 'legendary', max: 1, unlock: 'honk100', desc: 'Every third ring of three or fewer critters counts each one three times.' },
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

export interface LookDef { name: string; desc: string; unlock: CharacterDef['unlock'] }
/** Every hat on the stack is one of these. Drawn in art/looks.ts. */
export const HATS: Record<HatId, LookDef> = {
  topper: { name: 'Top Hat', desc: 'Standard issue.', unlock: { type: 'free' } },
  party: { name: 'Party Hat', desc: 'It is nobody’s birthday.', unlock: { type: 'tickets', cost: 60 } },
  bowler: { name: 'Bowler', desc: 'For the ringleader with a mortgage.', unlock: { type: 'tickets', cost: 60 } },
  fez: { name: 'Fez', desc: 'The tassel does all the work.', unlock: { type: 'tickets', cost: 90 } },
  teacup: { name: 'Good China', desc: 'Your grandmother wants these back.', unlock: { type: 'tickets', cost: 140 } },
  cake: { name: 'Wedding Cake', desc: 'One tier per hat. Do not lose the bottom one.', unlock: { type: 'tickets', cost: 200 } },
  halo: { name: 'Halo', desc: 'Awarded for good behaviour.', unlock: { type: 'feat', feat: 'spotless4', hint: 'Reach Act 4 without losing a hat' } },
  crown: { name: 'Crown', desc: 'Even The Critic stood up.', unlock: { type: 'feat', feat: 'critic1', hint: 'Beat The Critic' } },
  captain: { name: 'Captain’s Cap', desc: 'You may now marry people.', unlock: { type: 'feat', feat: 'harbour1', hint: 'Finish the Night Ferry' } },
  bobble: { name: 'Bobble Hat', desc: 'Knitted by a grateful duck.', unlock: { type: 'feat', feat: 'lake1', hint: 'Finish Thin Ice' } },
  pumpkin: { name: 'Pumpkin', desc: 'Still a little bit lit.', unlock: { type: 'feat', feat: 'garden1', hint: 'Finish the Dark Garden' } },
};
/** `colors`: none = whatever the character came in, several = fades from one to the next. */
export const COATS: Record<CoatId, LookDef & { colors: string[] }> = {
  own: { name: 'House Colours', desc: 'What they came in.', colors: [], unlock: { type: 'free' } },
  pistachio: { name: 'Pistachio', desc: 'Goes with nothing. Goes with everything.', colors: ['#5fbf8f'], unlock: { type: 'tickets', cost: 50 } },
  moonlight: { name: 'Moonlight', desc: 'For the late show.', colors: ['#4f7be0'], unlock: { type: 'tickets', cost: 50 } },
  grape: { name: 'Grape Soda', desc: 'Mostly sugar.', colors: ['#9a62d8'], unlock: { type: 'tickets', cost: 80 } },
  undertaker: { name: 'Undertaker', desc: 'The other family business.', colors: ['#6a6488'], unlock: { type: 'tickets', cost: 120 } },
  snow: { name: 'Dry Clean Only', desc: 'White, near tomatoes. Brave.', colors: ['#f7f3ff'], unlock: { type: 'tickets', cost: 160 } },
  footlights: { name: 'Footlights', desc: 'Changes colour all night long.', colors: [PAL.tomato, PAL.mustard, '#5fbf8f', PAL.sky, '#9a62d8', PAL.pink], unlock: { type: 'feat', feat: 'win1', hint: 'Finish the show' } },
};
export const WHEELS: Record<WheelId, LookDef> = {
  own: { name: 'House Wheel', desc: 'Round. Reliable. No brakes.', unlock: { type: 'free' } },
  wagon: { name: 'Wagon Wheel', desc: 'Slightly used by a horse.', unlock: { type: 'tickets', cost: 60 } },
  daisy: { name: 'Daisy', desc: 'Loves you. Loves you not.', unlock: { type: 'tickets', cost: 90 } },
  record: { name: 'Greatest Hits', desc: 'Only skips when you do.', unlock: { type: 'tickets', cost: 100 } },
  donut: { name: 'Doughnut', desc: 'The hole makes it legal.', unlock: { type: 'tickets', cost: 150 } },
  pizza: { name: 'Large Pepperoni', desc: 'Arrives in thirty minutes or never stops.', unlock: { type: 'tickets', cost: 180 } },
  hypno: { name: 'Hypno Wheel', desc: 'You are getting very dizzy.', unlock: { type: 'feat', feat: 'loops500', hint: 'Close 500 rings' } },
};
export const LOOKS: Record<LookSlot, Record<string, LookDef>> = { hat: HATS, coat: COATS, wheel: WHEELS };
export const LOOK_SLOTS = Object.keys(LOOKS) as LookSlot[];
export const PLAIN: Look = { hat: 'topper', coat: 'own', wheel: 'own' };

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

/** Props that make each other better. Draft cards point out the ones you already have. */
const SPECIES_PROPS: PropId[] = ['carrot', 'fishBucket', 'pieTin', 'honeyPot', 'invisibleBox'];
const PAIRS: [PropId, PropId[]][] = [
  ['cattleCall', [...SPECIES_PROPS, 'starTreatment', 'typecast', 'wildCard']],
  ['starTreatment', [...SPECIES_PROPS, 'typecast', 'wildCard']],
  ['typecast', SPECIES_PROPS],
  ['mixedNuts', ['openAuditions', 'longParade', 'wildCard', 'magnetFinish', 'longRibbon']],
  ['longParade', ['openAuditions', 'wildCard', 'magnetFinish', 'longRibbon']],
  ['noNet', ['closeShave', 'excuseMe', 'whistle']],
  ['excuseMe', ['closeShave', 'whistle', 'dashRing']],
  ['dashRing', ['whistle', 'hatTrick']],
  ['soreLoser', ['freshHat']],
  ['peanutGallery', ['shortSpan', 'clownCar', 'crowdPleaser', 'twinBilling', 'tightTurns']],
  ['shortSpan', ['clownCar', 'crowdPleaser', 'twinBilling', 'tightTurns']],
  ['clownCar', ['bigTips', 'tightTurns']],
  ['perfectionist', ['tightTurns', 'doubleFeature']],
  ['hatTrick', ['encoreEcho', 'understudy', 'doubleFeature']],
  ['encoreEcho', ['blackTent', 'mobius']],
  ['mobius', ['longRibbon', 'blackTent']],
  ['staticRibbon', ['longRibbon']],
];
/** Which of the props in `bag` this one works well with. */
export const partners = (id: PropId, bag: PropId[]): PropId[] =>
  [...new Set(bag)].filter((o) => o !== id && PAIRS.some(([a, list]) => (a === id && list.includes(o)) || (a === o && list.includes(id))));

export const EVENTS: Record<EventId, { name: string; blurb: string }> = {
  stampede: { name: 'Stampede!', blurb: 'One species. All of them.' },
  dance: { name: 'Dance Circle!', blurb: 'Ride round the lot of them.' },
  spotlight: { name: 'Follow Spot!', blurb: 'Rings in the light score double.' },
  fireworks: { name: 'Fireworks!', blurb: 'They stun the critters, not you.' },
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

export interface PlaceDef {
  name: string; blurb: string; /** what you do there */ job: string;
  /** short, for the HUD on the first night */ coach: string;
  nights: string[]; events: EventId[];
  /** the line under the night's name, given how much is needed */ goal: (n: number) => string;
  /** seconds a night lasts */ time: number;
  cleared: string; won: string; bow: string;
}
export const PLACES: Record<PlaceId, PlaceDef> = {
  harbour: {
    name: 'The Night Ferry', blurb: 'The ferry will not sail without its passengers, and it is picky.',
    job: 'Ring exactly who the ferry asks for. Two orders are open at a time.',
    coach: 'Fill the orders at the top. Ring everyone on one of them together',
    nights: ['Gangplank', 'High Tide', 'Fog Horn', 'Full Hold', 'Last Boat Out'], events: ['stampede', 'stampede', 'goose', 'balloons', 'banana', 'cannons', 'dance', 'fireworks'],
    goal: (n) => `Fill ${n} orders`, time: 60, cleared: 'All aboard.', won: 'The ferry sailed', bow: 'Waved the last boat off.',
  },
  lake: {
    name: 'Thin Ice', blurb: 'Somebody left the ducklings out on the lake. The ice has no opinion about steering.',
    job: 'Ride past ducklings and they follow you. Ring the nest to bring them home. Long lines pay best, but one bump scatters them.',
    coach: 'Ride past ducklings to collect them, then ring the nest',
    nights: ['First Frost', 'Black Ice', 'Snow Day', 'Cold Snap', 'The Big Thaw'], events: ['stampede', 'goose', 'balloons', 'cannons', 'fireworks'],
    goal: (n) => `Bring ${n} ducklings home`, time: 60, cleared: 'Everyone is warm.', won: 'Every duckling is home', bow: 'Thanked by several ducks.',
  },
  garden: {
    name: 'The Dark Garden', blurb: 'Nobody has seen the gardener since the lamps went out.',
    job: 'Ring a lamp to light it. Get them all lit at once. Wills blow them out again, so ring those too.',
    coach: 'Ring a lamp to light it. Light them all at once',
    nights: ['Dusk', 'Moths', 'Witching Hour', 'No Moon', 'Before Dawn'], events: ['stampede', 'goose', 'balloons', 'banana'],
    goal: (n) => `Light all ${n} lamps at once`, time: 60, cleared: 'Not so scary now.', won: 'The garden is lit', bow: 'Left a light on.',
  },
};
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];
export const PLACE_NIGHTS = 5;
export const BIG_TOP = { name: 'The Big Top', blurb: 'Where it all started.', job: 'Nine acts, three bosses. Matching critters score like poker hands.' };
/** Props that only raise the score. A job is not done with points, so other worlds never offer these. */
export const SCORE_PROPS: ReadonlySet<PropId> = new Set<PropId>([
  'bigTips', 'twinBilling', 'crowdPleaser', 'mixedNuts', 'closeShave', 'shortSpan', 'hatTrick', 'perfectionist', 'starTreatment',
  'excuseMe', 'peanutGallery', 'doubleFeature', 'typecast', 'longParade', 'noNet', 'clownCar',
]);
/** Props about who turns up, which only matters where there are orders to fill. */
export const CROWD_PROPS: ReadonlySet<PropId> = new Set<PropId>(['cattleCall', 'carrot', 'fishBucket', 'pieTin', 'honeyPot', 'invisibleBox', 'wildCard', 'openAuditions']);
