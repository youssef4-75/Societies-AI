import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TILE } from '../../content/boardLayout';
import { STRINGS } from '../../content/strings';
import { computeGeometry } from '../../logic/layout';
import { newSeed } from '../../logic/random';
import type { Team } from '../../types';
import type { ScreenProps } from '../common';
import { EventLog } from '../EventLog';
import { Icon } from '../Icon';
import { Hexagon } from '../Hexagon';
import { CELL_BY_ID, incomingEdges, outgoingEdges, reachableInSteps } from '../../content/cells';
import { cellActionHandler, describeCellAction } from '../../logic/handlers/cellActions';
import { BoardWorld, pawnPoint } from './BoardWorld';
import { Minimap } from './Minimap';
import { Sidebar } from './Sidebar';
import { CardStage, CellPanel, CellTooltip, DeckPile, RoutePanel, TurnBanner } from './Stages';
import { StoneStage } from './StoneStage';
import { useCamera } from './useCamera';

const MOVE_STEP_MS = 420;

export function GameScreen({ state, dispatch }: ScreenProps) {
  const geo = useMemo(() => computeGeometry(), []);
  const camera = useCamera(geo);
  const { cam, focus, fitRect } = camera;
  const team = state.teams[state.activeTeamIndex];
  const { turn } = state;
  const step = turn.step;

  const [hover, setHover] = useState<{ index: string; rect: DOMRect } | null>(null);
  const [peekId, setPeekId] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  // During SHOW_CARD the card starts hero-sized for review; docking it small
  // (top-right) reveals the board so a landing cell can be clicked directly.
  const [cardDocked, setCardDocked] = useState(false);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [banner, setBanner] = useState(false);
  const [quitOpen, setQuitOpen] = useState(false);

  // Landing cells for every stone value once stones are kept.
  const reach = useMemo(() => {
    const m = new Map<string, number[]>();
    if (step !== 'CHOOSE_STONE') return m;
    turn.stones.forEach((v) => {
      for (const id of reachableInSteps(team.cellId, v, team.metrics)) {
        m.set(id, [...(m.get(id) ?? []), v]);
      }
    });
    return m;
  }, [step, turn.stones, team.cellId, team.metrics]);
  const selectedOption =
    step === 'SHOW_CARD' && turn.card && selectedOptionId
      ? turn.card.options.find((o) => o.id === selectedOptionId)
      : undefined;
  const chosenLanding =
    step === 'CHOOSE_STONE' && turn.chosenStone !== undefined
      ? reachableInSteps(team.cellId, turn.stones[turn.chosenStone], team.metrics)
      : undefined;
  const chosenCell = chosenLanding && chosenLanding.size === 1 ? [...chosenLanding][0] : undefined;

  const routeChoices = useMemo(() => {
    if (step !== 'ROUTE_CHOICE') return [];
    const dir = (turn.moveDirection ?? 1) as 1 | -1;
    const edges = dir > 0 ? outgoingEdges(team.cellId) : incomingEdges(team.cellId);
    return edges
      .map((edge) => ({ to: dir > 0 ? edge.to : edge.from, edge }))
      .filter((o) => o.edge.branchFamily !== turn.closedBranchId && !state.closures[o.edge.branchFamily])
      .map((o) => {
        const dest = CELL_BY_ID[o.to];
        const cost = dir > 0 && o.edge.costMetric && o.edge.costAmount
          ? { metric: o.edge.costMetric, amount: o.edge.costAmount, affordable: team.metrics[o.edge.costMetric] >= o.edge.costAmount }
          : undefined;
        return {
          toCellId: o.to,
          label: o.edge.label ?? dest.title,
          detail: team.scoutNext ? describeCellAction(dest.action, { actor: team, teams: state.teams }) : dest.title,
          cost,
        };
      });
  }, [step, turn.moveDirection, turn.closedBranchId, team, state.teams, state.closures]);

  /* ---------------- primary action ---------------- */
  const primary = useCallback(() => {
    switch (step) {
      case 'DRAW_CARD':
        return dispatch({ type: 'DRAW_CARD', seed: newSeed() });
      case 'SHOW_CARD':
        return selectedOptionId
          ? dispatch({ type: 'CHOOSE_OPTION', optionId: selectedOptionId })
          : undefined;
      case 'ROLL':
        return dispatch({ type: 'ROLL', seed: newSeed() });
      case 'REROLL':
        return dispatch({ type: 'STOP_REROLL' });
      case 'CHOOSE_STONE':
        return turn.chosenStone !== undefined && dispatch({ type: 'CONFIRM_MOVE' });
      case 'CELL_EVENT':
        return dispatch({ type: 'APPLY_CELL' });
      case 'END_TURN':
        return dispatch({ type: 'NEXT_TEAM' });
      default:
        return undefined;
    }
  }, [step, dispatch, selectedOptionId]);

  const cellNeedsChoice =
    step === 'CELL_EVENT' &&
    cellActionHandler(CELL_BY_ID[team.cellId].action).needsChoice(CELL_BY_ID[team.cellId].action, {
      actor: team,
      teams: state.teams,
    });
  const primaryDisabled =
    step === 'MOVE' ||
    (step === 'SHOW_CARD' && !selectedOptionId) ||
    (step === 'CHOOSE_STONE' && turn.chosenStone === undefined) ||
    step === 'SELECT_TARGET' ||
    step === 'ROUTE_CHOICE' ||
    step === 'BONUS_CHOICE' ||
    cellNeedsChoice;
  const primaryLabel =
    step === 'SHOW_CARD' && selectedOption
      ? STRINGS.confirmChoice
      : step === 'CHOOSE_STONE' && turn.chosenStone !== undefined
        ? STRINGS.moveWith(turn.stones[turn.chosenStone])
        : STRINGS.actions[step];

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
  }, [step, team.cellId, dispatch]);

  /* ---------------- camera direction ---------------- */
  const focusTeam = useCallback(
    (t: Team, scale?: number) => focus(pawnPoint(geo, state.teams, t), scale),
    [focus, geo, state.teams],
  );

  // New active team â†’ fly to it and show the banner.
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
    if (step === 'MOVE') focus(geo.points[team.cellId]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [team.cellId, step === 'MOVE']);

  // Frame the reachable cells when choosing a card option.
  useEffect(() => {
    if (step !== 'SHOW_CARD' && step !== 'CHOOSE_STONE') return;
    const pts = [team.cellId, ...reach.keys()].map((id) => geo.points[id]);
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const pad = TILE;
    fitRect(
      { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 },
      1.3,
      -60,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step === 'SHOW_CARD' || step === 'CHOOSE_STONE']);

  // Reset card presentation + pending option whenever the step changes
  // (entering SHOW_CARD starts hero-sized for review; leaving it clears selection).
  useEffect(() => {
    setCardOpen(false);
    setCardDocked(false);
    setSelectedOptionId(null);
  }, [step]);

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
  const onCellClick = (index: string) => {
    // Positional selection (like the old game): with the card docked, clicking a
    // highlighted landing cell applies the option that moves there.
    if (step === 'CHOOSE_STONE' && reach.has(index)) {
      const matching = turn.stones
        .map((v, i) => ({ v, i }))
        .filter(({ v }) => reachableInSteps(team.cellId, v, team.metrics).has(index));
      if (matching.length) {
        const values = [...new Set(matching.map((m) => m.v))];
        if (values.length === 1) {
          dispatch({ type: 'CHOOSE_STONE', index: matching[0].i });
          dispatch({ type: 'CONFIRM_MOVE' });
        } else {
          dispatch({ type: 'CHOOSE_STONE', index: matching[0].i });
        }
      }
      return;
    }
    focus(geo.points[index], Math.max(cam.s, 1));
  };

  const onPeek = (t: Team) => {
    setPeekId((id) => (id === t.id ? null : t.id));
    if (!t.eliminated) focusTeam(t);
  };

  const showCard = !!turn.card && step !== 'DRAW_CARD' && true;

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

        <div className="mapcorner">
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

        {step === 'ROUTE_CHOICE' && (
          <RoutePanel team={team} scouted={team.scoutNext} options={routeChoices} onChoose={(toCellId) => dispatch({ type: 'CHOOSE_ROUTE', toCellId })} />
        )}

        {showCard && (
          <CardStage
            card={turn.card!}
            hero={cardOpen || (step === 'SHOW_CARD' && !cardDocked)}
            metrics={step === 'SHOW_CARD' ? team.metrics : undefined}
            chosenOptionId={selectedOptionId ?? turn.chosenOptionId}
            onChooseOption={
              step === 'SHOW_CARD'
                ? (optionId) => {
                    // Reviewing an option highlights its landing cell; it is
                    // applied by clicking that cell (or the primary button).
                    setSelectedOptionId(optionId);
                    setCardDocked(true);
                    setCardOpen(false);
                  }
                : undefined
            }
            onDock={() => {
              setCardDocked(true);
              setCardOpen(false);
            }}
            onClick={() => {
              if (step === 'SHOW_CARD') {
                if (cardOpen || !cardDocked) {
                  setCardDocked(true);
                  setCardOpen(false);
                } else {
                  setCardOpen(true);
                }
                return;
              }
              setCardOpen((o) => !o);
            }}
          />
        )}

        {(step === 'REROLL' || step === 'CHOOSE_STONE' || step === 'BONUS_CHOICE') && (
          <StoneStage
            turn={turn}
            onReroll={(i) => dispatch({ type: 'REROLL_STONE', index: i, seed: newSeed() })}
            onChoose={(i) => dispatch({ type: 'CHOOSE_STONE', index: i })}
            onBonus={(metric) => dispatch({ type: 'APPLY_BONUS', metric })}
          />
        )}

        {(step === 'CELL_EVENT' || step === 'SELECT_TARGET') && (
          <CellPanel
            team={team}
            teams={state.teams}
            step={step}
            onApply={() => dispatch({ type: 'APPLY_CELL' })}
            onChooseOption={(index) => dispatch({ type: 'CHOOSE_CELL_OPTION', index })}
            onResolveTarget={(teamId) => dispatch({ type: 'RESOLVE_CELL_TARGET', teamId })}
            onDecline={() => dispatch({ type: 'DECLINE_CELL' })}
          />
        )}

        {step === 'END_TURN' && team.eliminated && (
          <div className="fallen">
            <div className="fallen__text">{team.name}</div>
            <div className="fallen__sub">{STRINGS.eliminated}</div>
          </div>
        )}

        <TurnBanner team={team} round={state.round} show={banner} />

        {hover && (
          <CellTooltip index={hover.index} rect={hover.rect} team={team} teams={state.teams} steps={reach.get(hover.index)} />
        )}
      </div>

      <Sidebar teams={state.teams} activeIndex={state.activeTeamIndex} round={state.round} delta={turn.lastDelta} peekId={peekId} onPeek={onPeek}>
        <div className="side__hint">
          {cellNeedsChoice
            ? STRINGS.cellChoiceHint: STRINGS.hints[step]}
        </div>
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
          onClick={() => setQuitOpen(true)}
        >
          {STRINGS.quit}
        </button>
      </Sidebar>

      {quitOpen && (
        <QuitConfirm
          team={team}
          round={state.round}
          onCancel={() => setQuitOpen(false)}
          onConfirm={() => dispatch({ type: 'NEW_GAME' })}
        />
      )}
    </div>
  );
}


/** Personalized, animated replacement for window.confirm (used by the quit button). */
function QuitConfirm({
  team,
  round,
  onCancel,
  onConfirm,
}: {
  team: Team;
  round: number;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);
  const cell = CELL_BY_ID[team.cellId]?.order ?? 0;
  return (
    <div className="quit-overlay" onClick={onCancel} data-no-pan>
      <div className="quit-panel" style={{ ['--team' as string]: team.color }} onClick={(e) => e.stopPropagation()} role="alertdialog" aria-modal="true" aria-labelledby="quit-title" aria-describedby="quit-desc">
        <Hexagon color={team.color} size={52} label={team.name.charAt(0).toUpperCase()} />
        <h2 id="quit-title">{STRINGS.quitTitle(team.name)}</h2>
        <p id="quit-desc">{STRINGS.quitMessage(team.name, cell, round)}</p>
        <div className="quit-actions">
          <button ref={cancelRef} type="button" className="btn" onClick={onCancel}>
            {STRINGS.keepPlaying}
          </button>
          <button type="button" className="btn quit-confirm" onClick={onConfirm}>
            {STRINGS.quitConfirmYes(team.name)}
          </button>
        </div>
      </div>
    </div>
  );
}
