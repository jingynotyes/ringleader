// Original tunes. Melody tokens are `Note.length` (`-` = rest); a bar is `bar` units long.
// Chords: one entry per bar, `X>Y` = change halfway.

export type Lead = 'organ' | 'reed' | 'glock' | 'vibes' | 'bone' | 'tuba' | 'piccolo';
export interface Tune { mel: string; chords: string; reply?: string }
export interface Section {
  tune: string; lead: Lead;
  /** second instrument doubling the lead */
  double?: Lead; octave?: number;
  /** chance that a note gets a galop-style repeated ornament */
  frill?: number;
  /** stop-time: bass and stabs only on the downbeat */
  stop?: boolean;
  /** play countermelody / drums regardless of intensity */
  counter?: boolean; quiet?: boolean;
}
export interface Song {
  bpm: number; bar: number; perBeat: number;
  style: 'oompah' | 'waltz' | 'stomp' | 'vamp';
  swing?: number; gain: number;
  tunes: Record<string, Tune>;
  form: Section[];
  /** transposition applied on each pass through the form */
  keys: number[];
}

const show: Song = {
  bpm: 138, bar: 8, perBeat: 4, style: 'oompah', gain: 1, keys: [0, 2, -2, 3, 0, -3],
  tunes: {
    intro: {
      chords: 'D7 D7 D7 D7',
      mel: `D5.1 D5.1 D5.2 D5.2 F#5.2 | A5.2 F#5.2 A5.4 | C6.1 B5.1 A5.1 F#5.1 D5.2 E5.2 | F#5.2 D5.2 D5.2 -.2`,
    },
    A: {
      chords: 'G G E7 E7 A7 D7 G D7 G G E7 E7 C Cm G>D7 G',
      mel: `D5.2 B4.1 D5.1 G5.2 D5.2 | B5.2 A5.1 G5.1 D5.4 | E5.2 D5.1 E5.1 G#5.2 E5.2 | B5.2 G#5.2 E5.4 |
        C#5.2 E5.2 A5.3 G5.1 | F#5.2 E5.2 D5.2 C5.2 | B4.2 D5.2 G5.2 -.2 | D5.1 E5.1 F#5.1 D5.1 A5.2 D5.2 |
        D5.2 B4.1 D5.1 G5.2 D5.2 | B5.2 A5.1 G5.1 D5.4 | E5.2 D5.1 E5.1 G#5.2 E5.2 | B5.2 G#5.2 E5.4 |
        E5.2 G5.2 C6.3 B5.1 | C6.2 G5.2 Eb5.4 | D5.2 G5.2 F#5.1 E5.1 F#5.1 A5.1 | G5.2 D5.1 D5.1 G5.2 -.2`,
    },
    B: {
      chords: 'Em Em B7 B7 B7 B7 Em Em Em E7 Am Am G A7 D7 D7',
      mel: `E5.1 F#5.1 G5.1 A5.1 B5.2 B5.2 | C6.2 B5.2 G5.4 | D#5.1 E5.1 F#5.1 G5.1 A5.2 A5.2 | B5.2 A5.2 F#5.4 |
        B4.2 D#5.2 F#5.2 A5.2 | G5.1 F#5.1 E5.1 D#5.1 F#5.2 B4.2 | E5.2 G5.2 B5.2 G5.2 | E5.4 -.2 B4.2 |
        E5.1 F#5.1 G5.1 A5.1 B5.2 B5.2 | D6.2 B5.2 G#5.4 | C6.2 A5.1 B5.1 C6.2 A5.2 | E5.2 A5.2 C6.4 |
        B5.2 G5.2 D5.2 G5.2 | C#6.2 A5.2 G5.2 E5.2 | F#5.1 G5.1 A5.1 B5.1 C6.2 A5.2 | D6.2 D5.2 D5.2 -.2`,
    },
    C: {
      chords: 'C C E7 E7 Am Am C7 C7 F F#o C A7 D7 G7 C C',
      mel: `G5.6 E5.2 | C5.4 G5.4 | G#5.6 B5.2 | E5.8 | A5.6 E5.2 | C5.4 E5.4 | Bb5.4 A5.2 G5.2 | E5.8 |
        F5.2 A5.2 C6.4 | C6.2 A5.2 D#5.4 | E5.2 G5.2 C6.4 | B5.2 A5.2 C#5.4 |
        D5.2 F#5.2 A5.2 C6.2 | B5.4 F5.2 D5.2 | E5.2 G5.2 C6.4 | C6.2 G5.2 C5.2 -.2`,
    },
    D: {
      chords: 'G G Eb7 Eb7 G G A7 D7',
      mel: `G3.1 -.1 G3.1 A3.1 B3.2 D4.2 | -.8 | Eb3.1 -.1 Eb3.1 F3.1 G3.2 Bb3.2 | -.8 |
        G3.1 -.1 G3.1 A3.1 B3.2 D4.2 | -.8 | A3.2 C#4.2 E4.2 G4.2 | F#4.2 D4.2 D3.2 -.2`,
      reply: `-.8 | D6.1 B5.1 D6.1 G6.1 D6.2 -.2 | -.8 | Bb5.1 G5.1 Bb5.1 Eb6.1 Db6.2 -.2 | -.8 | G6.1 D6.1 B5.1 D6.1 G6.2 -.2 | -.8 | -.4 D6.1 E6.1 F#6.2`,
    },
  },
  form: [
    { tune: 'intro', lead: 'organ', double: 'bone', octave: 0 },
    { tune: 'A', lead: 'organ' },
    { tune: 'A', lead: 'organ', double: 'piccolo', frill: 0.35 },
    { tune: 'B', lead: 'reed' },
    { tune: 'A', lead: 'organ', double: 'glock', counter: true },
    { tune: 'D', lead: 'tuba', stop: true },
    { tune: 'C', lead: 'reed', quiet: true },
    { tune: 'C', lead: 'organ', double: 'glock', counter: true },
    { tune: 'intro', lead: 'bone', octave: -12, stop: true },
    { tune: 'B', lead: 'organ', double: 'reed', frill: 0.25 },
    { tune: 'A', lead: 'glock', quiet: true, stop: true },
    { tune: 'A', lead: 'organ', double: 'piccolo', frill: 0.5, counter: true },
  ],
};

const menu: Song = {
  bpm: 94, bar: 6, perBeat: 2, style: 'waltz', gain: 1, keys: [0, 0, -2],
  tunes: {
    A: {
      chords: 'Dm Dm Bb A7 Gm Dm Eø A7 Dm Dm Eb Eb Gm A7 Dm Dm',
      mel: `A5.3 G#5.1 A5.2 | F5.4 D5.2 | D5.2 F5.2 Bb5.2 | A5.3 G5.1 E5.2 | G5.3 F#5.1 G5.2 | F5.4 D5.2 | E5.2 G5.2 Bb5.2 | A5.6 |
        A5.3 G#5.1 A5.2 | D6.4 A5.2 | Bb5.3 A5.1 G5.2 | Eb5.6 | G5.2 Bb5.2 D6.2 | C#6.3 Bb5.1 A5.1 E5.1 | D5.6 | D5.4 -.2`,
    },
    B: {
      chords: 'F F C7 C7 Gm C7 F F Bb Bo F D7 Gm A7 Dm A7',
      mel: `C6.4 A5.2 | F5.4 A5.2 | G5.2 Bb5.2 E5.2 | G5.6 | Bb5.4 G5.2 | E5.2 D5.2 C5.2 | A5.3 G5.1 F5.2 | C5.6 |
        D5.2 F5.2 Bb5.2 | B5.3 A5.1 G#5.2 | A5.2 F5.2 C5.2 | F#5.4 D5.2 | G5.2 Bb5.2 D6.2 | C#6.4 A5.2 | F5.2 E5.2 D5.2 | C#5.3 -.1 A4.2`,
    },
    V: { chords: 'Dm Dm Eb Dm', mel: `-.6 | -.4 A5.1 F5.1 | G5.2 Bb5.2 Eb6.2 | D6.4 -.2` },
  },
  form: [
    { tune: 'V', lead: 'glock', quiet: true },
    { tune: 'A', lead: 'glock', quiet: true },
    { tune: 'A', lead: 'organ', double: 'glock' },
    { tune: 'B', lead: 'reed', counter: true },
    { tune: 'V', lead: 'glock', stop: true },
    { tune: 'A', lead: 'organ', octave: -12, counter: true },
    { tune: 'B', lead: 'glock', double: 'organ' },
  ],
};

const boss: Song = {
  bpm: 164, bar: 8, perBeat: 4, style: 'stomp', gain: 1, keys: [0, 1, -2, 2],
  tunes: {
    A: {
      chords: 'Cm Cm Db Db Cm Cm G7 G7 Fm Fm Cm Cm Ab Db G7 G7',
      mel: `C5.3 Eb5.1 G5.4 | Gb5.2 F5.2 Eb5.2 C5.2 | Db5.3 F5.1 Ab5.4 | G5.1 Ab5.1 G5.1 F5.1 Db5.4 | C5.3 Eb5.1 G5.2 C6.2 | B5.2 C6.2 G5.4 | F5.2 D5.2 B4.2 G4.2 | B4.2 D5.2 F5.2 G5.2 |
        Ab5.3 F5.1 C5.2 F5.2 | Ab5.2 G5.2 F5.4 | G5.3 Eb5.1 C5.2 Eb5.2 | G5.2 F5.2 Eb5.4 | C6.2 Ab5.2 Eb5.2 Ab5.2 | F5.2 Ab5.2 Db6.4 | B5.1 C6.1 B5.1 G5.1 F5.2 D5.2 | G5.2 G4.2 G4.2 -.2`,
    },
    B: {
      chords: 'Cm Cm Cm Cm Ab Ab G7 G7',
      mel: `C4.2 C4.1 C4.1 Eb4.2 C4.2 | Gb4.4 F4.2 Eb4.2 | C4.2 C4.1 C4.1 G4.2 Eb4.2 | F4.2 Gb4.1 F4.1 Eb4.4 | Ab3.2 C4.2 Eb4.2 Ab4.2 | Gb4.2 F4.2 Eb4.2 C4.2 | B3.2 D4.2 F4.2 Ab4.2 | G4.4 G3.2 -.2`,
      reply: `-.8 | -.4 C6.1 Gb5.1 C6.2 | -.8 | -.4 Eb6.1 C6.1 Gb5.2 | -.8 | -.4 Eb6.1 C6.1 Ab5.2 | -.8 | -.2 B5.1 D6.1 F6.1 D6.1 B5.2`,
    },
    C: {
      chords: 'Fm Fm Bb7 Bb7 Eb Eb G7 G7',
      mel: `Ab5.4 C6.4 | F5.2 G5.2 Ab5.4 | Ab5.4 D6.4 | Bb5.2 Ab5.2 F5.4 | G5.4 Bb5.4 | Eb5.2 F5.2 G5.4 | F5.2 G5.2 Ab5.2 B5.2 | D6.4 B5.2 G5.2`,
    },
  },
  form: [
    { tune: 'B', lead: 'bone', stop: true },
    { tune: 'A', lead: 'organ' },
    { tune: 'A', lead: 'organ', double: 'reed', frill: 0.3 },
    { tune: 'B', lead: 'bone' },
    { tune: 'B', lead: 'bone', double: 'reed', counter: true },
    { tune: 'C', lead: 'reed' },
    { tune: 'C', lead: 'organ', double: 'piccolo', counter: true },
    { tune: 'A', lead: 'organ', double: 'bone', octave: 0, counter: true },
    { tune: 'B', lead: 'tuba', stop: true, quiet: true },
    { tune: 'A', lead: 'reed', double: 'glock', frill: 0.2 },
  ],
};

const draft: Song = {
  bpm: 112, bar: 8, perBeat: 2, style: 'vamp', swing: 0.3, gain: 1, keys: [0, -2, 3],
  tunes: {
    V: { chords: 'Am7 D9 Am7 D9', mel: `-.8 | -.8 | -.8 | -.4 A5.1 C6.1 -.2` },
    A: {
      chords: 'Am7 D9 Am7 D9 F7 E7 Am7 E7',
      mel: `-.2 E5.1 G5.1 A5.2 -.1 G5.1 | F#5.3 D5.1 -.4 | -.2 E5.1 G5.1 A5.1 C6.2 B5.1 | A5.1 F#5.3 -.4 | A5.2 -.1 Eb5.1 C5.2 A4.2 | G#4.2 B4.1 D5.3 -.2 | E5.1 C5.1 -.1 A4.3 -.2 | -.4 B4.1 D5.1 F5.1 G#5.1`,
    },
    B: {
      chords: 'Dm7 G7 Cmaj7 F7 Bø E7 Am7 E7',
      mel: `F5.2 -.1 A5.1 C6.2 A5.2 | B5.3 F5.1 -.4 | E5.2 -.1 G5.1 B5.2 G5.2 | A5.3 Eb5.1 -.4 | D5.1 F5.1 A5.2 -.1 B5.1 A5.2 | G#5.2 F5.1 E5.1 D5.2 B4.2 | C5.2 E5.1 A5.3 -.2 | -.8`,
    },
  },
  form: [
    { tune: 'V', lead: 'vibes', quiet: true },
    { tune: 'A', lead: 'vibes' },
    { tune: 'A', lead: 'vibes', double: 'reed', octave: 0 },
    { tune: 'B', lead: 'vibes', counter: true },
    { tune: 'A', lead: 'reed', octave: -12 },
    { tune: 'V', lead: 'vibes' },
    { tune: 'B', lead: 'glock', counter: true },
    { tune: 'A', lead: 'vibes', double: 'glock' },
  ],
};

export type TrackId = 'menu' | 'show' | 'boss' | 'draft';
export const SONGS: Record<TrackId, Song> = { menu, show, boss, draft };

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const acc = (s: string) => (s === '#' ? 1 : s === 'b' ? -1 : 0);
export interface Note { at: number; len: number; m: number }
export interface Chord { root: number; tones: number[] }

/** → one array of notes per bar */
export function parseMelody(src: string): Note[][] {
  return src.split('|').map((bar) => {
    let at = 0;
    const out: Note[] = [];
    for (const tok of bar.trim().split(/\s+/)) {
      const m = /^(?:-|([A-G])([#b]?)(\d))\.(\d+)$/.exec(tok);
      if (!m) continue;
      const len = +m[4];
      if (m[1]) out.push({ at, len, m: PC[m[1]] + acc(m[2]) + 12 * (+m[3] + 1) });
      at += len;
    }
    return out;
  });
}

const QUAL: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 9: [0, 4, 10, 14], o: [0, 3, 6, 9], ø: [0, 3, 6, 10],
};
export function parseChords(src: string): Chord[][] {
  return src.split(/\s+/).map((bar) => bar.split('>').map((c) => {
    const m = /^([A-G])([#b]?)(.*)$/.exec(c)!;
    return { root: (PC[m[1]] + acc(m[2]) + 12) % 12, tones: QUAL[m[3]] ?? QUAL[''] };
  }));
}
