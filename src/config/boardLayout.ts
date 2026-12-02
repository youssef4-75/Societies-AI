/**
 * Shape of the board path. The path starts at cell 0 and each move adds `count`
 * cells in a direction (R = right, L = left, U = up, D = down).
 * The total of all counts must be BOARD_SIZE - 1.
 */
export type Dir = 'R' | 'L' | 'U' | 'D';

export const PATH_MOVES: [Dir, number][] = [
  ['R', 6],
  ['U', 6],
  ['R', 5],
  ['D', 3],
  ['R', 4],
  ['U', 5],
  ['L', 3],
  ['U', 2],
  ['R', 5],
];

/** Size of a tile and distance between tile centres, in board pixels. */
export const TILE = 112;
export const STEP = 134;
/** Empty margin around the path inside the board. */
export const BOARD_PADDING = 260;
