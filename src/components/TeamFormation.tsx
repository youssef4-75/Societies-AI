import { STRINGS } from '../content/strings';
import { newSeed } from '../logic/random';
import { teamVars, type ScreenProps } from './common';
import { Hexagon } from './Hexagon';
import { Icon } from './Icon';

export function TeamFormation({ state, dispatch }: ScreenProps) {
  // Changing key on reshuffle replays the "players being dealt" animation.
  const dealKey = state.teams.map((t) => t.players.join(',')).join('|');
  return (
    <main className="screen">
      <div className="eyebrow">Step 2 of 4</div>
      <h1>{STRINGS.teamsTitle}</h1>
      <div className="team-grid" key={dealKey}>
        {state.teams.map((t, ti) => (
          <section key={t.id} className="team-card" style={{ ...teamVars(t.color), animationDelay: `${ti * 90}ms` }}>
            <header className="team-card__head">
              <Hexagon color={t.color} size={34} />
              <span>{t.colorName}</span>
              <span className="team-card__count">{t.players.length}</span>
            </header>
            <ul>
              {t.players.map((p, pi) => (
                <li key={p} style={{ animationDelay: `${250 + (pi * 4 + ti) * 70}ms` }}>
                  {p}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="row row--end footer-row">
        <button className="btn btn--ghost" onClick={() => dispatch({ type: 'BACK', to: 'PLAYERS' })}>
          {STRINGS.back}
        </button>
        <button className="btn" onClick={() => dispatch({ type: 'RESHUFFLE_TEAMS', seed: newSeed() })}>
          <Icon name="shuffle" /> {STRINGS.reshuffle}
        </button>
        <button className="btn btn--ink" onClick={() => dispatch({ type: 'CONFIRM_TEAMS' })}>
          {STRINGS.confirm} â†’
        </button>
      </div>
    </main>
  );
}
