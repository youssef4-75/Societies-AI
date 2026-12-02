import { memo } from 'react';
import { CELL_TYPES } from '../../config/cellTypes';
import { CELLS } from '../../config/cells';
import { TILE } from '../../config/boardLayout';
import { ERAS, UTOPIA_COLOR, eraOfCell } from '../../config/eras';
import { METRIC_ORDER } from '../../config/initialState';
import type { BoardGeometry, Point } from '../../logic/layout';
import type { Effect, Team } from '../../types';
import { Hexagon } from '../Hexagon';
import { Icon, METRIC_ICON } from '../Icon';
import type { Cam } from './useCamera';

const PAWN_SLOTS: Point[] = [
  { x: -24, y: -26 },
  { x: 24, y: -26 },
  { x: -24, y: 22 },
  { x: 24, y: 22 },
];

export function pawnPoint(geo: BoardGeometry, teams: Team[], team: Team): Point {
  const p = geo.cells[team.position];
  const here = teams.filter((t) => !t.eliminated && t.position === team.position);
  if (here.length <= 1) return { x: p.x, y: p.y - 8 };
  const slot = PAWN_SLOTS[here.indexOf(team) % PAWN_SLOTS.length];
  return { x: p.x + slot.x, y: p.y + slot.y };
}

interface Props {
  geo: BoardGeometry;
  cam: Cam;
  smooth: boolean;
  teams: Team[];
  activeId: string;
  /** cell index → die values that reach it */
  reach: Map<number, number[]>;
  chosenCell?: number;
  hoveredCell?: number;
  floating?: { key: number; effect: Effect; at: Point };
  onCellHover: (index: number | null, el?: HTMLElement) => void;
  onCellClick: (index: number) => void;
  onPawnClick: (team: Team) => void;
}

/** Static printed part of the board: paper, road, era titles. Memoised: it never changes. */
const BoardPrint = memo(function BoardPrint({ geo }: { geo: BoardGeometry }) {
  const segs = geo.cells.slice(1).map((p, i) => ({ a: geo.cells[i], b: p, color: eraOfCell(i + 1)?.color ?? UTOPIA_COLOR }));
  const road = geo.cells.map((p) => `${p.x},${p.y}`).join(' ');
  return (
    <>
      <div className="paper" style={{ width: geo.width, height: geo.height }}>
        <div className="paper__frame" />
        <div className="paper__title">
          <span>Societies</span>
          <em>&amp;</em>
          <span>AI</span>
          <small>A journey through the age of artificial intelligence</small>
        </div>
      </div>
      <svg className="road" width={geo.width} height={geo.height}>
        <polyline points={road} className="road__shadow" strokeWidth={TILE * 0.78} />
        {segs.map((s, i) => (
          <line key={i} x1={s.a.x} y1={s.a.y} x2={s.b.x} y2={s.b.y} stroke={s.color} strokeWidth={TILE * 0.62} strokeLinecap="round" />
        ))}
        <polyline points={road} className="road__dash" />
      </svg>
      {ERAS.map((era) => {
        const p = geo.toPx(era.labelAt[0], era.labelAt[1]);
        return (
          <div key={era.id} className={`era era--${era.motif}`} style={{ left: p.x, top: p.y, ['--era' as string]: era.color }}>
            <EraMotif motif={era.motif} />
            <div className="era__years">{era.years}</div>
            <div className="era__name">{era.name}</div>
            <div className="era__motto">{era.motto}</div>
          </div>
        );
      })}
    </>
  );
});

function EraMotif({ motif }: { motif: string }) {
  // Small engraved illustrations, one per era.
  switch (motif) {
    case 'attention':
      return (
        <svg className="era__motif" viewBox="0 0 120 60">
          {[0, 1, 2, 3, 4].map((i) =>
            [0, 1, 2, 3, 4].map((j) => (
              <path key={`${i}${j}`} d={`M${10 + i * 22} 8 Q ${60} ${30 + (i - j) * 4} ${10 + j * 22} 52`} opacity={0.15 + ((i * 7 + j * 3) % 5) / 8} />
            )),
          )}
        </svg>
      );
    case 'scaling':
      return (
        <svg className="era__motif" viewBox="0 0 120 60">
          {[6, 10, 16, 25, 38, 55].map((h, i) => (
            <rect key={i} x={6 + i * 19} y={58 - h} width={12} height={h} />
          ))}
        </svg>
      );
    case 'generative':
      return (
        <svg className="era__motif" viewBox="0 0 120 60">
          <path d="M8 48 C 22 8, 40 8, 46 30 S 70 56, 82 24 S 104 6, 114 18" />
          <path d="M8 54 C 26 24, 44 26, 52 40 S 80 58, 112 30" opacity="0.5" />
        </svg>
      );
    case 'agents':
      return (
        <svg className="era__motif" viewBox="0 0 120 60">
          <path d="M14 30 L46 12 L78 34 L106 14 M46 12 L56 50 L78 34 M14 30 L56 50 L106 46 L106 14" />
          {[[14, 30], [46, 12], [78, 34], [106, 14], [56, 50], [106, 46]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={5} />
          ))}
        </svg>
      );
    default:
      return (
        <svg className="era__motif" viewBox="0 0 120 60">
          <path d="M60 6 V54 M30 54 H90 M22 16 H98 M22 16 L10 38 H34 Z M98 16 L86 38 H110 Z" />
        </svg>
      );
  }
}

export function BoardWorld(props: Props) {
  const { geo, cam, smooth, teams, activeId, reach, chosenCell, hoveredCell, floating } = props;
  return (
    <div
      className={`world${smooth ? ' world--smooth' : ''}`}
      style={{ width: geo.width, height: geo.height, transform: `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.s})` }}
    >
      <BoardPrint geo={geo} />

      {CELLS.map((cell) => {
        const p = geo.cells[cell.index];
        const meta = CELL_TYPES[cell.type];
        const era = eraOfCell(cell.index);
        const dice = reach.get(cell.index);
        const isUtopia = cell.type === 'utopia';
        const size = isUtopia ? TILE * 1.55 : TILE;
        const cls = [
          'tile',
          `tile--${cell.type}`,
          dice ? 'tile--reach' : '',
          chosenCell === cell.index ? 'tile--chosen' : '',
          hoveredCell === cell.index ? 'tile--hover' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <button
            key={cell.index}
            type="button"
            className={cls}
            style={{
              left: p.x - size / 2,
              top: p.y - size / 2,
              width: size,
              height: size,
              background: meta.paper,
              color: meta.ink,
              ['--era' as string]: era?.color ?? UTOPIA_COLOR,
              animationDelay: `${cell.index * 18}ms`,
            }}
            onPointerEnter={(e) => props.onCellHover(cell.index, e.currentTarget)}
            onPointerLeave={() => props.onCellHover(null)}
            onFocus={(e) => props.onCellHover(cell.index, e.currentTarget)}
            onBlur={() => props.onCellHover(null)}
            onClick={() => props.onCellClick(cell.index)}
            aria-label={`Cell ${cell.index}: ${cell.title}`}
          >
            {isUtopia && <span className="tile__rays" aria-hidden />}
            <span className="tile__no">{String(cell.index).padStart(2, '0')}</span>
            <Icon name={meta.icon} className="tile__icon" strokeWidth={1.9} />
            <span className="tile__title">{cell.title}</span>
            {dice && <span className="tile__dice">{[...new Set(dice)].join(' · ')}</span>}
          </button>
        );
      })}

      {teams
        .filter((t) => !t.eliminated)
        .map((t) => {
          const p = pawnPoint(geo, teams, t);
          const active = t.id === activeId;
          return (
            <button
              key={t.id}
              type="button"
              className={`pawn${active ? ' pawn--active' : ''}`}
              style={{ left: p.x, top: p.y, ['--team' as string]: t.color }}
              onClick={(e) => {
                e.stopPropagation();
                props.onPawnClick(t);
              }}
              title={t.name}
              aria-label={`${t.name} pawn`}
            >
              <span key={t.position} className="pawn__hop">
                <span className="pawn__shadow" />
                <Hexagon color={t.color} size={active ? 58 : 46} label={t.name.charAt(0).toUpperCase()} />
              </span>
            </button>
          );
        })}

      {floating && (
        <div key={floating.key} className="floaters" style={{ left: floating.at.x, top: floating.at.y }}>
          {METRIC_ORDER.filter((k) => floating.effect[k]).map((k, i) => {
            const v = floating.effect[k]!;
            return (
              <span key={k} className={`floater ${v > 0 ? 'up' : 'down'}`} style={{ animationDelay: `${i * 140}ms` }}>
                <Icon name={METRIC_ICON[k]} /> {v > 0 ? '+' : '−'}
                {Math.abs(v)}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
