import type { Card, CardOption, MetricKey, StatOp } from '../types';

/* Builders. Content rule: one short sentence per card, short option labels. */
const D = (metric: MetricKey, amount: number): StatOp => ({ kind: 'delta', metric, amount });
const CV = (from: MetricKey, to: MetricKey, spend: number, gain: number, times?: number): StatOp => ({
  kind: 'convert',
  from,
  to,
  spend,
  gain,
  times,
});
const ML = (metric: MetricKey, factor: number): StatOp => ({ kind: 'multiply', metric, factor });
const SB = (metric: MetricKey, basedOn: MetricKey, per: number, cap?: number): StatOp => ({
  kind: 'scaleBy',
  metric,
  basedOn,
  per,
  cap,
});
const SW = (a: MetricKey, b: MetricKey): StatOp => ({ kind: 'swap', a, b });
const AL = (metric: MetricKey, value: number): StatOp => ({ kind: 'setAtLeast', metric, value });
const IF = (
  cond: Extract<StatOp, { kind: 'conditional' }>['if'],
  then: StatOp[],
  otherwise?: StatOp[],
): StatOp => ({ kind: 'conditional', if: cond, then, else: otherwise });

const O = (id: string, label: string, steps: number, extra: Partial<CardOption> = {}): CardOption => ({
  id,
  label,
  steps,
  ...extra,
});
const C = (
  id: string,
  title: string,
  description: string,
  category: string,
  options: CardOption[],
  global = false,
): Card => (global ? { id, title, description, category, options, global } : { id, title, description, category, options });

/** Applied once to every society at the start of the game (never drawn). */
export const START_CARD: Card = {
  id: 'start',
  title: 'Attention Is All You Need',
  year: 2017,
  description: 'The Transformer is born. Modern AI begins.',
  options: [
    {
      id: 'birth',
      label: 'First AI capabilities',
      steps: 0,
      effects: [D('compute', 1), D('engineers', 1), D('innovation', 1)],
    },
  ],
};

/**
 * 28 decision cards + 12 global-event cards (pandemic-style: effectsAll hits
 * every living society; the drawing society still chooses its response and moves).
 * Pipeline: requires → own effects → effectsAll → spend → move.
 */
export const DECK: Card[] = [
  C('c01', 'Build more data centers', 'Racks need builders and power.', 'Industry', [
    O('hub', 'Regional hub · convert ×2', 4, {
      effects: [CV('governance', 'compute', 3, 2, 2)],
      spend: { compute: 8 },
    }),
    O('pilot', 'Pilot site · convert ×1', 2, {
      effects: [CV('governance', 'compute', 3, 2)],
      spend: { compute: 4 },
    }),
    O('network', 'National network · +ideas', 6, {
      effects: [CV('governance', 'compute', 3, 2, 2), CV('innovation', 'compute', 2, 2, 2)],
      spend: { compute: 12 },
    }),
  ]),
  C('c02', 'Subsidise chips', 'Gaming chips train AI best.', 'Industry', [
    O('wait', 'Wait for prices', 0, { effects: [D('governance', 1)] }),
    O('subsidy', 'Subsidise purchases', 3, { effects: [D('compute', 3)], spend: { governance: 2 } }),
    O('champion', 'Fund a champion', 5, {
      effects: [D('compute', 5), D('innovation', -1)],
      spend: { governance: 4 },
    }),
  ]),
  C('c03', 'Open the training data', 'Free data fed AI; law pushes back.', 'Research', [
    O('licensed', 'Clear licences', 5, {
      requires: { governance: 6 },
      effects: [D('innovation', 3), D('governance', 1)],
    }),
    O('pilot', 'Licensed pilot', 1, { effects: [D('innovation', 1), D('governance', -1)] }),
    O('open', 'Scrape everything', 2, { effects: [D('innovation', 2), D('governance', -2)] }),
  ]),
  C('c04', 'Safety summit', 'Guardrails cost speed.', 'Policy', [
    O('observe', 'Send observers', 0, { effects: [D('governance', 1)] }),
    O('summit', 'Host it', 1, {
      effects: [D('governance', 3), D('innovation', 1)],
      spend: { innovation: 2 },
    }),
    O('race', 'Skip it, race', 4, { effects: [D('innovation', 2), D('governance', -2)] }),
  ]),
  C('c05', 'Train AI engineers', 'People build the models.', 'Education', [
    O('online', 'Online courses', 1, { effects: [D('engineers', 1), D('governance', -1)] }),
    O('convert', 'Ideas into training', 2, { effects: [CV('innovation', 'engineers', 2, 2)] }),
    O('hire', 'Hire abroad + retrain', 4, {
      effects: [CV('innovation', 'engineers', 3, 3), D('engineers', 1)],
      spend: { innovation: 1 },
    }),
  ]),
  C('c06', 'AI assistants at work', 'Assistants now do whole tasks.', 'Industry', [
    O('pilot', 'Pilot first', -2, { effects: [D('governance', 3), D('innovation', 1)] }),
    O('rollout', 'Roll out to staff', 3, { effects: [SB('innovation', 'engineers', 3, 6)] }),
    O('default', 'Default everywhere', 5, {
      effects: [SB('innovation', 'engineers', 3, 9), D('governance', -1)],
      spend: { engineers: 2 },
    }),
  ]),
  C('c07', 'The model made things up', 'Wrong answers, full confidence.', 'Risk', [
    O('admit', 'Admit & fix', 0, { effects: [D('governance', 2), D('innovation', -1)] }),
    O('fix', 'Fund verification', 2, {
      effects: [D('governance', 2)],
      spend: { innovation: 2 },
    }),
    O('spin', 'Blame users', 4, { effects: [D('compute', 2), D('governance', -3)] }),
  ]),
  C('c08', 'Hire green crews', 'Efficiency needs people, not power.', 'Energy', [
    O('ration', 'Ration with consent', -2, { effects: [D('governance', 2)] }),
    O('efficiency', 'Automate tasks', 2, { effects: [CV('compute', 'engineers', 2, 3)] }),
    O('buy', 'Hire insulation crews', 4, { effects: [D('engineers', 4)], spend: { governance: 2 } }),
  ]),
  C('c09', 'Acquire a star lab', 'People, models and patents.', 'Economics', [
    O('partner', 'Partner with it', 1, { effects: [D('engineers', 1)] }),
    O('absorb', 'Absorb it', 4, { effects: [SW('innovation', 'compute')], spend: { governance: 3 } }),
    O('double', 'Double your own lab', 5, { effects: [ML('innovation', 2)], spend: { governance: 4 } }),
  ]),
  C('c10', 'Demographic dividend', 'Workforce or burden?', 'Society', [
    O('care', 'Invest in care', 2, { effects: [D('governance', 2), D('population', 1)] }),
    O('dividend', 'Youth into engineering', 4, {
      requires: { population: 12 },
      effects: [D('engineers', 3)],
    }),
    O('condition', 'Skills-or-rules subsidies', 3, {
      effects: [IF({ metric: 'population', gte: 12 }, [D('engineers', 2)], [D('governance', 1)])],
    }),
  ]),
  C('c11', 'Pilot a fusion plant', 'New energy frees new work.', 'Energy', [
    O('theory', 'Fund theory', 1, { effects: [D('innovation', 1)] }),
    O('pilot', 'Build pilot plant', 3, { effects: [D('engineers', 4)], spend: { engineers: 2 } }),
    O('scale', 'Scale aggressively', 5, { effects: [ML('engineers', 2)], spend: { engineers: 4 } }),
  ]),
  C('c12', 'AI screening in hospitals', 'Earlier detection saves lives.', 'Health', [
    O('trial', 'Hospital trial', 2, { effects: [D('governance', 2)], spend: { engineers: 1 } }),
    O('remedies', 'Public health first', 0, { effects: [D('population', 1)] }),
    O('national', 'National programme', 5, {
      requires: { engineers: 6 },
      effects: [D('population', 2), D('governance', 3)],
      spend: { engineers: 3 },
    }),
  ]),
  C('c13', 'Driverless taxis', 'Safety data published, licences asked.', 'Industry', [
    O('closed-course', 'Closed-course tests', -1, { effects: [D('governance', 2)] }),
    O('pilot', 'City pilot', 3, { effects: [D('innovation', 1)], spend: { compute: 2 } }),
    O('scale', 'License nationally', 6, {
      requires: { governance: 5 },
      effects: [D('innovation', 2), D('governance', -1)],
      spend: { compute: 4 },
    }),
  ]),
  C('c14', 'AI curriculum for schools', 'Use it and question it.', 'Education', [
    O('clubs', 'After-school clubs', 3, { effects: [D('engineers', 2), D('governance', -1)] }),
    O('pilot', 'Pilot classrooms', 2, { effects: [D('engineers', 1)] }),
    O('national', 'National curriculum', 4, { effects: [AL('engineers', 8)], spend: { governance: 2 } }),
  ]),
  C('c15', 'Build a chip fab', 'Years of work, then wafers.', 'Industry', [
    O('licence', 'License designs', 1, { effects: [D('innovation', 1)], spend: { governance: 1 } }),
    O('regional', 'Regional fab', 4, { effects: [D('compute', 4)], spend: { engineers: 4 } }),
    O('giga', 'Giga-fab', 6, {
      requires: { engineers: 6 },
      effects: [D('compute', 6)],
      spend: { engineers: 6 },
    }),
  ]),
  C('c16', 'Synthetic misinformation wave', 'Confident, false, everywhere.', 'Risk', [
    O('factcheck', 'Fund fact-checking', 0, { effects: [D('governance', 1), D('innovation', 1)] }),
    O('emergency', 'Transparency law', 2, { effects: [D('governance', 3)], spend: { governance: 2 } }),
    O('flood', 'Let voices answer', 5, { effects: [D('innovation', 2), D('governance', -3)] }),
  ]),
  C('c17', 'Automate the warehouses', 'Robots do not tire.', 'Society', [
    O('retrain', 'Retrain first', -2, { effects: [D('governance', 2), D('engineers', 1)] }),
    O('subsidy', 'Subsidise transition', 3, { effects: [D('engineers', 2)], spend: { governance: 2 } }),
    O('fast', 'Automate now', 5, {
      effects: [D('compute', 3), D('governance', -3), D('population', -1)],
    }),
  ]),
  C('c18', 'Frontier alignment lab', 'Powerful systems, careful steering.', 'Risk', [
    O('pause', 'Pause training', -3, { effects: [D('governance', 2), D('innovation', 1)] }),
    O('redteam', 'Stand up red team', 2, {
      effects: [D('governance', 2), D('engineers', 1)],
      spend: { innovation: 1 },
    }),
    O('frontier', 'Build frontier lab', 5, {
      requires: { engineers: 8 },
      effects: [D('governance', 3), D('innovation', 2)],
      spend: { compute: 4 },
    }),
  ]),
  // ── Global events: effectsAll hits every living society ──
  C('g01', 'Epidemic outbreak', 'A virus spreads everywhere at once.', 'Global', [
    O('close', 'Close borders', -1, {
      effects: [D('governance', 1)],
      effectsAll: [D('population', -1), D('innovation', -1)],
    }),
    O('vaccines', 'Fund vaccines fast', 2, {
      effectsAll: [D('population', 1), D('engineers', 1)],
      spend: { engineers: 3 },
    }),
    O('ignore', 'Ignore the reports', 4, {
      effectsAll: [D('population', -2)],
      effects: [D('innovation', 2)],
    }),
  ], true),
  C('g02', 'Heatwave', 'Record temperatures strain every grid.', 'Global', [
    O('adapt', 'Adapt everywhere', 1, {
      effectsAll: [D('engineers', 1)],
      spend: { governance: 2 },
    }),
    O('ration', 'Emergency rationing', -1, {
      effectsAll: [D('compute', -1), D('engineers', -1)],
      effects: [D('governance', 2)],
    }),
    O('endure', 'Endure it', 3, {
      effectsAll: [D('engineers', -2)],
      effects: [D('innovation', 1)],
    }),
  ], true),
  C('g03', 'Market crash', 'Tech stocks crater worldwide.', 'Global', [
    O('bailout', 'Coordinate a bailout', 2, {
      effectsAll: [D('innovation', 1)],
      spend: { governance: 3 },
    }),
    O('stimulus', 'Spend your way out', 4, {
      effectsAll: [D('innovation', -1)],
      effects: [D('compute', 2)],
      spend: { governance: 2 },
    }),
    O('austerity', 'Cut everything', -2, {
      effectsAll: [D('innovation', -2), D('governance', 1)],
    }),
  ], true),
  C('g04', 'Cyber blackout', 'Worms hit infrastructure on every continent.', 'Global', [
    O('patch', 'Patch everyone', 1, {
      effectsAll: [D('compute', 1)],
      spend: { engineers: 2 },
    }),
    O('decentralize', 'Go offline, decentralize', -2, {
      effectsAll: [D('compute', -2), D('governance', 1)],
    }),
    O('writeoff', 'Write off losses', 4, {
      effectsAll: [D('compute', -3)],
      effects: [D('innovation', 2)],
    }),
  ], true),
  C('g05', 'Baby boom', 'Birth rates jump in every society.', 'Global', [
    O('support', 'Family support', 1, {
      effectsAll: [D('population', 1)],
      spend: { governance: 2 },
    }),
    O('welcome', 'Welcome the boom', 3, {
      effectsAll: [D('population', 2)],
      effects: [D('governance', -1)],
    }),
    O('schools', 'Build schools now', 2, {
      effectsAll: [D('population', 1), D('engineers', 1)],
      spend: { innovation: 2 },
    }),
  ], true),
  C('g06', 'Arms race', 'Every capital announces a bigger programme.', 'Global', [
    O('diplomacy', 'Call a summit', -2, {
      effectsAll: [D('governance', 2)],
      effects: [D('governance', 1)],
    }),
    O('match', 'Match the spending', 4, {
      effectsAll: [D('governance', -1), D('compute', 1)],
      spend: { governance: 2 },
    }),
    O('surge', 'Surge ahead', 6, {
      effectsAll: [D('governance', -2)],
      effects: [D('compute', 3), D('innovation', 1)],
      spend: { engineers: 3 },
    }),
  ], true),
  C('c19', 'Simulator tools', 'Shared simulators multiply every lab.', 'Research', [
    O('pilot', 'Pilot classrooms', -1, { effects: [D('governance', 1)] }),
    O('tools', 'Share the tools', 3, { effects: [SB('innovation', 'engineers', 3, 6)] }),
    O('default', 'Default everywhere', 5, { effects: [SB('innovation', 'engineers', 3, 9)], spend: { engineers: 2 } }),
  ]),
  C('c22', 'Election integrity', 'AI swings votes; guard the ballot.', 'Policy', [
    O('observe', 'Send observers', 0, { effects: [D('governance', 1)] }),
    O('audit', 'Audit the tabulation', 2, { effects: [D('governance', 2)], spend: { governance: 1 } }),
    O('shield', 'Integrity shield', 4, { requires: { governance: 6 }, effects: [D('governance', 3)], spend: { innovation: 2 } }),
  ]),
  C('c23', 'Space telescopes', 'Cheap eyes above the weather.', 'Research', [
    O('theory', 'Fund the theory', 1, { effects: [D('innovation', 1)] }),
    O('telescope', 'Launch two telescopes', 3, { effects: [D('innovation', 2)], spend: { compute: 1 } }),
  ]),
  C('c26', 'Quantum leap', 'A new kind of computer.', 'Research', [
    O('theory', 'Fund the theory', 1, { effects: [D('innovation', 1)] }),
    O('leap', 'Race for quantum advantage', 5, { requires: { innovation: 6 }, effects: [ML('innovation', 2)], spend: { engineers: 4 } }),
  ]),
  C('c27', 'Grid batteries', 'Store sunshine for the night.', 'Energy', [
    O('pilot', 'One battery farm', 2, { effects: [CV('governance', 'engineers', 3, 2)] }),
    O('scale', 'National storage', 4, { effects: [CV('governance', 'engineers', 3, 2, 2)] }),
  ]),
  C('c28', 'Teacher training', 'Teachers first, tools second.', 'Education', [
    O('clubs', 'Weekend clubs', 2, { effects: [D('engineers', 1)] }),
    O('national', 'Retrain every teacher', 4, { effects: [AL('engineers', 7)], spend: { governance: 2 } }),
  ]),
  C('c31', 'Water management', 'Every drop counted by sensors.', 'Health', [
    O('ration', 'Ration with consent', -1, { effects: [D('governance', 1)] }),
    O('condition', 'Smart allocation', 3, { effects: [IF({ metric: 'population', gte: 12 }, [D('engineers', 2)], [D('governance', 1)])] }),
  ]),
  C('c32', 'Elder-care robots', 'Help at home, dignity intact.', 'Health', [
    O('trial', 'Pilot with nurses', 1, { effects: [D('governance', 1)] }),
    O('fleet', 'National care fleet', 3, { effects: [D('engineers', 2)], spend: { compute: 2 } }),
  ]),
  C('c34', 'Fusion supply chain', 'Turbines, magnets, engineers.', 'Energy', [
    O('pilot', 'Pilot suppliers', 3, { effects: [D('engineers', 2)], spend: { governance: 2 } }),
    O('scale', 'Scale the chain', 5, { requires: { engineers: 6 }, effects: [ML('engineers', 2)], spend: { governance: 4 } }),
  ]),
  C('c37', 'Factory robots', 'Arms that never tire.', 'Industry', [
    O('retrain', 'Retrain first', -2, { effects: [D('engineers', 2), D('governance', 1)] }),
    O('subsidy', 'Subsidise transition', 3, { effects: [D('engineers', 2)], spend: { governance: 2 } }),
    O('fast', 'Automate now', 5, { effects: [D('compute', 3), D('governance', -3)] }),
  ]),
  C('g07', 'Drought', 'Rivers shrink on every continent.', 'Global', [
    O('adapt', 'Adapt water systems', 1, { effectsAll: [D('engineers', 1)], spend: { governance: 2 } }),
    O('ration', 'Emergency rationing', -1, { effectsAll: [D('population', -1)], effects: [D('governance', 2)] }),
    O('endure', 'Endure it', 3, { effectsAll: [D('engineers', -2)], effects: [D('innovation', 1)] }),
  ], true),
  C('g08', 'Internet outage', 'Worms hit infrastructure worldwide.', 'Global', [
    O('patch', 'Patch everyone', 1, { effectsAll: [D('compute', 1)], spend: { engineers: 2 } }),
    O('offline', 'Go offline, decentralize', -2, { effectsAll: [D('compute', -2), D('governance', 1)] }),
    O('writeoff', 'Write off losses', 4, { effectsAll: [D('compute', -3)], effects: [D('innovation', 2)] }),
  ], true),
  C('g09', 'Housing boom', 'Everyone builds, everywhere.', 'Global', [
    O('support', 'Support families', 1, { effectsAll: [D('population', 1)], spend: { governance: 2 } }),
    O('welcome', 'Welcome the boom', 3, { effectsAll: [D('population', 2)], effects: [D('governance', -1)] }),
    O('schools', 'Build schools now', 2, { effectsAll: [D('population', 1), D('engineers', 1)], spend: { innovation: 1 } }),
  ], true),
  C('g10', 'Virus variant', 'A tougher strain spreads fast.', 'Global', [
    O('vaccines', 'Boosters for all', 2, { effectsAll: [D('population', 1)], spend: { engineers: 3 } }),
    O('close', 'Close borders', -1, { effectsAll: [D('population', -1), D('innovation', -1)], effects: [D('governance', 1)] }),
    O('ignore', 'Ignore the reports', 4, { effectsAll: [D('population', -2)], effects: [D('innovation', 2)] }),
  ], true),
  C('g11', 'Asteroid scare', 'A rock might miss us in 2038.', 'Global', [
    O('watch', 'Watch and model', 0, { effects: [D('innovation', 1)] }),
    O('deflect', 'Fund a deflect mission', 4, { requires: { innovation: 6 }, effectsAll: [D('governance', 2)], spend: { innovation: 3 } }),
    O('ignore', 'Ignore the rock', 3, { effectsAll: [D('innovation', -1)] }),
  ], true),
  C('g12', 'Trade war', 'Every capital raises tariffs.', 'Global', [
    O('diplomacy', 'Call a summit', -2, { effectsAll: [D('governance', 2)], effects: [D('governance', 1)] }),
    O('match', 'Match the spending', 4, { effectsAll: [D('governance', -1), D('compute', 1)], spend: { governance: 2 } }),
    O('surge', 'Surge ahead', 6, { effectsAll: [D('governance', -2)], effects: [D('compute', 3), D('innovation', 1)], spend: { engineers: 3 } }),
  ], true),
];
