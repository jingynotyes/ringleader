// A world: up to four friends in one show, connected browser to browser. One of them opened it, and runs the show.
// PeerJS's free public server only introduces them to each other. The game itself never goes through it.
import { useSyncExternalStore } from 'react';
import type { DataConnection, Peer } from 'peerjs';
import { RIBBON_IDS } from '../content';
import type { EngineApi, Look, PartyMember, PlaceId, RibbonId, RunConfig } from '../types';
import { isChar, isProp, isRibbon, type GuestMsg, type HostMsg } from '../engine/wire';
import { carried } from '../meta/crate';
import { getSave, parseHeld, parseLook, unlockedProps } from '../meta/save';

/** Raise this whenever the messages change, so that two versions of the game never try to play together. */
const VERSION = 2;
export const MAX_RIDERS = 4;
const PREFIX = 'ringleader-world-';
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so no words
const SILENCE = 12_000, KNOCK_FOR = 30_000;

export interface Member { char: PartyMember['char']; ribbon: RibbonId; look?: Look; you: boolean; /** already in the show that is on */ riding: boolean }
export interface World {
  status: 'none' | 'opening' | 'joining' | 'lobby';
  code: string;
  host: boolean;
  members: Member[];
  /** where the next show is. Null = the Big Top */
  place: PlaceId | null;
  /** a show is on */
  showing: boolean;
  /** what went wrong, or what is going on */
  note: string;
}
type PartyMsg =
  | { p: 'hello'; v: number; me: PartyMember }
  | { p: 'lobby'; members: Member[]; showing: boolean; place: PlaceId | null }
  | { p: 'no'; why: string }
  | { p: 'ping' }
  | { p: 'bye' };
interface Friend { conn: DataConnection; fast: RTCDataChannel | null; heard: number; me: PartyMember | null; seat: number }

const NONE: World = { status: 'none', code: '', host: false, members: [], place: null, showing: false, note: '' };
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
const newCode = () => [...crypto.getRandomValues(new Uint32Array(5))].map((n) => LETTERS[n % LETTERS.length]).join('');
const myself = (): PartyMember => { const s = getSave(); return { char: s.char, ribbon: s.ribbon, look: s.look, held: carried(s), pool: unlockedProps(s) }; };

/** Null for anything that is not a rider this version knows. */
export function readMember(v: unknown): PartyMember | null {
  const m = v as Partial<PartyMember> | null;
  if (!m || !isChar(m.char) || !isRibbon(m.ribbon) || !Array.isArray(m.pool)) return null;
  const pool = [...new Set(m.pool)].filter(isProp);
  return pool.length ? { char: m.char!, ribbon: m.ribbon!, look: parseLook(m.look), held: parseHeld(m.held), pool } : null;
}
/** Two riders with the same ribbon could not tell whose is whose, so the later one borrows another. */
export function sortRibbons(list: PartyMember[]): PartyMember[] {
  const used = new Set<RibbonId>();
  return list.map((m) => {
    const ribbon = used.has(m.ribbon) ? RIBBON_IDS.find((r) => !used.has(r) && !list.some((o) => o.ribbon === r)) ?? m.ribbon : m.ribbon;
    used.add(ribbon);
    return { ...m, ribbon };
  });
}

const brokerOptions = () => {
  const at = import.meta.env.VITE_BROKER as string | undefined; // host:port of a local server, for testing
  if (!at) return {};
  const [host, port] = at.split(':');
  return { host, port: Number(port), path: '/', secure: false };
};

export class Party {
  private world: World = NONE;
  private subs = new Set<() => void>();
  private peer: Peer | null = null;
  private friends: Friend[] = [];
  private beat = 0;
  /** goes up whenever we leave, so that anything still on its way knows it is too late */
  private life = 0;
  /** called when the host starts a show we are in */
  onShow: (cfg: RunConfig) => void = () => {};
  /** called when the host is gone while we were in their show */
  onLost: () => void = () => {};
  constructor(private engine: () => EngineApi | undefined) {
    addEventListener('pagehide', () => { if (this.world.status !== 'none') this.leave(); });
    // phones cut the line while you are off sending someone the code
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.redial(); });
  }

  get = () => this.world;
  on = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  private set(w: Partial<World>) { this.world = { ...this.world, ...w }; this.subs.forEach((f) => f()); }

  // ───────────── opening and joining ─────────────
  async open() {
    const life = this.reset({ status: 'opening', host: true });
    for (let tries = 0; tries < 4; tries++) {
      const code = newCode();
      const peer = await this.dial(life, PREFIX + code);
      if (life !== this.life) { if (peer !== 'taken') peer?.destroy(); return; }
      if (peer === 'taken') continue;
      if (!peer) break;
      this.peer = peer;
      peer.on('connection', (conn) => this.welcome(conn));
      this.startBeat();
      this.set({ status: 'lobby', code });
      this.tell();
      return;
    }
    this.fail('Could not start a party. Check your connection and try again.');
  }

  async join(text: string) {
    const code = cleanCode(text);
    const life = this.reset({ status: 'joining', code });
    const peer = await this.dial(life);
    if (life !== this.life) { if (peer !== 'taken') peer?.destroy(); return; }
    if (!peer || peer === 'taken') { this.fail('Could not get online. Check your connection and try again.'); return; }
    this.peer = peer;
    const until = Date.now() + KNOCK_FOR;
    const knock = () => {
      if (life !== this.life || this.friends.length) return;
      if (Date.now() > until) { this.fail(`Could not reach party ${code}. Check the code, and ask your friend to keep the game open.`); return; }
      const conn = peer.connect(PREFIX + code, { serialization: 'raw', reliable: true });
      const giveUp = setTimeout(() => { if (!conn.open) { conn.close(); again(); } }, 12_000);
      conn.on('open', () => {
        clearTimeout(giveUp);
        if (life !== this.life || this.friends.length) { conn.close(); return; }
        const f = this.meet(conn);
        this.friends = [f];
        this.startBeat();
        this.whisper(f, { p: 'hello', v: VERSION, me: myself() });
      });
    };
    let waiting = false;
    const again = () => { if (waiting) return; waiting = true; setTimeout(() => { waiting = false; knock(); }, 2500); };
    peer.on('error', (e) => { if (e.type === 'peer-unavailable') { if (life === this.life) this.set({ note: 'Looking for that party. Your friend needs to have the game open.' }); again(); } });
    knock();
  }

  leave(note = '') {
    const engaged = this.world.status !== 'none';
    for (const f of this.friends) this.whisper(f, { p: 'bye' });
    const peer = this.peer;
    this.life++;
    this.peer = null; this.friends = [];
    clearInterval(this.beat);
    // let the goodbyes out of the door first
    if (peer) setTimeout(() => peer.destroy(), 250);
    if (engaged || note) this.set({ ...NONE, note });
  }

  private reset(w: Partial<World>) { this.leave(); this.set({ ...NONE, ...w }); return this.life; }
  private fail(note: string) { this.leave(note); }

  /** Get on the introductions server. Null when it cannot be reached. */
  private async dial(life: number, id?: string): Promise<Peer | 'taken' | null> {
    try {
      const { Peer } = await import('peerjs');
      if (life !== this.life) return null;
      return await new Promise((done) => {
        const peer = id ? new Peer(id, { debug: 0, ...brokerOptions() }) : new Peer({ debug: 0, ...brokerOptions() });
        const late = setTimeout(() => { peer.destroy(); done(null); }, 15_000);
        peer.on('open', () => { clearTimeout(late); done(peer); });
        peer.on('error', (e) => {
          if (e.type === 'peer-unavailable') return;
          clearTimeout(late);
          if (e.type === 'unavailable-id') { peer.destroy(); done('taken'); } else done(null);
        });
        // friends already here stay connected. This is only so that new ones can still find us
        peer.on('disconnected', () => { setTimeout(() => { if (life === this.life) this.redial(); }, 3000); });
      });
    } catch { return null; }
  }
  private redial() {
    const p = this.peer;
    if (p && p.disconnected && !p.destroyed) try { p.reconnect(); } catch { /* it will be tried again */ }
  }

  // ───────────── talking ─────────────
  private meet(conn: DataConnection): Friend {
    const f: Friend = { conn, fast: null, heard: Date.now(), me: null, seat: 0 };
    const hear = (raw: unknown) => {
      if (typeof raw !== 'string' || raw.length > 400_000) return;
      f.heard = Date.now();
      let m: unknown;
      try { m = JSON.parse(raw); } catch { return; }
      if (m && typeof m === 'object') this.hear(f, m as PartyMsg | HostMsg | GuestMsg);
    };
    conn.on('data', hear);
    conn.on('close', () => this.lose(f));
    conn.on('error', () => {});
    try {
      // positions go stale in a moment, so a lost one is never worth waiting for
      f.fast = conn.peerConnection.createDataChannel('fast', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 });
      f.fast.onmessage = (e) => hear(e.data);
    } catch { /* everything can go the slow way */ }
    return f;
  }
  private post(f: Friend, raw: string, fast = false) {
    try {
      if (fast && f.fast?.readyState === 'open') { if (f.fast.bufferedAmount < 60_000) f.fast.send(raw); }
      else if (f.conn.open) f.conn.send(raw);
    } catch { /* on its way out: `lose` will follow */ }
  }
  private whisper(f: Friend, m: PartyMsg) { this.post(f, JSON.stringify(m)); }

  private hear(f: Friend, m: PartyMsg | HostMsg | GuestMsg) {
    if (!('p' in m)) {
      if (this.world.host) { if (f.seat) this.engine()?.receive(f.seat, m); return; }
      if (m.t === 'start') {
        this.set({ showing: true });
        this.onShow(m.cfg);
        this.engine()?.joinRun(m, { seat: m.seat, seats: (m.cfg.party?.length ?? 0) + 1, send: (g, _to, fast) => this.post(f, JSON.stringify(g), fast) });
      } else this.engine()?.receive(0, m);
      return;
    }
    if (m.p === 'bye') this.lose(f);
    else if (this.world.host) { if (m.p === 'hello') this.admit(f, m); }
    else if (m.p === 'lobby') this.set({ status: 'lobby', members: m.members, showing: m.showing, place: m.place, note: '' });
    else if (m.p === 'no') this.fail(m.why);
  }

  // ───────────── running a world ─────────────
  private welcome(conn: DataConnection) {
    conn.on('open', () => { if (this.world.host) this.friends.push(this.meet(conn)); else conn.close(); });
  }
  private admit(f: Friend, m: Extract<PartyMsg, { p: 'hello' }>) {
    const me = readMember(m.me);
    const no = (why: string) => { this.whisper(f, { p: 'no', why }); this.friends = this.friends.filter((o) => o !== f); setTimeout(() => f.conn.close(), 500); };
    if (m.v !== VERSION || !me) { no('You two have different versions of the game. Reload the page, both of you.'); return; }
    if (!f.me && this.friends.filter((o) => o.me).length >= MAX_RIDERS - 1) { no('That party is full.'); return; }
    f.me = me;
    this.tell();
  }
  /** Tell everyone who is here. */
  private tell() {
    if (!this.world.host) return;
    const guests = this.friends.filter((f) => f.me), showing = this.world.showing;
    const crew = sortRibbons([myself(), ...guests.map((f) => f.me!)]).map((m, i): Member => ({ char: m.char, ribbon: m.ribbon, look: m.look, you: false, riding: showing && (!i || guests[i - 1].seat > 0) }));
    const from = (seat: number) => crew.map((m, i) => ({ ...m, you: i === seat }));
    guests.forEach((f, i) => this.whisper(f, { p: 'lobby', members: from(i + 1), showing, place: getSave().crewPlace }));
    this.set({ members: from(0), place: getSave().crewPlace });
  }
  private lose(f: Friend) {
    if (!this.friends.includes(f)) return;
    this.friends = this.friends.filter((o) => o !== f);
    f.conn.close();
    if (this.world.host) { if (f.seat) this.engine()?.seatLeft(f.seat); this.tell(); return; }
    const was = this.world.showing;
    this.leave('Your friend closed their party.');
    if (was) this.onLost();
  }
  private startBeat() {
    clearInterval(this.beat);
    this.beat = window.setInterval(() => {
      for (const f of [...this.friends]) if (Date.now() - f.heard > SILENCE) this.lose(f); else this.whisper(f, { p: 'ping' });
    }, 2000);
  }

  /** Host: begin a show with everyone here. */
  start(): RunConfig | null {
    const e = this.engine();
    if (!e || !this.world.host || this.world.status !== 'lobby') return null;
    const guests = this.friends.filter((f) => f.me).slice(0, MAX_RIDERS - 1), s = getSave();
    this.friends.forEach((f) => { f.seat = 0; });
    guests.forEach((f, i) => { f.seat = i + 1; });
    const [me, ...party] = sortRibbons([myself(), ...guests.map((f) => f.me!)]);
    const cfg: RunConfig = { ...me, ...(s.crewPlace && { place: s.crewPlace }), billing: s.billing, seed: (Math.random() * 2 ** 32) >>> 0, daily: null, mutators: [], startProps: [], tutorial: false, ...(party.length && { party }) };
    this.set({ showing: true });
    this.onShow(cfg);
    e.startRun(cfg, {
      seat: 0, seats: guests.length + 1,
      send: (m, to, fast) => { const raw = JSON.stringify(m); for (const f of this.friends) if (f.seat && (to === undefined || f.seat === to)) this.post(f, raw, fast); },
    });
    this.tell();
    return cfg;
  }
  /** The show is over, and there may be another. */
  ended() {
    if (!this.world.showing) return;
    this.set({ showing: false });
    this.tell();
  }
  /** We changed clothes. */
  refresh() {
    if (this.world.status !== 'lobby') return;
    if (this.world.host) this.tell(); else for (const f of this.friends) this.whisper(f, { p: 'hello', v: VERSION, me: myself() });
  }
}

export const party = new Party(() => window.__ringleader?.engine);
export const useWorld = () => useSyncExternalStore(party.on, party.get);
