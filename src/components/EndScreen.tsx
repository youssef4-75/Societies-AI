import { useMemo } from 'react';
import { CELL_BY_ID } from '../content/cells';
import { METRIC_ORDER } from '../content/initialState';
import { METRIC_LABELS, STRINGS } from '../content/strings';
import { TEAM_SLOTS } from '../content/teams';
import { newSeed } from '../logic/random';
import type { ScreenProps } from './common';
import { EventLog } from './EventLog';
import { Hexagon } from './Hexagon';
import { Icon, METRIC_ICON } from './Icon';

function Confetti({ colors }: { colors: string[] }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 90 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 2.5,
        dur: 3 + Math.random() * 3,
        rot: Math.random() * 360,
        color: colors[i % colors.length],
        w: 6 + Math.random() * 8,
      })),
    [colors],
  );
  return (
    <div className="confetti" aria-hidden>
      {pieces.map((p, i) => (
        <i
          key={i}
          style={{ left: `${p.left}%`, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, background: p.color, width: p.w, rotate: `${p.rot}deg` }}
        />
      ))}
    </div>
  );
}

export function EndScreen({ state, dispatch }: ScreenProps) {
  const winner = state.teams.find((t) => t.id === state.winnerId);
  const title = !winner
    ? STRINGS.endTitleNone
    : state.winReason === 'survival'
      ? STRINGS.endTitleSurvival(winner.name)
      : state.winReason === 'deck_exhausted'
        ? STRINGS.endTitleExhausted(winner.name)
        :STRINGS.endTitleUtopia(winner.name);
  const colors = useMemo(() => (winner ? [winner.color, '#D19A2A', '#F7F0DF', '#22201B'] : ['#888']), [winner]);

  return (
    <main className="screen end">
      {winner && <Confetti colors={colors} />}
      <div className="end__hero" style={{ ['--team' as string]: winner?.color ?? '#6A6152' }}>
        <div className="end__sun" aria-hidden />
        {winner && (
          <div className="end__pawn">
            <Hexagon color={winner.color} size={110} label={winner.name.charAt(0).toUpperCase()} />
          </div>
        )}
        <h1>{title}</h1>
        {winner && <p className="muted">{winner.players.join(' Â· ')}</p>}
      </div>

      <h2 className="end__h2">{STRINGS.finalMetrics}</h2>
      <div className="table-scroll">
        <table className="final-table">
          <thead>
            <tr>
              <th />
              {state.teams.map((t, i) => (
                <th key={t.id} style={{ color: TEAM_SLOTS[i]?.ink ?? t.color }}>
                  <span className="row row--center">
                    <Hexagon color={t.color} size={20} /> {t.name}
                  </span>
                  {t.eliminated && <span className="badge badge--out">{STRINGS.eliminated}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{STRINGS.position}</td>
              {state.teams.map((t) => (
                <td key={t.id}>{CELL_BY_ID[t.cellId]?.order}</td>
              ))}
            </tr>
            {METRIC_ORDER.map((k) => (
              <tr key={k}>
                <td>
                  <Icon name={METRIC_ICON[k]} /> {METRIC_LABELS[k]}
                </td>
                {state.teams.map((t) => (
                  <td key={t.id}>{t.metrics[k]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="row row--center footer-row">
        <button className="btn btn--ink btn--lg" onClick={() => dispatch({ type: 'PLAY_AGAIN', seed: newSeed() })}>
          {STRINGS.playAgain}
        </button>
        <button className="btn btn--lg" onClick={() => dispatch({ type: 'NEW_GAME' })}>
          {STRINGS.newGame}
        </button>
      </div>

      <div className="end__log">
        <EventLog log={state.log} />
      </div>
    </main>
  );
}
