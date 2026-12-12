import type { Dispatch } from 'react';
import { BRAND } from '../content/brand';
import { STRINGS } from '../content/strings';
import { TEAM_SLOTS } from '../content/teams';
import type { Action } from '../logic/reducer';
import { Hexagon } from './Hexagon';

export function Home({ dispatch }: { dispatch: Dispatch<Action> }) {
  const [titleLeft, titleRight] = BRAND.homeTitle;
  return (
    <main className="home">
      <div className="home__left">
        <div className="home__kicker">{BRAND.homeKicker}</div>
        <h1 className="home__title">
          {titleLeft}
          <span className="home__amp">{BRAND.homeTitleAmp}</span>
          <span className="home__ai">{titleRight}</span>
        </h1>
        <p className="home__subtitle">{STRINGS.appSubtitle}.</p>
        <div className="home__pawns">
          {TEAM_SLOTS.map((s, i) => (
            <span key={s.color} className="home__pawn" style={{ animationDelay: `${600 + i * 120}ms` }}>
              <Hexagon color={s.color} size={46} />
            </span>
          ))}
        </div>
        <button className="btn btn--ink btn--xl" onClick={() => dispatch({ type: 'GO_PLAYERS' })} autoFocus>
          {STRINGS.startGame} <span aria-hidden>→</span>
        </button>
      </div>

      <ol className="timeline" aria-label={BRAND.homeTimelineAriaLabel}>
        {BRAND.homeTimeline.map((t, i) => (
          <li
            key={t.year}
            className={i === BRAND.homeTimeline.length - 1 ? 'is-now' : ''}
            style={{ animationDelay: `${250 + i * 220}ms` }}
          >
            <span className="timeline__year">{t.year}</span>
            <span className="timeline__text">{t.text}</span>
          </li>
        ))}
      </ol>
    </main>
  );
}
