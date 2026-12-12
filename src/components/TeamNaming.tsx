import { useState } from 'react';
import { STRINGS } from '../content/strings';
import type { ScreenProps } from './common';
import { Hexagon } from './Hexagon';

export function TeamNaming({ state, dispatch }: ScreenProps) {
  const [names, setNames] = useState<string[]>(state.teams.map((t) => t.name));
  const [touched, setTouched] = useState(false);

  const errors = names.map((n, i) => {
    const v = n.trim();
    if (!v) return STRINGS.nameRequired;
    if (names.some((o, j) => j !== i && o.trim().toLowerCase() === v.toLowerCase())) return STRINGS.nameDuplicate;
    return null;
  });
  const valid = errors.every((e) => !e);

  return (
    <main className="screen screen--narrow">
      <div className="eyebrow">Step 3 of 4</div>
      <h1>{STRINGS.namingTitle}</h1>
      <p className="muted">{STRINGS.namingHint}</p>
      <form
        className="naming"
        onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
          if (valid) dispatch({ type: 'SET_TEAM_NAMES', names });
        }}
      >
        {state.teams.map((t, i) => (
          <label key={t.id} className="naming__row" style={{ ['--team' as string]: t.color, animationDelay: `${i * 80}ms` }}>
            <Hexagon color={t.color} size={36} />
            <span className="naming__color">{t.colorName}</span>
            <span className="naming__field">
              <input
                className="input"
                value={names[i]}
                maxLength={30}
                autoFocus={i === 0}
                placeholder={STRINGS.teamNamePlaceholder(t.colorName)}
                aria-invalid={touched && !!errors[i]}
                onChange={(e) => setNames(names.map((n, j) => (j === i ? e.target.value : n)))}
              />
              {touched && errors[i] && <span className="error">{errors[i]}</span>}
              <span className="muted small">{t.players.join(', ')}</span>
            </span>
          </label>
        ))}
        <div className="row row--end footer-row">
          <button type="button" className="btn btn--ghost" onClick={() => dispatch({ type: 'BACK', to: 'TEAMS' })}>
            {STRINGS.back}
          </button>
          <button type="submit" className="btn btn--ink" disabled={touched && !valid}>
            {STRINGS.startPlaying}
          </button>
        </div>
      </form>
    </main>
  );
}
