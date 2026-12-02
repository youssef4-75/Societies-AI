import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TILE } from '../../config/boardLayout';
import { UTOPIA_INDEX } from '../../config/cells';
import { STRINGS } from '../../config/strings';
import { computeGeometry } from '../../logic/layout';
import { newSeed } from '../../logic/random';
import type { Team } from '../../types';
import type { ScreenProps } from '../common';
import { EventLog } from '../EventLog';
import { Icon } from '../Icon';
import { BoardWorld, pawnPoint } from './BoardWorld';
import { Minimap } from './Minimap';
import { Sidebar } from './Sidebar';
import { CardStage, CellSlip, CellTooltip, DeckPile, DiceStage, TurnBanner } from './Stages';
import { useCamera } from './useCamera';

const MOVE_STEP_MS = 420;

export function GameScreen({ state, dispatch }: ScreenProps) {
  const geo = useMemo(() => computeGeometry(), []);
  const camera = useCamera(geo);
  const { cam, focus, fitRect } = camera;
  const team = state.teams[state.activeTeamIndex];
  const { turn } = state;
  const step = turn.step;

  const [hover, setHover] = useState<{ index: number; rect: DOMRect } | null>(null);
  const [peekId, setPeekId] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [banner, setBanner] = useState(false);

  // Cells reachable with each die during CHOOSE_DIE.
  const reach = useMemo(() => {
    const m = new Map<number, number[]>();
    if (step !== 'CHOOSE_DIE') return m;
    turn.dice.forEach((v) => {
      const target = Math.min(team.position + v, UTOPIA_INDEX);
      m.set(target, [...(m.get(target) ?? []), v]);
    });
    return m;
  }, [step, turn.dice, team.position]);
  const chosenCell = step === 'CHOOSE_DIE' && turn.chosenDie !== undefined ? Math.min(team.position + turn.dice[turn.chosenDie], UTOPIA_INDEX) : undefined;

  /* ---------------- primary action ---------------- */
  const primary = useCallback(() => {
    switch (step) {
      case 'DRAW_CARD':
        return dispatch({ type: 'DRAW_CARD', seed: newSeed() });
      case 'SHOW_CARD':
        return dispatch({ type: 'APPLY_CARD_EVENT' });
      case 'ROLL':
        return dispatch({ type: 'ROLL', seed: newSeed() });
      case 'REROLL':
        return dispatch({ type: 'STOP_REROLL' });
      case 'APPLY_BONUS':
        return dispatch({ type: 'APPLY_BONUS' });
      case 'CHOOSE_DIE':
        return turn.chosenDie !== undefined && dispatch({ type: 'CONFIRM_MOVE' });
      case 'CELL_EVENT':
        return dispatch({ type: 'APPLY_CELL' });
      case 'END_TURN':
        return dispatch({ type: 'NEXT_TEAM' });
    }
  }, [step, turn.chosenDie, dispatch]);

  const primaryDisabled = step === 'MOVE' || (step === 'CHOOSE_DIE' && turn.chosenDie === undefined);
  const primaryLabel =
    step === 'CHOOSE_DIE' && turn.chosenDie !== undefined ? STRINGS.moveWith(turn.dice[turn.chosenDie]) : STRINGS.actions[step];

  // Space / Enter drive the game (presenter clicker friendly).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, button, select')) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!primaryDisabled) primary();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [primary, primaryDisabled]);

  /* ---------------- pawn movement ---------------- */
  useEffect(() => {
    if (step !== 'MOVE') return;
    const id = window.setTimeout(() => dispatch({ type: 'MOVE_STEP' }), MOVE_STEP_MS);
    return () => window.clearTimeout(id);
  }, [step, team.position, dispatch]);

  /* ---------------- camera direction ---------------- */
  const focusTeam = useCallback(
    (t: Team, scale?: number) => focus(pawnPoint(geo, state.teams, t), scale),
    [focus, geo, state.teams],
  );

  // New active team → fly to it and show the banner.
  useEffect(() => {
    const t = window.setTimeout(() => focusTeam(team, Math.max(0.9, Math.min(cam.s, 1.25))), 60);
    setBanner(true);
    setPeekId(null);
    const b = window.setTimeout(() => setBanner(false), 1900);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(b);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.activeTeamIndex, state.round]);

  // Follow the pawn while it moves.
  useEffect(() => {
    if (step === 'MOVE') focus(geo.cells[team.position]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [team.position, step === 'MOVE']);

  // Frame the reachable cells when choosing.
  useEffect(() => {
    if (step !== 'CHOOSE_DIE') return;
    const pts = [team.position, ...reach.keys()].map((i) => geo.cells[i]);
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const pad = TILE;
    fitRect(
      { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 },
      1.3,
      -60,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step === 'CHOOSE_DIE']);

  // Close the re-opened card whenever the step changes.
  useEffect(() => setCardOpen(false), [step]);

  /* ---------------- floating metric changes ---------------- */
  const [floating, setFloating] = useState<{ key: number; effect: NonNullable<typeof turn.lastDelta>; at: { x: number; y: number } } | undefined>();
  const lastLogId = state.log.length ? state.log[state.log.length - 1].id : 0;
  const prevLogId = useRef(lastLogId);
  useEffect(() => {
    if (lastLogId !== prevLogId.current && turn.lastDelta && Object.keys(turn.lastDelta).length) {
      const p = pawnPoint(geo, state.teams, team);
      setFloating({ key: lastLogId, effect: turn.lastDelta, at: { x: p.x, y: p.y - 50 } });
    }
    prevLogId.current = lastLogId;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastLogId]);

  /* ---------------- interactions ---------------- */
  const onCellClick = (index: number) => {
    const values = reach.get(index);
    if (step === 'CHOOSE_DIE' && values) {
      const dieIndex = turn.dice.findIndex((v) => Math.min(team.position + v, UTOPIA_INDEX) === index);
      if (turn.chosenDie !== undefined && chosenCell === index) dispatch({ type: 'CONFIRM_MOVE' });
      else dispatch({ type: 'CHOOSE_DIE', index: dieIndex });
      return;
    }
    focus(geo.cells[index], Math.max(cam.s, 1));
  };

  const onPeek = (t: Team) => {
    setPeekId((id) => (id === t.id ? null : t.id));
    if (!t.eliminated) focusTeam(t);
  };

  const showCard = !!turn.card && step !== 'DRAW_CARD';
  const showDice = step === 'REROLL' || step === 'APPLY_BONUS' || step === 'CHOOSE_DIE';

  return (
    <div className="game">
      <div className="stagearea">
        <div ref={camera.viewportRef} className="viewport">
          <BoardWorld
            geo={geo}
            cam={cam}
            smooth={camera.smooth}
            teams={state.teams}
            activeId={team.id}
            reach={reach}
            chosenCell={chosenCell}
            hoveredCell={hover?.index}
            floating={floating}
            onCellHover={(i, el) => setHover(i === null || !el ? null : { index: i, rect: el.getBoundingClientRect() })}
            onCellClick={onCellClick}
            onPawnClick={(t) => focusTeam(t, Math.max(cam.s, 1.2))}
          />
        </div>

        <Minimap
          geo={geo}
          cam={cam}
          view={camera.size}
          teams={state.teams}
          activeId={team.id}
          onNavigate={(pt, smooth) => focus(pt, undefined, { smooth })}
        />

        <div className="zoombar" data-no-pan>
          <button type="button" onClick={() => camera.zoomAt(1.3, undefined, undefined, true)} title={STRINGS.zoomIn}>
            <Icon name="plus" />
          </button>
          <span className="zoombar__level">{Math.round(cam.s * 100)}%</span>
          <button type="button" onClick={() => camera.zoomAt(1 / 1.3, undefined, undefined, true)} title={STRINGS.zoomOut}>
            <Icon name="minus" />
          </button>
          <button type="button" onClick={() => focusTeam(team, 1)} title={STRINGS.focusTeam}>
            <Icon name="target" />
          </button>
          <button type="button" onClick={camera.fitAll} title={STRINGS.fitBoard}>
            <Icon name="fit" />
          </button>
        </div>

        <div className="corner" data-no-pan>
          <DeckPile count={state.deck.length} canDraw={step === 'DRAW_CARD'} onDraw={primary} />
        </div>

        <div className={`logdrawer${logOpen ? ' logdrawer--open' : ''}`} data-no-pan>
          <button type="button" className="logdrawer__toggle" onClick={() => setLogOpen((o) => !o)}>
            <Icon name={logOpen ? 'close' : 'scroll'} /> {STRINGS.log}
          </button>
          {logOpen && <EventLog log={state.log} />}
        </div>

        {showDice && (
          <DiceStage
            turn={turn}
            team={team}
            onReroll={(i) => dispatch({ type: 'REROLL_DIE', index: i, seed: newSeed() })}
            onChoose={(i) => dispatch({ type: 'CHOOSE_DIE', index: i })}
            onBonusClick={() => dispatch({ type: 'APPLY_BONUS' })}
          />
        )}

        {showCard && (
          <CardStage
            card={turn.card!}
            hero={step === 'SHOW_CARD' || cardOpen}
            onClick={() => (step === 'SHOW_CARD' ? dispatch({ type: 'APPLY_CARD_EVENT' }) : setCardOpen((o) => !o))}
          />
        )}

        {step === 'CELL_EVENT' && <CellSlip team={team} onApply={() => dispatch({ type: 'APPLY_CELL' })} />}

        {step === 'END_TURN' && team.eliminated && (
          <div className="fallen">
            <div className="fallen__text">{team.name}</div>
            <div className="fallen__sub">{STRINGS.eliminated}</div>
          </div>
        )}

        <TurnBanner team={team} round={state.round} show={banner} />

        {hover && <CellTooltip index={hover.index} rect={hover.rect} team={team} dice={reach.get(hover.index)} />}
      </div>

      <Sidebar teams={state.teams} activeIndex={state.activeTeamIndex} round={state.round} delta={turn.lastDelta} peekId={peekId} onPeek={onPeek}>
        <div className="side__hint">{STRINGS.hints[step]}</div>
        <button
          type="button"
          className="actbtn"
          style={{ ['--team' as string]: team.color }}
          onClick={primary}
          disabled={primaryDisabled}
        >
          <span key={primaryLabel} className="actbtn__label">
            {primaryLabel}
          </span>
          <span className="actbtn__key">Space</span>
        </button>
        <button
          type="button"
          className="quit"
          onClick={() => {
            if (window.confirm(STRINGS.quitConfirm)) dispatch({ type: 'NEW_GAME' });
          }}
        >
          {STRINGS.quit}
        </button>
      </Sidebar>
    </div>
  );
}

