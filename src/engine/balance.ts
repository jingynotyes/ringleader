// Headless balance check: npm run balance -- 40 barnaby   (add a world to play there: npm run balance -- 40 barnaby lake)
import { PLACE_IDS, PROP_IDS } from '../content';
import type { CharacterId, PlaceId } from '../types';
import { Bot } from './bot';
import { Sim, type Host } from './sim';

const quiet = new Proxy({}, { get: () => () => {} }) as Host;
declare const process: { argv: string[] };
const N = Number(process.argv[2] ?? 40), char = (process.argv[3] ?? 'barnaby') as CharacterId, god = process.argv.includes('god'), place = PLACE_IDS.find((p) => process.argv.includes(p)) as PlaceId | undefined;
const acts: number[] = [], clears: Record<number, number[]> = {}, hands: Record<string, number> = {}, causes: Record<string, number> = {};
let tickets = 0, perfect = 0, loops = 0, close = 0, events = 0;
for (let i = 0; i < N; i++) {
  const host = { ...{}, } as Host;
  const h = new Proxy(host, { get: (_t, k) => k === 'emit' ? (e: { type: string }) => { if (e.type === 'event') events++; } : (quiet as never)[k] }) as Host;
  const s = new Sim({ ...(place && { place }), char, ribbon: 'classic', billing: 0, pool: PROP_IDS, seed: i * 7919 + 1, daily: null, mutators: [], startProps: [], tutorial: false }, 690, 392, h);
  s.god = god;
  const bot = new Bot();
  s.startAct(1);
  let t = 0;
  while (t < 1500 && s.hud.act < (place ? 8 : 13)) {
    t += 1 / 60; bot.step(s, 1 / 60); s.update(1 / 60);
    if (![s.p.x, s.p.y, s.hud.score, ...s.beasts.flatMap((b) => [b.x, b.y])].every(Number.isFinite)) throw new Error('NaN in sim');
    if (s.state === 'dead') break;
    if (s.state === 'clearing') {
      (clears[s.hud.act] ??= []).push(s.actT);
      s.rollDraft(); s.take(s.options[Math.floor(Math.random() * s.options.length)].id);
    }
  }
  const r = s.summary();
  acts.push(r.act); tickets += r.tickets; perfect += r.perfects; loops += r.loops; close += r.closeCalls;
  for (const [k, v] of Object.entries(r.hands)) hands[k] = (hands[k] ?? 0) + v!;
  causes[r.cause] = (causes[r.cause] ?? 0) + 1;
}
acts.sort((a, b) => a - b);
console.log('died by act', Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((a) => [a, acts.filter((x) => x === a).length])));
console.log({ char, medianAct: acts[N >> 1], p90: acts[Math.floor(N * 0.9)], max: acts[N - 1], ticketsPerRun: Math.round(tickets / N), perfect: (perfect / loops).toFixed(2), loops: loops / N, close: close / N, events: events / N });
console.log('clear secs', Object.fromEntries(Object.entries(clears).map(([k, v]) => [k, Math.round(v.reduce((a, b) => a + b, 0) / v.length)])));
console.log(hands, causes);
