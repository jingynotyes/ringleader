import type { AudioApi } from '../types';
import { Band } from './music';
import { SfxDesk } from './sfx';
import { clamp, makeKit } from './synth';

type Track = Parameters<AudioApi['music']>[0];

/** Everything downstream of the sources. Works on any BaseAudioContext so it can be rendered offline. */
export function buildRig(ctx: BaseAudioContext) {
  const kit = makeKit(ctx);
  const gain = (v: number) => { const g = ctx.createGain(); g.gain.value = v; return g; };

  // master: glue compressor, then a soft clipper as the hard promise of never exceeding full scale
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -9; comp.knee.value = 6; comp.ratio.value = 10; comp.attack.value = 0.002; comp.release.value = 0.14;
  const half = gain(0.5), clip = ctx.createWaveShaper();
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 1024 - 1) * 2, a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27));
  }
  clip.curve = curve;
  const master = gain(0.8);
  master.connect(comp).connect(half).connect(clip).connect(ctx.destination);

  const sfxVol = gain(1), musicVol = gain(1);
  sfxVol.connect(master);
  const muffle = ctx.createBiquadFilter();
  muffle.type = 'lowpass'; muffle.frequency.value = 18000; muffle.Q.value = 0.4;
  const duckGain = gain(1), dipGain = gain(1), bandIn = gain(0.62);
  bandIn.connect(dipGain).connect(muffle).connect(duckGain).connect(musicVol).connect(master);

  const room = (level: number, dest: AudioNode) => {
    const c = ctx.createConvolver(), g = gain(level);
    c.buffer = kit.room;
    c.connect(g).connect(dest);
    return c;
  };
  const band = new Band(kit, bandIn, room(0.7, bandIn));
  const sfxIn = gain(1), sfxSend = gain(0.14);
  sfxIn.connect(sfxVol);
  sfxIn.connect(sfxSend).connect(room(0.7, sfxVol));
  let dipEnd = 0;
  const dip = (sec: number) => {
    const t = ctx.currentTime;
    dipEnd = Math.max(dipEnd, t + sec);
    dipGain.gain.cancelScheduledValues(t);
    dipGain.gain.setTargetAtTime(0.45, t, 0.03);
    dipGain.gain.setTargetAtTime(1, dipEnd, 0.3);
  };
  return { band, desk: new SfxDesk(kit, [sfxIn], dip), sfxVol, musicVol, muffle, duckGain };
}

let ctx: AudioContext | null = null;
let rig: ReturnType<typeof buildRig> | null = null;
let broken = false;
let wakeAt = -1e9;
let track: Track = 'none';
let vol = { music: 0.7, sfx: 0.9 };
let level = 0;
let ducked = false;

const safely = (fn: () => void) => { try { fn(); } catch (e) { if (import.meta.env?.DEV) console.warn('[audio]', e); } };
const taper = (v: number) => clamp(Number.isFinite(v) ? v : 0, 0, 1) ** 1.6;
const hidden = () => typeof document !== 'undefined' && document.hidden;

function wake() {
  if (!ctx || ctx.state === 'running' || ctx.state === 'closed') return;
  wakeAt = performance.now();
  ctx.resume().catch(() => { /* needs a gesture; the next unlock() retries */ });
}
function pump() {
  if (!ctx || !rig || ctx.state !== 'running') return;
  // hidden tabs only get a timer tick about once a second, so write further ahead
  rig.band.pump(ctx.currentTime, hidden() ? 1.4 : 0.14);
}
function applyVolumes(tau: number) {
  if (!ctx || !rig) return;
  rig.musicVol.gain.setTargetAtTime(taper(vol.music), ctx.currentTime, tau);
  rig.sfxVol.gain.setTargetAtTime(taper(vol.sfx), ctx.currentTime, tau);
}
function applyDuck() {
  if (!ctx || !rig) return;
  rig.muffle.frequency.setTargetAtTime(ducked ? 480 : 18000, ctx.currentTime, ducked ? 0.08 : 0.15);
  rig.duckGain.gain.setTargetAtTime(ducked ? 0.5 : 1, ctx.currentTime, 0.12);
}

export const audio: AudioApi = {
  unlock() {
    safely(() => {
      if (broken) return;
      if (!ctx) {
        const AC = typeof window === 'undefined' ? undefined : window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) { broken = true; return; }
        try {
          ctx = new AC({ latencyHint: 'interactive' });
          rig = buildRig(ctx);
        } catch (e) { broken = true; ctx = null; rig = null; throw e; }
        rig.musicVol.gain.value = taper(vol.music);
        rig.sfxVol.gain.value = taper(vol.sfx);
        applyDuck();
        rig.band.intensity(level);
        rig.band.set(track, ctx.currentTime);
        setInterval(() => safely(pump), 25);
        document.addEventListener('visibilitychange', () => safely(() => { if (hidden()) pump(); else wake(); }));
      }
      wake();
    });
  },
  play(id, intensity = 0) {
    if (!ctx || !rig || vol.sfx <= 0) return;
    // while suspended the clock is frozen: queued sounds would all fire together on resume
    if (ctx.state !== 'running' && performance.now() - wakeAt > 300) return;
    safely(() => rig!.desk.play(id, intensity, ctx!.currentTime));
  },
  setVolumes(music, sfx) { vol = { music, sfx }; safely(() => applyVolumes(0.03)); },
  music(t) {
    if (t === track) return;
    track = t;
    safely(() => { if (ctx && rig) rig.band.set(t, ctx.currentTime); });
  },
  setIntensity(v) { level = clamp(Number.isFinite(v) ? v : 0, 0, 1); rig?.band.intensity(level); },
  duck(on) { if (on === ducked) return; ducked = on; safely(applyDuck); },
};
