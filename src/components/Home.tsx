import type { Dispatch } from 'react';
import { STRINGS } from '../config/strings';
import { TEAM_SLOTS } from '../config/teams';
import type { Action } from '../logic/reducer';
import { Hexagon } from './Hexagon';

/** A few real milestones that lead up to the game's start in 2017. */
const TIMELINE = [
  { year: 1950, text: 'Turing asks: can machines think?' },
  { year: 1956, text: 'The Dartmouth workshop names "Artificial Intelligence"' },
  { year: 1997, text: 'Deep Blue beats the world chess champion' },
  { year: 2012, text: 'Deep neural networks win at image recognition' },
  { year: 2016, text: 'A Go program defeats a top professional' },
  { year: 2017, text: 'Attention Is All You Need — your societies begin here' },
];

export function Home({ dispatch }: { dispatch: Dispatch<Action> }) {
  return (
    <main className="home">
      <div className="home__left">
        <div className="home__kicker">An educational board game for 4 teams</div>
        <h1 className="home__title">
          Societies
          <span className="home__amp">&amp;</span>
          <span className="home__ai">AI</span>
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

      <ol className="timeline" aria-label="A short history of AI">
        {TIMELINE.map((t, i) => (
          <li key={t.year} className={i === TIMELINE.length - 1 ? 'is-now' : ''} style={{ animationDelay: `${250 + i * 220}ms` }}>
            <span className="timeline__year">{t.year}</span>
            <span className="timeline__text">{t.text}</span>
          </li>
        ))}
      </ol>
    </main>
  );
}
