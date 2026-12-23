import type { Held, HeldId, Rarity } from '../types';
import { CRATE_ODDS, CRATE_PRICE, HELD, HELD_IDS } from '../content';
import { getSave, setSave, type Save } from './save';

/** What the player takes into a normal show. */
export const carried = (s: Save): Held | null => (s.held && s.items[s.held] ? { id: s.held, level: s.items[s.held]! } : null);

/** Not owned yet, or still has a level to gain. Crates never hold anything else, so none is ever wasted. */
const winnable = (s: Save) => HELD_IDS.filter((id) => (s.items[id] ?? 0) < HELD[id].levels.length);
export const crateEmpty = (s: Save) => !winnable(s).length;

/** The real chance of each rarity, in percent, given what is left to win. */
export function crateOdds(s: Save): Record<Rarity, number> {
  const left = winnable(s), odds: Record<Rarity, number> = { common: 0, rare: 0, legendary: 0 };
  for (const id of left) odds[HELD[id].rarity] = CRATE_ODDS[HELD[id].rarity];
  const all = odds.common + odds.rare + odds.legendary || 1;
  return { common: (odds.common / all) * 100, rare: (odds.rare / all) * 100, legendary: (odds.legendary / all) * 100 };
}

export interface Prize extends Held { /** picked up because the player had nothing in hand */ taken: boolean }

/** Pure: pays for a crate and opens it. Null when it cannot be afforded or there is nothing left to win. */
export function openCrate(prev: Save, random: () => number = Math.random): { save: Save; prize: Prize } | null {
  if (prev.tickets < CRATE_PRICE || crateEmpty(prev)) return null;
  const odds = crateOdds(prev), order: Rarity[] = ['legendary', 'rare', 'common'];
  let roll = random() * 100;
  const possible = order.filter((r) => odds[r] > 0);
  const rarity = possible.find((r) => (roll -= odds[r]) < 0) ?? possible[possible.length - 1];
  const list = winnable(prev).filter((id) => HELD[id].rarity === rarity);
  const id = list[Math.floor(random() * list.length)];
  const prize: Prize = { id, level: (prev.items[id] ?? 0) + 1, taken: !prev.held };
  return {
    prize,
    save: { ...prev, tickets: prev.tickets - CRATE_PRICE, crates: prev.crates + 1, items: { ...prev.items, [id]: prize.level }, held: prev.held ?? id },
  };
}

/** Opens one for the player. The result is saved at once, so reloading the page cannot undo a bad roll. */
export function buyCrate(): Prize | null {
  const r = openCrate(getSave());
  if (r) setSave(r.save);
  return r?.prize ?? null;
}

/** Carry this item, or put it down if it is already in hand. */
export const toggleHeld = (id: HeldId) => setSave((s) => ({ ...s, held: s.held === id || !s.items[id] ? null : id }));
