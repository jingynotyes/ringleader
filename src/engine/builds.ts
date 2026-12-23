// Does each kind of build pay off? npm run builds -- 100   (or: npm run builds -- 100 variety, or: npm run builds -- 100 variety luck)
// The bot drafts from real cards, swaps included, taking what its build wants. Every build plays the same shows.
// With "luck" it plays the same way but drafts at random, which shows how much is the props and how much is the riding.
import { PROPS, PROP_IDS } from '../content';
import type { PropId } from '../types';
import { Bot, type Style } from './bot';
import { makeRng } from './math';
import { Sim } from './sim';
import { config, quietHost } from './stress';

declare const process: { argv: string[] };
const NEW: PropId[] = ['cattleCall', 'starTreatment', 'typecast', 'mixedNuts', 'openAuditions', 'longParade', 'closeShave', 'excuseMe', 'noNet', 'shortSpan', 'peanutGallery', 'clownCar'];
/** most wanted first */
const BUILDS: Record<string, { style: Style; want: PropId[]; pool?: PropId[] }> = {
  random: { style: 'any', want: [] },
  classic: { style: 'any', want: ['doubleFeature', 'hatTrick', 'encoreEcho', 'pieTin', 'bigTips', 'perfectionist', 'magnetFinish'], pool: PROP_IDS.filter((p) => !NEW.includes(p)) },
  specialist: { style: 'specialist', want: ['typecast', 'starTreatment', 'cattleCall', 'pieTin', 'magnetFinish', 'wildCard', 'bigTips'] },
  variety: { style: 'variety', want: ['longParade', 'mixedNuts', 'openAuditions', 'wildCard', 'magnetFinish', 'longRibbon'] },
  daredevil: { style: 'daredevil', want: ['noNet', 'excuseMe', 'closeShave', 'whistle', 'doubleFeature', 'hatTrick'] },
  small: { style: 'small', want: ['clownCar', 'peanutGallery', 'shortSpan', 'bigTips', 'twinBilling', 'crowdPleaser'] },
};
const N = Number(process.argv[2] ?? 100), only = process.argv[3], luck = process.argv[4] === 'luck', CAP = 60, DT = 1 / 60;

for (const [name, build] of Object.entries(BUILDS)) {
  const b = luck ? { ...build, want: [] } : build;
  if (only && !only.split(',').includes(name)) continue;
  const secs: number[][] = Array.from({ length: 9 }, () => []), late: number[] = Array(9).fill(0), owned: Partial<Record<PropId, number>> = {};
  let reached = 0;
  for (const god of [true, false]) for (let i = 0; i < N; i++) {
    const pick = makeRng(i * 104729 + 3);
    Math.random = makeRng(i * 31 + 5);
    const s = new Sim({ ...config({ seed: i * 7919 + 1 }), pool: b.pool ?? PROP_IDS }, 690, 392, quietHost()), bot = new Bot(1, b.style);
    s.god = god;
    s.startAct(1);
    for (;;) {
      bot.step(s, DT); s.update(DT);
      if (s.state === 'dead') break;
      const stuck = s.state === 'act' && s.actT > (god ? CAP : 300);
      if (!stuck && s.state !== 'clearing') continue;
      if (god) { secs[s.hud.act - 1].push(Math.min(CAP, s.actT)); if (stuck) late[s.hud.act - 1]++; }
      if (s.hud.act === 9 || (stuck && !god)) break;
      s.rollDraft();
      const best = () => b.want.find((p) => s.options.some((o) => o.id === p));
      while (b.want.length && !best() && s.rerolls > 0) { s.rerolls--; s.rollDraft(); }
      s.take(best() ?? s.options[Math.floor(pick() * s.options.length)].id);
    }
    if (god) for (const p of s.hud.props) owned[p] = (owned[p] ?? 0) + 1;
    else reached += s.hud.act;
  }
  const mean = (a: number[]) => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
  console.log(`${name.padEnd(11)} secs per act ${secs.map((a) => String(mean(a)).padStart(3)).join('')}  | over ${CAP}s % ${late.map((n) => String(Math.round((n / N) * 100)).padStart(4)).join('')}  | mortal: act ${(reached / N).toFixed(2)}`);
  console.log(`            owned by act 9: ${b.want.map((p) => `${PROPS[p].name} ${((owned[p] ?? 0) / N).toFixed(1)}`).join(', ')}`);
}
