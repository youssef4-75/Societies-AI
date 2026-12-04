/**
 * Shape of the board path. The path starts at cell 0 and each move adds `count`
 * cells in a direction (R = right, L = left, U = up, D = down).
 * The total of all counts must be BOARD_SIZE - 1.
 */
export type Dir = 'R' | 'L' | 'U' | 'D';

export const PATH_MOVES: [Dir, number][] = [
  ['R', 4], // 1–4   foundations: head out
  ['U', 6], // 5–6   foundations: climb
  ['R', 2], // 7–10  integration: move right
  ['D', 4], // 11–12 integration: dip down
  ['R', 2], // 13–15 risks: push through
  
  
  ['U', 3], // 19–21 future: climb
  ['R', 3], // 22    utopia
];

/** Size of a tile and distance between tile centres, in board pixels. */
export const TILE = 112;
export const STEP = 134;
/** Empty margin around the path inside the board. */
export const BOARD_PADDING = 260;
