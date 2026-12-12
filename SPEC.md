# SPEC: "Societies & AI" — As-Built Specification (v3 rules)

> **Status:** describes the shipped game as of the v3 redesign: **5 metrics**,
> a **branching map** with toll crossroads, **immediate cell effects (no items)**,
> decision cards plus **global-event cards**, and pin visuals for strong/weak
> societies. Verified: `npm test` 31/31 pass, `npm run build` green.
> Design history/decisions: [`todo.md`](./todo.md).

---

## 1. Overview

A browser-based, turn-based board game about how AI develops inside societies.
Four teams each run a **society** with **5 metrics**. There are **no dice and no
items**: on a turn a society draws a card — a decision (or a global event) — picks
an option bundling stat operations and a stat spend, then rolls fate stones to move along a
**branching map**, then resolves the landing cell immediately. At crossroads the
moving society chooses its branch and sticks to it until the branches reconverge:
scenic branches are free but longer; tunnel/lift shortcuts are shorter but charge
a metric toll. First society to reach **Utopia** wins; Population 0 eliminates;
the last society alive wins by survival.

- **Stack:** Vite 6 + React 18.3 + TypeScript 5.6 (strict), frontend-only, plain
  CSS in one `src/styles.css`, no binary assets (all art is CSS/SVG).
- **Persistence:** full state in `localStorage` under `societies-ai:game:v7`
  (shape changed in v3; older saves are ignored), resuming even mid-move/route.
- **Players:** ≥4 humans at one screen split into exactly 4 teams.

## 2. Architecture

```
src/
  content/         # ALL theme/context lives here (swap this folder to reskin)
    cards.ts       # START_CARD + DECK (decisions + global events)
    cells.ts       # the map graph: nodes (CELLS) + EDGES (branches/tolls), validation
    boardLayout.ts # tile/step/padding metrics (positions live on cells)
    eras.ts        # eras by main-route order (Utopia excluded)
    cellTypes.ts   # look per cell type
    teams.ts       # team slots, MIN_PLAYERS
    initialState.ts# starting metrics, ranges, stone/reroll counts, CRITICAL_FRACTION
    strings.ts     # all UI text + metric labels
    brand.ts       # home title/timeline, board stamp, deck mark
  logic/
    reducer.ts     # state machine; applies ResolutionPlans atomically
    effects.ts     # clamping, net deltas, conditions, formatting
    options.ts     # evaluateOption(): card pipeline (incl. global effectsAll)
    handlers/
      statOps.ts       # STAT_OP_HANDLERS registry (one handler per StatOp kind)
      cellActions.ts   # CELL_ACTION_HANDLERS registry (one per CellAction kind)
    deck.ts teams.ts random.ts useGame.ts
    layout.ts      # graph geometry: node points + edge segments for rendering
    logic.test.ts  # 33 tests
  components/      # setup screens + game/ (GameScreen, BoardWorld, Stages incl.
                   # CardStage/CellPanel/RoutePanel, Sidebar, Minimap, useCamera)
  types.ts  main.tsx  App.tsx (HOME→PLAYERS→TEAMS→NAMING→INTRO→PLAYING→ENDED)
```

Everything resolves through pure evaluators into immutable **resolution plans**
(metric/position/status/pool/closure changes + log notes) applied atomically by
the reducer, which then runs elimination/Utopia/survival checks. Neither the
reducer nor components branch on effect kinds — new categories are one handler
function + one registry entry (`Record<Kind, Handler>`, compile-enforced).

## 3. Metrics & teams (5 metrics)

| Key | Label | Range | Start |
|---|---|---|---|
| `compute` | AI Infrastructure | 0–20 | 3 |
| `engineers` | AI Engineers | 0–20 | 3 |
| `governance` | Governance on AI | 0–20 | 3 |
| `innovation` | Innovation | 0–20 | 3 |
| `population` | Population | 0–60 | 10 |

Clamped after every operation. Population 0 eliminates (checked after every
bundle, for every affected society). A metric ≤15% of its range (population ≤3)
is **critical**: red in the sidebar and flashing on the pin (§8).

Teams are the 4 coloured slots. A `Team` tracks `cellId` (map node), `prevCellId`
(node before its last own move), `totalSteps`, `eliminated`, `hasWon`,
`stuckCellId`, `forcedBranchId`, `scoutNext`, `extraTurns`.

## 4. Setup

HOME → PLAYERS (≥4 names, or one-per-line file import) → TEAMS (seeded balanced
deal into 4, reshuffle differs) → NAMING (unique society names) → INTRO
(2017 `START_CARD`: +1 Infrastructure/Engineers/Innovation to all, once) → PLAYING.

## 5. Turn flow

`DRAW_CARD → SHOW_CARD → ROLL → REROLL → BONUS_CHOICE (only with a combination) → CHOOSE_STONE → MOVE ⇄ ROUTE_CHOICE → CELL_EVENT/SELECT_TARGET → END_TURN`

1. **Draw** from the shuffled deck (empty deck reshuffles discard).
2. **SHOW_CARD** — card opens hero-sized with compact step-badge option rows
   (net preview per option). Clicking away / **See positions** docks it small
   top-right; **clicking a highlighted landing cell applies that option**.
   Clicking an option row selects it (landing highlighted; primary button then
   applies it). Clicking the docked card reopens it. Pipeline (§5.2):
   requires → own effects → effectsAll → spend. Movement is then decided by the stones (roll 5, up to 3 single-stone rerolls, choose one stone — its value is the step count). Keeping a combination (pair/trio/full house/straight/four/five of a kind) grants a bonus of +1…+4 to a stat the player picks (`detectCombination` in `logic/fateStones.ts`); matching stones glow live during rolling/rerolling, and five-of-a-kind gets the magic animation.
3. **MOVE** — one edge per animation tick (420 ms), forward or backward
   (backward walks edges in reverse). At a fork with steps remaining the move
   pauses in **ROUTE_CHOICE** (§6) unless the branch is forced, closed, or the
   only affordable one. Passing *over* a passingBonus cell pays out mid-move.
4. **CELL_EVENT / SELECT_TARGET** — the landing cell resolves immediately (§7).
   Simple/choice cells apply via the panel; targeted cells (player-chosen
   targets) go through SELECT_TARGET with per-target previews; declinable where noted.
5. **NEXT_TEAM** — extra turns replay the same society; stuck societies are
   skipped (and released if freed meanwhile); eliminated societies are skipped.

### 5.1 Global-event cards

`Card.global` cards (6 in the deck) add `effectsAll` to their options: after the
drawing society's own effects, every living society takes those operations
(epidemics, heatwaves, crashes, blackouts, baby booms, arms races), then the
drawer's spend and movement resolve normally. Each society eliminated by a global
event is eliminated immediately.

## 6. The branching map

60 nodes (`CELLS` in `content/cells.ts` — a generated 56-node main route (orders 0–55) in an 8-column snake with ROW_GAP=3 between rows, plus 4 shortcut nodes on dedicated lane rows between snake rows; every centre is a distinct integer grid point, and board pixel size is derived from the coordinate bounds so the board grows with the map — never crowded into a fixed frame. `validateCells` rejects duplicate grid positions)
connected by directed `EDGES`. Main route: Start → … → Toll gate (fork A) →
… → Toll gate (fork B) → … → Utopia.

- **Fork A** (order 11): scenic main branch `c1-main` (4 cells, free) vs tunnel
  `c1-shortcut` (2 cells, fork edge costs **2 Innovation**), reconverging at `c10`.
- **Fork B** (order 35): scenic `c2-main` (3 cells, free) vs express lift
  `c2-shortcut` (2 cells, fork edge costs **3 Governance**), reconverging at `c19`.

Rules: choosing a branch happens when the move *reaches* the fork with steps left
(ROUTE_CHOICE panel shows branch label, toll, and — only if scouted — the first
cell's effect on each side); you then follow that branch until reconvergence.
A toll you cannot pay removes that branch from the choice. **Forced route**
(cell effect) pins a society to a named branch family at its next fork (consumed
there; falls back to the affordable branch if the forced one is unaffordable or
closed). **Road closure** closes a named branch for the next society reaching
that fork (consumed at presentation; does not accumulate). **Scout** (cell
effect) makes the next fork's branches fully previewed. Backward moves retrace
edges in reverse and re-ask at reconvergences.

Leader/last-place/nearest comparisons use BFS **depth** from Start
(`NODE_DEPTH`), tie-broken by cumulative forward steps.

## 7. Cells — immediate effects, no items

Every cell resolves the moment it is landed on (or passed over, for passing
bonuses). Targeted effects resolve their society by mode: **chosen by you,
the leader, last place, nearest ahead, nearest behind, or random** (`TargetSpec`).

| Category | Kinds (all in `CELL_ACTION_HANDLERS`) |
|---|---|
| Position | `shortcut{to}` jump ahead — destination **applies** · `setback{to}` fall back — destination does **not** apply · `repeatMove` move the same distance again (once per turn) · `secretPassage{to}` teleport, no destination effect · `pushBack{target}` rival returns to `prevCellId` |
| Turn | `extraTurn` full second turn · `stuck` lose next turn(s) until another society lands on this cell |
| One society | `tax` self −amount · `leaderPenalty` leader −amount · `underdogBoost` last +amount · `duel` compare a metric, winner takes amount from loser (tie: nothing) · `neighborEffect` just-ahead & just-behind ±amount · `trade` give/receive fixed amounts with a chosen society · `passingBonus` paid to anyone passing over |
| All societies | `harvest` each gains by own threshold metric value · `redistribution` everyone ±1 toward the metric average |
| Map state | `tollGate` fork information (toll charged on the fork edge) · `forcedRoute` pin a rival's next branch · `scout` preview next fork · `sharedPool` first visitor pays taxAmount in, next takes the whole pool · `roadClosure` close a branch for the next society |

Plus generic `stats`, `choice` (authored pick-one), `conditional`, `none`.
Board state carried between turns: shared pools (`pools` by cell) and road
closures (`closures` by branch family) live in `GameState`; stuck/forced/scout
live on teams. Map highlights: shortcut `a2` jumps to order 20, secret passage `y1` -> `a3`, setback `y2` -> order 35 toll gate, repeat order 28, stuck `b3`/order 50, pool order 3, closure order 34, scout order 33.

## 8. Presentation & pin visuals

Printed-board look over the graph: tiles at node points, era-coloured main-route
segments, brass dashed shortcut segments, minimap with all edges/pawns/camera.
Roads are drawn only orthogonally (up/down/left/right) via `elbowPoint` Manhattan
routing — never diagonally. Each fork has dedicated unique milestone entry tiles
(Fork A/B scenic and tunnel/lift, plus Toll gate A/B on the approach).
Camera pan/zoom/pinch, auto-fly per turn, following the pawn, framing reachable
landings during SHOW_CARD. **Pins carry state:** strong societies (combined
Infrastructure+Engineers+Governance+Innovation ≥ 52) get a larger gold-glowing
pawn; a society with any critical metric (§3) flashes red with an alert badge;
stuck (lock), scouted (eye), forced-route (flag) and extra-turn (repeat) badges
sit on the pawn and in the sidebar chips. Hovering a cell previews its exact
outcome for the active society. Reduced-motion respected.

## 9. Win / elimination

- **Utopia:** reaching the Utopia node by any means (own move, shortcut jump,
  being pushed/helped) wins immediately (own-move landing shows the win slip first).
- **Elimination:** Population ≤ 0 after any bundle (own, targeted, or global).
- **Survival:** one living society left wins. **Deck exhausted** (both piles
  empty): deepest living society wins; none alive → no winner.

## 10. State, persistence, actions

`GameState`: phase, players, teams (§3), activeTeamIndex, round, deck/discard,
turn (step, card, chosenOptionId, stepsRemaining, moveDirection, moveStepsTaken,
closedBranchId, repeatUsed, lastDelta), log, pools, closures, winner fields,
intro snapshots. Turn actions: `DRAW_CARD`, `CHOOSE_OPTION`, `MOVE_STEP`,
`CHOOSE_ROUTE`, `APPLY_CELL`/`CHOOSE_CELL_OPTION`/`RESOLVE_CELL_TARGET`
(optional seed for random targets), `DECLINE_CELL`, `NEXT_TEAM`, plus setup/meta.
Saved under `societies-ai:game:v7`; wrong-step actions are ignored.

## 11. Tests

35 tests: stat-op semantics + registry extensibility, option pipeline (canonical
hub incl. toll + passing bonus), graph validity/geometry/era coverage, deck,
every cell-effect family (duel, leader/underdog, neighbours, trade,
harvest/redistribution, shortcut/setback routing, shared pool, stuck/release,
road closure, route toll), global cards, backward clamp, elimination/survival,
extra turns, Utopia overshoot, wrong-step actions.

## 12. Editing & extending

|File|Controls|
|---|---|
|`content/cards.ts`|START_CARD + cards (decisions + global); data-only for existing kinds|
|`content/cells.ts`|all nodes, edges, branch families and tolls; validated in dev|
|`content/eras.ts`, `cellTypes.ts`, `boardLayout.ts`, `brand.ts`|era/table presentation, tile metrics, brand chrome|
|`content/teams.ts`, `initialState.ts`, `strings.ts`|slots, metrics/caps, UI text|
|`logic/handlers/statOps.ts`|new stat-op kind: handler + registry line|
|`logic/handlers/cellActions.ts`|new cell category: handler + registry line|

Run: `npm install`, `npm run dev`, `npm test`, `npm run build`.
