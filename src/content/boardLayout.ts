/**
 * Board rendering metrics. Node positions live on each cell (`grid` in
 * content/cells.ts); board shape is a graph (main route + two shortcut branches).
 */
/** Size of a tile and distance between tile centres, in board pixels. */
export const TILE = 112;
export const STEP = 134;
/** Columns of the main-route snake (src/content/cells.ts). */
export const BOARD_COLS = 8;
/** Vertical units between snake rows â€” the gap rows host branch lanes. */
export const ROW_GAP = 3;
/** Empty margin around the map inside the board. */
export const BOARD_PADDING = 260;
