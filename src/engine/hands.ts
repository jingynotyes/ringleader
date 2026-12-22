import { HANDS, SPECIES } from '../content';
import type { CritterKind, HandId } from '../types';

function classify(c: number[]): HandId {
  const s = [...c].sort((a, b) => b - a);
  const kinds = s.filter((v) => v > 0).length;
  if (s[0] >= 5) return 'quints';
  if (kinds >= 5) return 'grandParade';
  if (s[0] >= 4) return 'fabFour';
  if (s[0] >= 3 && s[1] >= 2) return 'fullHouse';
  if (kinds >= 4) return 'parade';
  if (s[0] >= 3) return 'triple';
  if (s[1] >= 2) return 'doubleDate';
  if (s[0] >= 2) return 'doubleAct';
  return kinds >= 2 ? 'oddCouple' : 'solo';
}

/** Best hand for what's inside a ring. `left` = catchable critters still on stage outside it. */
export function evaluate(kinds: CritterKind[], left: number): HandId {
  const n = kinds.length;
  if (!n) return 'empty';
  if (n === 13) return 'unlucky13';
  if (n >= 6 && left === 0) return 'cleanSweep';
  if (n >= 10) return 'pandemonium';
  const counts = SPECIES.map((s) => kinds.filter((k) => k === s).length);
  let best: HandId = 'solo';
  const tryWild = (i: number) => {
    if (i === 0) {
      const h = classify(counts);
      if (HANDS[h].mult > HANDS[best].mult) best = h;
      return;
    }
    for (let s = 0; s < 5; s++) { counts[s]++; tryWild(i - 1); counts[s]--; }
  };
  tryWild(Math.min(4, kinds.filter((k) => k === 'wild').length));
  if (best === 'solo' && n > 1) best = 'oddCouple';
  return best;
}
