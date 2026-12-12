import { TEAM_COUNT } from '../content/teams';
import { shuffle, type Rng } from './random';

/** Random, as-even-as-possible split (sizes differ by at most 1). */
export function distributePlayers(players: string[], rng: Rng, teamCount: number = TEAM_COUNT): string[][] {
  const shuffled = shuffle(players, rng);
  const groups: string[][] = Array.from({ length: teamCount }, () => []);
  shuffled.forEach((p, i) => groups[i % teamCount].push(p));
  // Shuffle group order too so the "extra" players don't always land on the first colors.
  return shuffle(groups, rng);
}

/** Splits an imported text file into names: one per line, trimmed, blank lines ignored. */
export function parseNamesFile(text: string): string[] {
  return text
    .replace(/^ï»¿/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

/** Adds names that are not already present (case-insensitive). */
export function mergeNames(existing: string[], incoming: string[]): { players: string[]; added: number; skipped: number } {
  const seen = new Set(existing.map((n) => n.toLowerCase()));
  const players = [...existing];
  let added = 0;
  for (const raw of incoming) {
    const name = raw.trim().slice(0, 40);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    players.push(name);
    added++;
  }
  return { players, added, skipped: incoming.length - added };
}

function key(groups: string[][]): string {
  return groups.map((g) => [...g].sort().join('|')).join('||');
}

/** Like distributePlayers but guarantees a different result from `previous` when one exists. */
export function redistributePlayers(
  players: string[],
  previous: string[][],
  rng: Rng,
  teamCount: number = TEAM_COUNT,
): string[][] {
  const prevKey = key(previous);
  let next = distributePlayers(players, rng, teamCount);
  for (let i = 0; i < 50 && key(next) === prevKey; i++) next = distributePlayers(players, rng, teamCount);
  return next;
}
