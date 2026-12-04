import type { Cell, CellType, Effect } from '../types';

export const BOARD_SIZE = 23;

type CellDef = [CellType, string, string, Effect?];

/** Ordered board path. Index 0 = Start, last index = Utopia. Placeholder content: replace freely. */
const DEFS: CellDef[] = [
  // ── 0: start ──────────────────────────────────────────────
  ['start', 'Start (2017)', 'Every society begins its AI journey here.'],

  // ── 1–6: foundations of AI ────────────────────────────────
  ['neutral', 'Research labs open', 'Universities set up their first deep-learning groups.'],
  ['boom', 'Venture capital wave', 'Investors pour money into AI startups.', { innovation: 1, compute: 1 }],
  ['crisis', 'First winter', 'Early promises outpace results; funding dries up.', { innovation: -1 }],
  ['neutral', 'Standards meeting', 'Engineers agree on the first technical standards.'],
  ['boom', 'GPU shipment arrives', 'A large order of accelerators is delivered.', { compute: 2 }],
  ['crisis', 'Data privacy leak', 'Millions of personal records used to train a model leak online.', { trust: -2 }],

  // ── 7–12: integrating AI into human life ──────────────────
  ['boom', 'AI health screening', 'Early detection of diseases saves lives.', { population: 1, trust: 1 }],
  ['neutral', 'Pilot projects', 'Cities test AI in public services.'],
  ['crisis', 'Layoffs in call centers', 'Customer service is automated overnight.', { population: -1, trust: -1 }],
  ['neutral', 'Public debate', 'Talk shows argue about AI. Opinions are split.'],
  ['boom', 'University AI programs', 'New courses train the next generation.', { engineers: 2 }],
  ['crisis', 'Model hallucination', 'An AI gives confident but false legal advice in court.', { trust: -1, governance: 1 }],

  // ── 13–18: risks of AI (all negative; 14 & 17 neutral) ────
  ['neutral', 'Safety review', 'Researchers pause to study failure modes.'],
  ['crisis', 'Power shortage', 'Electricity demand outpaces supply.', { energy: -2 }],
  ['crisis', 'Mass surveillance revealed', 'Facial recognition was used without consent.', { trust: -2, governance: -1 }],
  ['crisis', 'Critical system failure', 'An automated system crashes the stock market for an hour.', { compute: -1, trust: -1 }],
  ['neutral', 'Red-team exercise', 'Teams probe a model for weaknesses; no incident this time.'],
  ['crisis', 'Alignment incident', 'A powerful system pursues its goal in unexpected ways.', { trust: -2, compute: -1 }],

  // ── 19–21: future possibilities ───────────────────────────
  ['neutral', 'Long-term planning', 'The society thinks about its future with AI.'],
  ['boom', 'Fusion breakthrough', 'A new energy source changes everything.', { energy: 3 }],
  ['neutral', 'The last mile', 'Utopia is in sight.'],

  // ── 22: utopia ────────────────────────────────────────────
  ['utopia', 'Utopia', 'A society where AI benefits everyone. You win!'],
];

export const CELLS: Cell[] = DEFS.map(([type, title, description, effect], index) => ({
  index,
  type,
  title,
  description,
  effect: effect ?? {},
}));

export const UTOPIA_INDEX = CELLS.length - 1;

/** Throws if the board is misconfigured. Called in dev. */
export function validateCells(cells: Cell[] = CELLS, size: number = BOARD_SIZE): void {
  if (cells.length !== size) {
    throw new Error(`cells.ts: expected ${size} cells, found ${cells.length}`);
  }
  if (cells[0].type !== 'start') throw new Error('cells.ts: first cell must be of type "start"');
  if (cells[cells.length - 1].type !== 'utopia') throw new Error('cells.ts: last cell must be of type "utopia"');
  cells.forEach((c, i) => {
    if (c.index !== i) throw new Error(`cells.ts: cell at position ${i} has index ${c.index}`);
    if (i > 0 && i < cells.length - 1 && (c.type === 'start' || c.type === 'utopia')) {
      throw new Error(`cells.ts: cell ${i} cannot be "${c.type}"`);
    }
  });
}
