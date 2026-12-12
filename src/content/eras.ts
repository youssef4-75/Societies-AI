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
    to: 13,
    color: '#8C6A43',
    labelAt: [2, 1],
    motif: 'attention',
  },
  {
    id: 'generative',
    name: 'The Generative Era',
    years: '2020 – 2024',
    motto: 'Machines that write, draw and talk.',
    from: 14,
    to: 27,
    color: '#B5552E',
    labelAt: [6, -5],
    motif: 'generative',
  },
  {
    id: 'alignment',
    name: 'The Risk Era',
    years: '2025 – 2027',
    motto: 'Every step forward carries a cost.',
    from: 28,
    to: 41,
    color: '#5E7536',
    labelAt: [2, -10],
    motif: 'alignment',
  },
  {
    id: 'agents',
    name: 'The Future Era',
    years: '2028 – 2035',
    motto: 'Steering power toward the common good.',
    from: 42,
    to: 54,
    color: '#34507F',
    labelAt: [5, -17],
    motif: 'agents',
  },
];

export const UTOPIA_COLOR = '#D19A2A';

export function eraOfCell(index: number): Era | undefined {
  return ERAS.find((e) => index >= e.from && index <= e.to);
}
