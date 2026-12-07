import { STONE_COUNT } from '../config/initialState';
import type { Rng } from './random';

/**
 * Fate stones — the game's random movement source (formerly dice).
 * Roll a handful, reroll individual stones up to MAX_REROLLS times, then pick
 * one stone: its face value is how far the society moves. Cards never decide
 * movement; stones (and cell effects) do.
 */
export function rollStone(rng: Rng): number {
  return 1 + Math.floor(rng() * 6);
}

export function rollStones(rng: Rng, count: number = STONE_COUNT): number[] {
  return Array.from({ length: count }, () => rollStone(rng));
}

/** Rerolls exactly one stone; others keep their values. */
export function rerollOneStone(stones: number[], index: number, rng: Rng): number[] {
  if (index < 0 || index >= stones.length) throw new Error(`Invalid stone index ${index}`);
  return stones.map((v, i) => (i === index ? rollStone(rng) : v));
}
