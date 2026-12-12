import { CELLS, EDGES } from '../content/cells';
import { BOARD_PADDING, STEP, TILE } from '../content/boardLayout';

export interface Point {
  x: number;
  y: number;
}

/**
 * The corner point of an orthogonal (Manhattan) road between two centres:
 * horizontal-then-vertical when the run is mostly horizontal, otherwise
 * vertical-then-horizontal. Roads are therefore only ever drawn moving
 * up/down/left/right â€” never diagonally.
 */
export function elbowPoint(a: Point, b: Point): Point {
  return Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? { x: b.x, y: a.y } : { x: a.x, y: b.y };
}

export interface BoardGeometry {
  width: number;
  height: number;
  /** Centre of each cell by id, in board pixels. */
  points: Record<string, Point>;
  /** Drawable segments (one per map edge). */
  segments: { a: Point; b: Point; toId: string; branchFamily: string }[];
  /** Converts grid units to board pixels. */
  toPx: (gx: number, gy: number) => Point;
}

export function computeGeometry(): BoardGeometry {
  const minGx = Math.min(...CELLS.map((c) => c.grid[0]));
  const minGy = Math.min(...CELLS.map((c) => c.grid[1]));
  const maxGx = Math.max(...CELLS.map((c) => c.grid[0]));
  const maxGy = Math.max(...CELLS.map((c) => c.grid[1]));
  const offset = BOARD_PADDING + TILE / 2;
  const toPx = (gx: number, gy: number): Point => ({
    x: offset + (gx - minGx) * STEP,
    y: offset + (gy - minGy) * STEP,
  });
  const points: Record<string, Point> = {};
  for (const c of CELLS) points[c.id] = toPx(c.grid[0], c.grid[1]);
  return {
    width: (maxGx - minGx) * STEP + TILE + BOARD_PADDING * 2,
    height: (maxGy - minGy) * STEP + TILE + BOARD_PADDING * 2,
    points,
    segments: EDGES.map((e) => ({
      a: points[e.from],
      b: points[e.to],
      toId: e.to,
      branchFamily: e.branchFamily,
    })),
    toPx,
  };
}

/** True when no two cells share a centre point. */
export function pointsAreUnique(geo: BoardGeometry = computeGeometry()): boolean {
  const seen = new Set(Object.values(geo.points).map((p) => `${p.x},${p.y}`));
  return seen.size === Object.keys(geo.points).length;
}
