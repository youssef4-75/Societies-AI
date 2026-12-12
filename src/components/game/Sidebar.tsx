import type { ReactNode } from 'react';
import { CRITICAL_FRACTION, METRIC_ORDER, METRIC_RANGES } from '../../content/initialState';
import { METRIC_LABELS, STRINGS } from '../../content/strings';
import type { Effect, MetricKey, Team } from '../../types';
import { CELL_BY_ID } from '../../content/cells';
import { contrastText } from '../common';
import { Hexagon } from '../Hexagon';
import { Icon, METRIC_ICON } from '../Icon';

export function TeamStatus({ team }: { team: Team }) {
  if (!team.stuckCellId && !team.forcedBranchId && !team.scoutNext && team.extraTurns === 0) return null;
  return (
    <div className="teamstatus">
      {team.stuckCellId && (
        <span className="chip chip--down">
          <Icon name="lock" /> {STRINGS.stuckLabel}
        </span>
      )}
      {team.forcedBranchId && (
        <span className="chip">
          <Icon name="flag" /> {STRINGS.forcedLabel}
        </span>
      )}
      {team.scoutNext && (
        <span className="chip">
          <Icon name="eye" /> {STRINGS.scoutedHint}
        </span>
      )}
      {team.extraTurns > 0 && (
        <span className="chip chip--up">
          <Icon name="repeat" /> {STRINGS.extraTurnLabel} Ã—{team.extraTurns}
        </span>
      )}
    </div>
  );
}

function Metric({ k, value, delta, color }: { k: MetricKey; value: number; delta?: number; color: string }) {
  const [min, max] = METRIC_RANGES[k];
  const pct = ((value - min) / (max - min)) * 100;
  const low = k === 'population' ? value <= 3 : value <= max * CRITICAL_FRACTION;
  return (
    <li className={`m${low ? ' m--low' : ''}`}>
      <Icon name={METRIC_ICON[k]} className="m__icon" />
      <span className="m__label">{METRIC_LABELS[k]}</span>
      <span className="m__value">
        {value}
        {delta ? (
          <span key={`${delta}-${value}`} className={`m__delta ${delta > 0 ? 'up' : 'down'}`}>
            {delta > 0 ? '+' : 'âˆ’'}
            {Math.abs(delta)}
          </span>
        ) : null}
      </span>
      <span className="m__track">
        <span className="m__fill" style={{ width: `${pct}%`, background: color }} />
        {Array.from({ length: max - min - 1 }, (_, i) => (
          <span key={i} className="m__tick" style={{ left: `${((i + 1) / (max - min)) * 100}%` }} />
        ))}
      </span>
    </li>
  );
}

export function Metrics({ team, delta }: { team: Team; delta?: Effect }) {
  return (
    <ul className="metrics">
      {METRIC_ORDER.map((k) => (
        <Metric key={k} k={k} value={team.metrics[k]} delta={delta?.[k]} color={team.color} />
      ))}
    </ul>
  );
}

interface Props {
  teams: Team[];
  activeIndex: number;
  round: number;
  delta?: Effect;
  peekId: string | null;
  onPeek: (team: Team) => void;
  children?: ReactNode;
}

export function Sidebar({ teams, activeIndex, round, delta, peekId, onPeek, children }: Props) {
  const active = teams[activeIndex];
  const others = teams.filter((_, i) => i !== activeIndex);
  return (
    <aside className="side">
      <section
        key={active.id}
        className="side__active"
        style={{
          ['--team' as string]: active.color,
          ['--team-text' as string]: contrastText(active.color),
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          minHeight: 0,
        }}
      >
        <header className="side__head">
          <Hexagon color={active.color} size={40} />
          <div>
            <div className="side__round">{STRINGS.round(round)}</div>
            <h2 className="side__name">{active.name}</h2>
          </div>
          <span className="side__pos" title={STRINGS.position}>
            <small>{STRINGS.position}</small>
            {CELL_BY_ID[active.cellId]?.order}
          </span>
        </header>
        <p className="side__players">{active.players.join(' Â· ')}</p>
        <TeamStatus team={active} />
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          <Metrics team={active} delta={delta} />
        </div>
      </section>

      <ul className="side__others">
        {others.map((t) => {
          const open = peekId === t.id;
          return (
            <li key={t.id} className={`ot${open ? ' ot--open' : ''}${t.eliminated ? ' ot--out' : ''}`} style={{ ['--team' as string]: t.color }}>
              <button type="button" className="ot__bar" onClick={() => onPeek(t)} aria-expanded={open}>
                <Hexagon color={t.color} size={22} />
                <span className="ot__name">{t.name}</span>
                {t.eliminated ? (
                  <span className="ot__tag">{STRINGS.eliminated}</span>
                ) : (
                  <span className="ot__pos">
                    {t.stuckCellId && <Icon name="lock" />}
                    {t.extraTurns > 0 && <Icon name="repeat" />}
                    {t.scoutNext && <Icon name="eye" />}
                    {CELL_BY_ID[t.cellId]?.order}
                    <Icon name="people" /> {t.metrics.population}
                  </span>
                )}
              </button>
              {open && (
                <div className="ot__body">
                  <TeamStatus team={t} />
                  <Metrics team={t} />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="side__action">{children}</div>
    </aside>
  );
}
