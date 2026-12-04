import { DICE_COUNT } from '../config/initialState';
import type { Rng } from './random';

export type Combination =
  | 'none'
  | 'pair'
  | 'twoPairs'
  | 'threeOfAKind'
  | 'smallStraight'
  | 'fullHouse'
  | 'fourOfAKind'
  | 'largeStraight'
  | 'fiveOfAKind';

/** Bonus multiplier per power level (tunable). */
export const MULTIPLIERS = [0, 1, 2, 3] as const;

export const COMBO_POWER: Record<Combination, number> = {
  none: 0,
  pair: 1,
  twoPairs: 2,
  threeOfAKind: 2,
  smallStraight: 2,
  fullHouse: 3,
  fourOfAKind: 3,
  largeStraight: 3,
  fiveOfAKind: 3,
};

export function rollDie(rng: Rng): number {
  return 1 + Math.floor(rng() * 6);
}

export function rollDice(rng: Rng, count: number = DICE_COUNT): number[] {
  return Array.from({ length: count }, () => rollDie(rng));
}

/** Rerolls exactly one die; others keep their values. */
export function rerollOne(dice: number[], index: number, rng: Rng): number[] {
  if (index < 0 || index >= dice.length) throw new Error(`Invalid die index ${index}`);
  return dice.map((v, i) => (i === index ? rollDie(rng) : v));
}

function hasRun(values: Set<number>, length: number): boolean {
  for (let start = 1; start + length - 1 <= 6; start++) {
    let ok = true;
    for (let v = start; v < start + length; v++) if (!values.has(v)) ok = false;
    if (ok) return true;
  }
  return false;
}

/** Detects the best combination and returns its power as the rounded dice sum. */
export function detectCombination(dice: number[]): { combination: Combination; power: number } {
  // TODO: Implement the actual combination detection logic.
  const counts = new Map<number, number>();
  dice.forEach((d) => counts.set(d, (counts.get(d) ?? 0) + 1));
  const c = [...counts.values()].sort((a, b) => b - a);
  const unique = new Set(dice);
  const sum_of = Math.round(dice.reduce((acc, d) => acc + d, 0)/10) + 1;

  const candidates: Combination[] = [];
  if (c[0] === 5) candidates.push('fiveOfAKind');
  if (c[0] === 4) candidates.push('fourOfAKind');
  if (c[0] === 3 && c[1] === 2) candidates.push('fullHouse');
  if (unique.size === 5 && hasRun(unique, 5)) candidates.push('largeStraight');
  if (c[0] === 3) candidates.push('threeOfAKind');
  if (c[0] === 2 && c[1] === 2) candidates.push('twoPairs');
  if (hasRun(unique, 4)) candidates.push('smallStraight');
  if (c[0] >= 2) candidates.push('pair');

  let best: Combination = 'none';
  for (const cand of candidates) if (COMBO_POWER[cand] > COMBO_POWER[best]) best = cand;

  const power = Math.round(dice.reduce((acc, d) => acc + d, 0));
  return { combination: best, power: sum_of };
}

export function computeBonus(baseAmount: number, power: number): number {
  const multiplier = MULTIPLIERS[power] ?? 0;
  return baseAmount * multiplier;
}