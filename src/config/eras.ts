/**
 * Historical eras printed on the board. `from`/`to` are cell indexes (inclusive).
 * `labelAt` is where the era title is printed, in path grid units (same units as PATH_MOVES,
 * cell 0 is at [0, 0], up is negative).
 */
export interface Era {
  id: string;
  name: string;
  years: string;
  motto: string;
  from: number;
  to: number;
  color: string;
  labelAt: [number, number];
  motif: 'attention' | 'scaling' | 'generative' | 'agents' | 'alignment';
}

export const ERAS: Era[] = [
  {
    id: 'attention',
    name: 'The Attention Era',
    years: '2017 – 2019',
    motto: 'Transformers learn where to look.',
    from: 0,
    to: 6,
    color: '#8C6A43',
    labelAt: [1.2, -2.6],
    motif: 'attention',
  },
  {
    id: 'scaling',
    name: 'The Scaling Era',
    years: '2020 – 2022',
    motto: 'Bigger models, bigger data centres.',
    from: 7,
    to: 14,
    color: '#2F6F6A',
    labelAt: [7.4, -3.4],
    motif: 'scaling',
  },
  {
    id: 'generative',
    name: 'The Generative Era',
    years: '2022 – 2024',
    motto: 'Machines that write, draw and talk.',
    from: 15,
    to: 24,
    color: '#B5552E',
    labelAt: [1.4, -8.6],
    motif: 'generative',
  },
  {
    id: 'agents',
    name: 'The Agentic Era',
    years: '2025 – 2027',
    motto: 'Software that acts on its own.',
    from: 25,
    to: 32,
    color: '#34507F',
    labelAt: [15.65, -7.3],
    motif: 'agents',
  },
  {
    id: 'alignment',
    name: 'The Alignment Era',
    years: '2028 – 2035',
    motto: 'Steering power toward the common good.',
    from: 33,
    to: 38,
    color: '#5E7536',
    labelAt: [7.6, -10.6],
    motif: 'alignment',
  },
];

export const UTOPIA_COLOR = '#D19A2A';

export function eraOfCell(index: number): Era | undefined {
  return ERAS.find((e) => index >= e.from && index <= e.to);
}
