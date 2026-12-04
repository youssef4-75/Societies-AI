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
    from: 1,
    to: 6,
    color: '#8C6A43',
    labelAt: [0, -2.6],
    motif: 'attention',
  },
  {
    id: 'generative',
    name: 'The Generative Era',
    years: '2020 – 2024',
    motto: 'Machines that write, draw and talk.',
    from: 7,
    to: 12,
    color: '#B5552E',
    labelAt: [0.5, -7.0],
    motif: 'generative',
  },
  {
    id: 'alignment',
    name: 'The Risk Era',
    years: '2025 – 2027',
    motto: 'Every step forward carries a cost.',
    from: 13,
    to: 18,
    color: '#5E7536',
    labelAt: [6.0, -1.5],
    motif: 'alignment',
  },
  {
    id: 'agents',
    name: 'The Future Era',
    years: '2028 – 2035',
    motto: 'Steering power toward the common good.',
    from: 19,
    to: 21,
    color: '#34507F',
    labelAt: [8.7, -3.5],
    motif: 'agents',
  },
];

export const UTOPIA_COLOR = '#D19A2A';

export function eraOfCell(index: number): Era | undefined {
  return ERAS.find((e) => index >= e.from && index <= e.to);
}
