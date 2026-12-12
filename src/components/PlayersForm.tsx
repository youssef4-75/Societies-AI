import { useRef, useState } from 'react';
import { STRINGS } from '../content/strings';
import { MIN_PLAYERS } from '../content/teams';
import { newSeed } from '../logic/random';
import { mergeNames, parseNamesFile } from '../logic/teams';
import type { ScreenProps } from './common';
import { Icon } from './Icon';

export function PlayersForm({ state, dispatch }: ScreenProps) {
  const [name, setName] = useState('');
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const trimmed = name.trim();
  const duplicate = !!trimmed && state.players.some((p) => p.toLowerCase() === trimmed.toLowerCase());
  const missing = Math.max(0, MIN_PLAYERS - state.players.length);

  const add = () => {
    if (!trimmed || duplicate) return;
    dispatch({ type: 'ADD_PLAYER', name: trimmed });
    setName('');
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const names = parseNamesFile(await file.text());
      const { added, skipped } = mergeNames(state.players, names);
      dispatch({ type: 'ADD_PLAYERS', names });
      setNotice({ text: STRINGS.imported(added, skipped) });
    } catch {
      setNotice({ text: STRINGS.importFailed, error: true });
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <main
      className={`screen screen--narrow players${dragOver ? ' players--drop' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        importFile(e.dataTransfer.files[0]);
      }}
    >
      <div className="eyebrow">Step 1 of 4</div>
      <h1>{STRINGS.playersTitle}</h1>
      <p className="muted">{STRINGS.playersHint}</p>
      <form
        className="row entry"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={STRINGS.playerPlaceholder}
          autoFocus
          maxLength={40}
          aria-invalid={duplicate}
        />
        <button className="btn" type="submit" disabled={!trimmed || duplicate}>
          {STRINGS.add}
        </button>
      </form>
      {duplicate && <p className="error">{STRINGS.duplicateName}</p>}

      <button type="button" className="import" onClick={() => fileRef.current?.click()}>
        <Icon name="upload" size={22} />
        <span>
          <b>{STRINGS.importFile}</b>
          <small>{STRINGS.importHint}</small>
        </span>
      </button>
      <input ref={fileRef} type="file" accept=".txt,.csv,text/plain" hidden onChange={(e) => importFile(e.target.files?.[0])} />
      {notice && (
        <p key={notice.text} className={`notice${notice.error ? ' notice--error' : ''}`}>
          {notice.text}
        </p>
      )}

      <ul className="player-list">
        {state.players.map((p, i) => (
          <li key={p} className="player-chip" style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}>
            <span className="player-chip__no">{String(i + 1).padStart(2, '0')}</span>
            <span>{p}</span>
            <button className="icon-btn" aria-label={`${STRINGS.remove} ${p}`} onClick={() => dispatch({ type: 'REMOVE_PLAYER', index: i })}>
              <Icon name="close" />
            </button>
          </li>
        ))}
      </ul>

      <div className="row row--between footer-row">
        <span className="muted">
          {STRINGS.playersCount(state.players.length)}
          {missing > 0 && ` Â· ${STRINGS.needMore(missing)}`}
        </span>
        <div className="row">
          <button className="btn btn--ghost" onClick={() => dispatch({ type: 'NEW_GAME' })}>
            {STRINGS.back}
          </button>
          <button className="btn btn--ink" disabled={missing > 0} onClick={() => dispatch({ type: 'FORM_TEAMS', seed: newSeed() })}>
            {STRINGS.formTeams} â†’
          </button>
        </div>
      </div>
    </main>
  );
}
