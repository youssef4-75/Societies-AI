import { BOARD_PADDING, PATH_MOVES, STEP, TILE, type Dir } from '../config/boardLayout';

export interface Point {
  x: number;
  y: number;
}

const DELTA: Record<Dir, [number, number]> = { R: [1, 0], L: [-1, 0], U: [0, -1], D: [0, 1] };

/** Grid coordinates of every cell along the path. */
export function pathGrid(moves: [Dir, number][] = PATH_MOVES): [number, number][] {
  const out: [number, number][] = [[0, 0]];
  let [x, y] = [0, 0];
  for (const [dir, count] of moves) {
    const [dx, dy] = DELTA[dir];
    for (let i = 0; i < count; i++) {
      x += dx;
      y += dy;
      out.push([x, y]);
    }
  }
  return out;
}

export interface BoardGeometry {
  width: number;
  height: number;
  /** Centre of each cell, in board pixels. */
  cells: Point[];
  /** Converts grid units (as used in PATH_MOVES / eras) to board pixels. */
  toPx: (gx: number, gy: number) => Point;
}

export function computeGeometry(moves: [Dir, number][] = PATH_MOVES): BoardGeometry {
  const grid = pathGrid(moves);
  const minX = Math.min(...grid.map((g) => g[0]));
  const maxX = Math.max(...grid.map((g) => g[0]));
  const minY = Math.min(...grid.map((g) => g[1]));
  const maxY = Math.max(...grid.map((g) => g[1]));
  const offset = BOARD_PADDING + TILE / 2;
  const toPx = (gx: number, gy: number): Point => ({
    x: offset + (gx - minX) * STEP,
    y: offset + (gy - minY) * STEP,
  });
  return {
    width: (maxX - minX) * STEP + TILE + BOARD_PADDING * 2,
    height: (maxY - minY) * STEP + TILE + BOARD_PADDING * 2,
    cells: grid.map(([gx, gy]) => toPx(gx, gy)),
    toPx,
  };
}

/** True when no two cells share the same grid square. */
export function pathIsSimple(moves: [Dir, number][] = PATH_MOVES): boolean {
  const seen = new Set(pathGrid(moves).map(([x, y]) => `${x},${y}`));
  return seen.size === pathGrid(moves).length;
}
