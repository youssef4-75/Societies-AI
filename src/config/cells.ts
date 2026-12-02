import type { Cell, CellType, Effect } from '../types';

export const BOARD_SIZE = 40;

type CellDef = [CellType, string, string, Effect?];

/** Ordered board path. Index 0 = Start, last index = Utopia. Placeholder content: replace freely. */
const DEFS: CellDef[] = [
  ['start', 'Start (2017)', 'Every society begins its AI journey here.'],
  ['neutral', 'Research labs open', 'Universities set up their first deep-learning groups.'],
  ['boom', 'Venture capital wave', 'Investors pour money into AI startups.', { innovation: 1, compute: 1 }],
  ['crisis', 'Data privacy leak', 'Millions of personal records used to train a model leak online.', { trust: -2 }],
  ['policy', 'First ethics committee', 'A national committee starts reviewing AI uses.', { governance: 1 }],
  ['crisis', 'Power shortage', 'Electricity demand outpaces supply.', { energy: -2 }],
  ['boom', 'University AI programs', 'New courses train the next generation.', { engineers: 2 }],
  ['neutral', 'Public debate', 'Talk shows argue about AI. Opinions are split.'],
  ['neutral', 'Hackathon weekend', 'Students build prototypes over a weekend.'],
  ['boom', 'GPU shipment arrives', 'A large order of accelerators is delivered.', { compute: 2 }],
  ['crisis', 'Model hallucination', 'An AI gives confident but false legal advice in court.', { trust: -1, governance: 1 }],
  ['milestone', 'AI beats experts at Go', 'A system defeats the world champion. The public is amazed.', { innovation: 1, trust: 1 }],
  ['neutral', 'Industry conference', 'Companies show demos and share their roadmaps.'],
  ['crisis', 'Layoffs in call centers', 'Customer service is automated overnight.', { population: -1, trust: -1 }],
  ['boom', 'Solar farm online', 'A new solar farm powers the data centers.', { energy: 2 }],
  ['neutral', 'Pilot projects', 'Cities test AI in public services.'],
  ['policy', 'Transparency rules', 'AI-generated content must now be labelled.', { governance: 1, trust: 1 }],
  ['crisis', 'Voice-clone fraud', 'Scammers imitate relatives\' voices to steal money.', { trust: -2 }],
  ['neutral', 'Open forum', 'Citizens are invited to discuss AI priorities.'],
  ['boom', 'AI health screening', 'Early detection of diseases saves lives.', { population: 1, trust: 1 }],
  ['crisis', 'Drought and heat', 'Cooling data centers competes with drinking water.', { energy: -1, population: -1 }],
  ['neutral', 'Standards meeting', 'Engineers agree on technical standards.'],
  ['milestone', 'Language models pass exams', 'AI passes law and medical exams. Education must adapt.', { innovation: 1, engineers: 1 }],
  ['neutral', 'Media coverage', 'Journalists investigate how AI is used.'],
  ['boom', 'Startup ecosystem', 'Incubators help hundreds of AI startups launch.', { innovation: 2 }],
  ['crisis', 'Critical system failure', 'An automated system crashes the stock market for an hour.', { compute: -1, trust: -1 }],
  ['policy', 'AI Act adopted', 'A comprehensive law classifies AI systems by risk.', { governance: 2, innovation: -1 }],
  ['neutral', 'Quiet year', 'Progress continues steadily.'],
  ['boom', 'Talent returns home', 'Researchers come back to build local labs.', { engineers: 1, innovation: 1 }],
  ['crisis', 'Autonomous weapons scare', 'Military use of AI raises global alarm.', { trust: -1, population: -1 }],
  ['neutral', 'Citizens\' assembly', 'A randomly selected group debates AI rules.'],
  ['boom', 'Fusion breakthrough', 'A new energy source changes everything.', { energy: 3 }],
  ['crisis', 'Mass surveillance revealed', 'Facial recognition was used without consent.', { trust: -2, governance: -1 }],
  ['milestone', 'AI discovers new antibiotic', 'A model finds a molecule effective against resistant bacteria.', { population: 2 }],
  ['neutral', 'Long-term planning', 'The society thinks about its future with AI.'],
  ['boom', 'Universal AI access', 'Every citizen can use helpful AI tools.', { trust: 1, engineers: 1 }],
  ['crisis', 'Alignment incident', 'A powerful system pursues its goal in unexpected ways.', { trust: -2, compute: -1 }],
  ['policy', 'Global cooperation', 'Societies share safety research openly.', { governance: 1, trust: 1 }],
  ['neutral', 'The last mile', 'Utopia is in sight.'],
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
