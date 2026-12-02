import { START_CARD } from '../config/cards';
import { METRIC_ORDER } from '../config/initialState';
import { METRIC_LABELS, STRINGS } from '../config/strings';
import { newSeed } from '../logic/random';
import { CardView } from './CardView';
import type { ScreenProps } from './common';
import { Hexagon } from './Hexagon';
import { Icon, METRIC_ICON } from './Icon';

export function IntroCards({ state, dispatch }: ScreenProps) {
  const applied = !!state.introApplied;
  return (
    <main className="screen">
      <div className="eyebrow">Step 4 of 4 · 2017</div>
      <h1>{STRINGS.introTitle}</h1>
      <div className="intro">
        <div className={`intro__card${applied ? ' is-applied' : ''}`}>
          <CardView card={START_CARD} hideBonus />
        </div>
        <div className="intro__teams">
          {state.teams.map((t, i) => {
            const before = state.introBefore?.[i] ?? t.metrics;
            return (
              <section key={t.id} className="intro__team" style={{ ['--team' as string]: t.color, animationDelay: `${i * 80}ms` }}>
                <header className="row">
                  <Hexagon color={t.color} size={26} />
                  <strong>{t.name}</strong>
                </header>
                <table className="mini-table">
                  <thead>
                    <tr>
                      <th />
                      <th>{STRINGS.before}</th>
                      <th>{STRINGS.after}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {METRIC_ORDER.map((k, r) => {
                      const changed = applied && t.metrics[k] !== before[k];
                      return (
                        <tr key={k} className={changed ? 'is-changed' : ''} style={{ animationDelay: `${i * 120 + r * 60}ms` }}>
                          <td>
                            <Icon name={METRIC_ICON[k]} /> {METRIC_LABELS[k]}
                          </td>
                          <td>{before[k]}</td>
                          <td>{applied ? t.metrics[k] : '·'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
            );
          })}
        </div>
      </div>
      <div className="row row--end footer-row">
        {!applied ? (
          <button className="btn btn--ink btn--xl" onClick={() => dispatch({ type: 'APPLY_INTRO' })}>
            {STRINGS.introApply}
          </button>
        ) : (
          <button className="btn btn--ink btn--xl" onClick={() => dispatch({ type: 'START_PLAYING', seed: newSeed() })}>
            {STRINGS.introGo} →
          </button>
        )}
      </div>
    </main>
  );
}
