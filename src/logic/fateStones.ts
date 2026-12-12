import { STONE_COUNT } from '../content/initialState';
import type { Rng } from './random';

/**
 * Fate stones â€” the game's random movement source (formerly dice).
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

export type Combination =
  | 'none'
  | 'pair'
  | 'twoPairs'
  | 'threeOfAKind'
  | 'smallStraight'
  | 'largeStraight'
  | 'fullHouse'
  | 'fourOfAKind'
  | 'fiveOfAKind';

/** Bonus stat points granted for each combination (player picks the stat). */
export const COMBO_BONUS: Record<Combination, number> = {
  none: 0,
  pair: 1,
  smallStraight: 1,
  twoPairs: 2,
  threeOfAKind: 2,
  largeStraight: 3,
  fullHouse: 3,
  fourOfAKind: 3,
  fiveOfAKind: 4,
};

export interface ComboResult {
  combination: Combination;
  amount: number;
  /** Stone indices forming the combination (for glow highlighting). */
  highlighted: number[];
}

export function detectCombination(stones: number[]): ComboResult {
  const byValue = new Map<number, number[]>();
  stones.forEach((v, i) => {
    const arr = byValue.get(v) ?? [];
    arr.push(i);
    byValue.set(v, arr);
  });
  const groups = [...byValue.values()].sort((a, b) => b.length - a.length);
  const unique = [...byValue.keys()].sort((a, b) => a - b);
  const findRun = (len: number): number[] | undefined => {
    for (let start = unique[0]; start + len - 1 <= 6; start++) {
      const run = Array.from({ length: len }, (_, k) => start + k);
      if (run.every((v) => byValue.has(v))) return run;
    }
    return undefined;
  };
  const result = (combination: Combination, highlighted: number[]): ComboResult => ({
    combination,
    amount: COMBO_BONUS[combination],
    highlighted,
  });
  const all = stones.map((_, i) => i);
  if (groups[0]?.length === 5) return result('fiveOfAKind', all);
  if (groups[0]?.length === 4) return result('fourOfAKind', groups[0]);
  if (groups[0]?.length === 3 && groups[1]?.length === 2) return result('fullHouse', all);
  const large = findRun(5);
  if (large) return result('largeStraight', all);
  if (groups[0]?.length === 3) return result('threeOfAKind', groups[0]);
  if (groups[0]?.length === 2 && groups[1]?.length === 2) return result('twoPairs', [...groups[0], ...groups[1]].sort((a, b) => a - b));
  const small = findRun(4);
  if (small) return result('smallStraight', small.map((v) => byValue.get(v)![0]).sort((a, b) => a - b));
  if (groups[0]?.length === 2) return result('pair', groups[0]);
  return result('none', []);
}
