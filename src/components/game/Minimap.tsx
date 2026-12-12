import { useRef, type PointerEvent as RPointerEvent } from 'react';
import { CELL_TYPES } from '../../content/cellTypes';
import { CELLS } from '../../content/cells';
import { TILE } from '../../content/boardLayout';
import { UTOPIA_COLOR, eraOfCell } from '../../content/eras';
import { elbowPoint, type BoardGeometry, type Point } from '../../logic/layout';
import type { Team } from '../../types';
import { pawnPoint } from './BoardWorld';
import type { Cam } from './useCamera';

interface Props {
  geo: BoardGeometry;
  cam: Cam;
  view: { w: number; h: number };
  teams: Team[];
  activeId: string;
  onNavigate: (pt: Point, smooth: boolean) => void;
}

const WIDTH = 230;

/** Fixed overview of the whole board with the camera rectangle. Click or drag to move the camera. */
export function Minimap({ geo, cam, view, teams, activeId, onNavigate }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const height = (WIDTH * geo.height) / geo.width;

  const toWorld = (e: RPointerEvent): Point => {
    const r = ref.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * geo.width, y: ((e.clientY - r.top) / r.height) * geo.height };
  };

  const vx = -cam.x / cam.s;
  const vy = -cam.y / cam.s;
  const vw = view.w / cam.s;
  const vh = view.h / cam.s;

  return (
    <div className="minimap" data-no-pan>
      <svg
        ref={ref}
        width={WIDTH}
        height={height}
        viewBox={`0 0 ${geo.width} ${geo.height}`}
        onPointerDown={(e) => {
          dragging.current = true;
          (e.target as Element).setPointerCapture?.(e.pointerId);
          onNavigate(toWorld(e), true);
        }}
        onPointerMove={(e) => dragging.current && onNavigate(toWorld(e), false)}
        onPointerUp={() => (dragging.current = false)}
        role="img"
        aria-label="Board overview"
      >
        <rect x="0" y="0" width={geo.width} height={geo.height} rx="40" className="minimap__paper" />
        {geo.segments.map((seg, i) => {
          const m = elbowPoint(seg.a, seg.b);
          return <polyline key={i} points={`${seg.a.x},${seg.a.y} ${m.x},${m.y} ${seg.b.x},${seg.b.y}`} className="minimap__road" strokeWidth={TILE * 0.55} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
        })}
        {CELLS.map((c) => {
          const p = geo.points[c.id];
          const s = c.type === 'utopia' ? TILE * 1.4 : TILE * 0.78;
          return (
            <rect
              key={c.id}
              x={p.x - s / 2}
              y={p.y - s / 2}
              width={s}
              height={s}
              rx={14}
              fill={c.type === 'neutral' ? CELL_TYPES[c.type].paper : CELL_TYPES[c.type].ink}
              stroke={eraOfCell(c.order)?.color ?? UTOPIA_COLOR}
              strokeWidth={10}
            />
          );
        })}
        {teams
          .filter((t) => !t.eliminated)
          .map((t) => {
            const p = pawnPoint(geo, teams, t);
            return (
              <circle
                key={t.id}
                cx={p.x}
                cy={p.y}
                r={t.id === activeId ? 62 : 44}
                fill={t.color}
                stroke="#1b1a17"
                strokeWidth={12}
                className={t.id === activeId ? 'minimap__active' : ''}
              />
            );
          })}
        <rect x={vx} y={vy} width={vw} height={vh} className="minimap__view" />
      </svg>
    </div>
  );
}
