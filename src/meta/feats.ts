import type { CharacterId, CritterKind, HandId, PlaceId, RunSummary } from '../types';
import { CHARACTER_IDS, PLACES } from '../content';

/** Totals across every run, including the one being judged. */
export interface Lifetime {
  runs: number; wins: number; time: number; loops: number; perfects: number;
  score: number; tickets: number; hatsLost: number; closeCalls: number;
  hands: Partial<Record<HandId, number>>;
  caught: Partial<Record<CritterKind, number>>;
  bosses: Partial<Record<CritterKind, number>>;
  chars: Partial<Record<CharacterId, number>>;
  dailies: number;
  knocks: number;
}

export interface Feat {
  id: string; name: string; desc: string; reward: number;
  /** hidden feats show only a hint until earned */
  hint?: string;
  test: (run: RunSummary, life: Lifetime) => boolean;
  progress?: (life: Lifetime) => [have: number, need: number];
}

const sum = (o: Partial<Record<string, number>>) => Object.values(o).reduce<number>((a, b) => a + (b ?? 0), 0);

/** A feat that is just "do X this many times, ever". */
const count = (id: string, name: string, desc: string, reward: number, need: number, have: (l: Lifetime) => number, hint?: string): Feat => ({
  id, name, desc, reward, hint,
  test: (_r, l) => have(l) >= need,
  progress: (l) => [Math.min(have(l), need), need],
});
const once = (id: string, name: string, desc: string, reward: number, test: Feat['test'], hint?: string): Feat => ({ id, name, desc, reward, test, hint });

/** Nights in other worlds are not acts, and finishing one is not finishing the show. */
const bigTop = (test: (r: RunSummary) => boolean): Feat['test'] => (r) => !r.place && test(r);
const finish = (place: PlaceId, name: string): Feat => once(`${place}1`, name, `Finish ${PLACES[place].name.replace(/^The/, 'the')}.`, 40, (r) => r.place === place && r.won);

export const FEATS: Feat[] = [
  count('firstRing', 'Lasso not included', 'Close a ring.', 5, 1, (l) => l.loops),
  count('perfect10', 'Compass not included', 'Close 10 perfect rings.', 20, 10, (l) => l.perfects),
  once('boss1', 'A weight off', 'Beat Big Bertha.', 25, (_r, l) => (l.bosses.bertha ?? 0) > 0),
  once('combo10', 'Cannot stop, will not stop', 'Reach a combo of 10.', 25, (r) => r.bestCombo >= 10),
  count('fullHouse5', 'Standing room only', 'Make 5 Full Houses.', 25, 5, (l) => l.hands.fullHouse ?? 0),
  once('act6', 'After the intermission', 'Reach Act 6.', 30, bigTop((r) => r.act >= 6)),
  count('goose3', 'Wild goose chase', 'Catch 3 Golden Geese.', 30, 3, (l) => l.caught.goose ?? 0),
  once('win1', 'The show went on', 'Finish the show.', 60, bigTop((r) => r.won)),
  once('critic1', 'Two thumbs, both up', 'Beat The Critic.', 40, (_r, l) => (l.bosses.critic ?? 0) > 0),
  count('grandParade1', 'One of everything', 'Make a Grand Parade.', 15, 1, (l) => l.hands.grandParade ?? 0),
  count('quints1', 'Suspiciously identical', 'Make Quintuplets.', 20, 1, (l) => l.hands.quints ?? 0),
  count('pandemonium3', 'Fire marshal’s nightmare', 'Cause Pandemonium 3 times.', 30, 3, (l) => l.hands.pandemonium ?? 0),
  count('loops500', 'Dizzy yet?', 'Close 500 rings.', 40, 500, (l) => l.loops),
  count('caught1000', 'Head count', 'Round up 1,000 critters.', 50, 1000, (l) => sum(l.caught)),
  count('honk100', 'No hugs', 'Round up 100 Honks.', 20, 100, (l) => l.caught.honk ?? 0),
  count('bear50', 'Bear minimum', 'Round up 50 Brunos.', 20, 50, (l) => l.caught.bear ?? 0),
  count('bomb10', 'Fizz management', 'Ring 10 lit bombs.', 25, 10, (l) => l.caught.bomb ?? 0),
  once('spotless4', 'Hat insurance', 'Reach Act 4 without losing a hat.', 30, bigTop((r) => r.act >= 4 && r.hatsLost === 0)),
  once('overtime15', 'Time and a half', 'Clear an act after 15 seconds of overtime.', 25, (r) => r.maxOvertime >= 15),
  once('close20', 'By a whisker', 'Have 20 near misses in one show.', 20, (r) => r.closeCalls >= 20),
  count('cast5', 'Quick change', 'Perform as every ringleader.', 40, CHARACTER_IDS.length, (l) => CHARACTER_IDS.filter((c) => l.chars[c]).length),
  count('daily3', 'Season ticket', 'Perform 3 different daily shows.', 30, 3, (l) => l.dailies),
  once('midnight', 'Nocturnal', 'Finish a Midnight show or later.', 80, bigTop((r) => r.won && r.billing >= 3)),
  finish('harbour', 'Ship shape'),
  finish('lake', 'Ducks in a row'),
  finish('garden', 'Afraid of the light'),
  count('crickets10', 'Is this thing on?', 'Close 10 rings around nothing at all.', 10, 10, (l) => l.hands.empty ?? 0),
  count('unlucky13', 'Triskaidekaphile', 'Ring exactly thirteen.', 66, 1, (l) => l.hands.unlucky13 ?? 0, 'Twelve is fine. Fourteen is fine.'),
  count('cleanSweep1', 'Nobody left to clap', 'Ring every last critter on stage.', 40, 1, (l) => l.hands.cleanSweep ?? 0, 'Leave no one out.'),
  once('pigeonFriend', 'One of us', 'Close 10 empty rings in one show.', 25, (r) => r.secrets.includes('pigeonFriend'), 'Coo.'),
  once('pacifist', 'Conscientious objector', 'Go 30 seconds in Act 1 without closing a ring.', 15, (r) => r.secrets.includes('pacifist'), 'What if you simply did not?'),
  once('knock13', 'Nobody’s home', 'Knock on the emblem thirteen times.', 13, (_r, l) => l.knocks >= 13, 'Knock knock. Knock knock. Knock knock.'),
];
export const FEAT_BY_ID: Record<string, Feat> = Object.fromEntries(FEATS.map((f) => [f.id, f]));
