// Headless soak: npm run stress -- 200   (or: npm run stress -- 200 1000 to start from show 1000)
import { randomCase, stress } from './stress';

declare const process: { argv: string[]; exitCode?: number };
const N = Number(process.argv[2] ?? 100), from = Number(process.argv[3] ?? 1), peak: Record<string, number> = {};
let failed = 0, cleared = 0, seconds = 0;
for (let i = from; i < from + N; i++) {
  try {
    const r = stress(randomCase(i));
    cleared += r.cleared; seconds += r.seconds;
    for (const [k, v] of Object.entries(r.peak)) peak[k] = Math.max(peak[k] ?? 0, v);
  } catch (e) { failed++; console.error(`show ${i} failed:`, e, JSON.stringify(randomCase(i))); }
}
console.log(`${N} random shows, ${failed} failed. ${cleared} acts cleared in ${Math.round(seconds / 60)} minutes of play. Most on stage at once:`, peak);
if (failed || !(N > 0)) process.exitCode = 1;
