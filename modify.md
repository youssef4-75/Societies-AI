# Modifying Societies & AI — every aspect of the game

Everything that defines a version/level of the game lives in the files below.
Changing **data** (card/cell content, numbers, tolls, eras, starting metrics)
creates a new level/variant with no logic changes. Adding a **new kind** of
effect is still contained: one handler function + one registry line (see
§7–§8). After any structural change (cell ids, state shape, metric set), bump
`STORAGE_KEY` in `src/logic/useGame.ts` so old saves don't break, then run
`npm test` and `npm run build`.

| Aspect | Main file(s) to edit |
|---|---|
| Cards (decisions + globals) | `src/config/cards.ts` |
| Cells & their effects | `src/config/cells.ts` (`SPECIALS`, `fillerAction`) |
| Map shape, forks, tolls | `src/config/cells.ts` (`snake`, `branchGrid`, `EDGES`), `src/config/boardLayout.ts` |
| Stat effects (`StatOp`) | compose in cards/cells; new kinds in `src/logic/handlers/statOps.ts` |
| Cell behaviours (`CellAction`) | compose in cells; new kinds in `src/logic/handlers/cellActions.ts` |
| Targeting (who is affected) | `TargetSpec` in cell actions (see §6) |
| Metrics, starting values, caps | `src/config/initialState.ts`, labels in `src/config/strings.ts` |
| Teams / player counts | `src/config/teams.ts` |
| Eras & cell look | `src/config/eras.ts`, `src/config/cellTypes.ts` |
| Icons | `src/components/Icon.tsx` (`PATHS`, `METRIC_ICON`) |
| All UI text | `src/config/strings.ts` |
| Turn flow / win rules | `src/logic/reducer.ts` (careful — see §11) |
| Card evaluation pipeline | `src/logic/options.ts` |
| Board geometry from coordinates | `src/logic/layout.ts` (derived automatically) |

---

## 1. Cards — `src/config/cards.ts`

`START_CARD` is the 2017 intro card (never drawn). `DECK` is the draw pile
(40 short cards: 28 decisions + 12 globals). Content builders at the top of the
file keep entries compact: `C(id, title, description, category, options[, global])`,
`O(id, label, steps, extra)`, and stat-op builders `D` (delta), `CV` (convert),
`ML` (multiply), `SB` (scaleBy), `SW` (swap), `AL` (setAtLeast), `IF` (conditional).

```ts
C('c01', 'Build more data centers', 'Racks need builders and power.', 'Industry', [
  O('hub', 'Regional hub · convert ×2', 4, {
    effects: [CV('governance', 'compute', 3, 2, 2)],   // run first, ×2 conversions
    spend: { compute: 8 },                              // paid after effects
  }),
  O('pilot', 'Pilot site · convert ×1', 2, {
    effects: [CV('governance', 'compute', 3, 2)],
    spend: { compute: 4 },
  }),
])
```

Card option fields (`CardOption` in `src/types.ts`):

| Field | Meaning |
|---|---|
| `id`, `label` | Unique id; short player-facing label (the steps badge is drawn from `steps`) |
| `requires` | Holding thresholds on the drawing society — checked, **not** paid |
| `effects` | `StatOp[]` applied to the drawing society, in order, clamped per op |
| `effectsAll` | `StatOp[]` applied to **every** living society (global cards), after own effects, before own spend |
| `spend` | Paid from post-effect stats; option is invalid if it would go below 0 |
| — | Movement is **not** on the card: after the option resolves, the society rolls fate stones (`src/logic/fateStones.ts`); the chosen stone's value is the step count |

Rules that keep cards playable (enforced by tests):

- Keep descriptions to **one short sentence** and labels to a few words — the hero
  card renders scaled and long content overflows the stage.
- Every card must have at least one option affordable from a typical start
  (post-intro metrics), otherwise a society can be soft-locked by its draw.
  A cheap/backwards "cautious" option is the usual pattern.
- Authored conversions must be fully affordable (`times` count), else the option
  is disabled with a reason — conversions can't silently half-fire on cards.
- To add a **global event**: set `global: true` on the card (5th `C(...)` arg)
  and put the shared impact in options' `effectsAll`; the drawing society still
  pays `spend` and moves `steps`.

## 2. Cells & board map — `src/config/cells.ts`, `src/config/boardLayout.ts`

The board is a generated graph of **60 nodes**: a 56-node main route
(orders 0–55) in an 8-column snake (`BOARD_COLS`), 4 shortcut nodes, and edges
in `EDGES`. Board shape constants live in `boardLayout.ts`
(`BOARD_COLS`, `ROW_GAP = 3`, `TILE`, `STEP`, `BOARD_PADDING`). Pixel board size
is **derived from cell coordinates** (`computeGeometry`), so more cells ⇒ bigger
board, never a more crowded one.

Where to change what:

| Change | Where |
|---|---|
| A specific cell's effect/title | `SPECIALS[order]` in `cells.ts` |
| Filler cells everywhere | `fillerAction(order)` cycle (every 8th cell) |
| Cell titles/descriptions | `THEMES` pool + `SPECIALS` overrides |
| Snake width / row spacing | `BOARD_COLS`, `ROW_GAP` in `boardLayout.ts` |
| Fork positions | Toll-gate orders in `SPECIALS` (currently 11 and 35) + `branchGrid` + `EDGES` |
| Branch lane coordinates | `branchGrid(kind, i)` — keep **integer** grid points on free lane rows |
| Tolls | `costMetric`/`costAmount` on the shortcut fork edge in `EDGES` |
| Era boundaries | `from`/`to` order ranges + `labelAt` in `src/config/eras.ts` |

Invariants (validated in dev by `validateCells()` and in tests):

- Every cell has a **unique integer grid position** (tiles can never overlap);
  branch lanes sit on their own integer rows between snake rows.
- Every non-Utopia cell has an outgoing edge; fork branches reconverge.
- Roads are drawn only orthogonally (see `elbowPoint` in `src/logic/layout.ts`) —
  positions only, no diagonal segments are ever emitted.

To add a fork: pick a spine order as the toll gate, insert detour nodes on the
free lane rows, add edges (scenic edge free, shortcut fork edge with
`costMetric`/`costAmount`, branchFamily for both lanes), and give the branch
entry tiles unique titles/types. Keep total cell count in mind if you shorten
the main route to compensate.

## 3. Cell effects — `CellAction` (in `src/config/cells.ts`, types in `src/types.ts`)

Every cell resolves **immediately** when landed on — there are no items.
Set `action` in `SPECIALS` (or return it from `fillerAction`):

| Kind | Fields | Behaviour |
|---|---|---|
| `none` | — | Nothing |
| `stats` | `ops: StatOp[]` | Apply ops to self |
| `choice` | `options: {label, ops?}[]` | Player picks one (UI panel) |
| `conditional` | `if`, `then`, `else?` | Delegates to a branch action by condition |
| `shortcut` | `to: cellId` | Jump ahead; **destination applies its effect** |
| `setback` | `to: cellId` | Fall back; destination does **not** apply |
| `repeatMove` | — | Move forward again by the distance just moved (once/turn) |
| `secretPassage` | `to: cellId` | Teleport to another branch; no destination effect |
| `pushBack` | `target` | Target returns to the cell before its last move |
| `extraTurn` | `if?` | Full second turn after this one |
| `stuck` | — | Lose turns until another society lands on this cell |
| `tax` | `metric`, `amount` | Self −amount |
| `leaderPenalty` | `metric`, `amount` | Furthest-ahead rival −amount |
| `underdogBoost` | `metric`, `amount` | Furthest-behind rival +amount |
| `duel` | `metric`, `amount`, `target` | Higher metric takes `amount` from lower (tie: nothing) |
| `neighborEffect` | `metric`, `amount` (signed) | Societies just ahead/just behind ±amount |
| `trade` | `giveMetric/Amount`, `receiveMetric/Amount`, `target` | You give one metric, receive another |
| `passingBonus` | `metric`, `amount` | Paid mid-move when passing over (not only on landing) |
| `harvest` | `metric`, `thresholdMetric`, `threshold`, `highAmount`, `lowAmount` | Everyone gains by own metric value |
| `redistribution` | `metric` | Everyone ±1 toward the average of that metric |
| `tollGate` | `branchFamily` | Fork information (toll itself is on the fork edge) |
| `forcedRoute` | `branchFamily`, `target` | Target must take that branch at its next fork |
| `scout` | — | Next fork shows full branch effects |
| `sharedPool` | `metric`, `taxAmount` | First visitor pays in; next takes the whole pool |
| `roadClosure` | `branchFamily` | Branch closed for the next society at that fork (no stacking) |

## 4. Stat effects — `StatOp` (compose in cards/cells)

| Kind | Signature | Notes |
|---|---|---|
| `delta` | `{metric, amount}` | Signed change, clamped |
| `convert` | `{from, to, spend, gain, times?}` | Per conversion: −spend `from`, +gain `to`; `times` caps repeats |
| `multiply` | `{metric, factor}` | Floored, then clamped (e.g. 0.5 halving) |
| `scaleBy` | `{metric, basedOn, per, cap?}` | +1 per `per` of `basedOn`, optional cap |
| `swap` | `{a, b}` | Exchange two metrics |
| `setAtLeast` | `{metric, value}` | Raise to at least `value` |
| `conditional` | `{if, then[], else?[]}` | Branch by `Condition` |

Metrics are the five keys only: `compute` (AI Infrastructure), `engineers`,
`governance`, `innovation`, `population`. **Conditions** are
`{metric, gte?, lte?}`, `{metricIsHighest}`, or `{metricIsLowest}`.

## 5. Targeting — who a cell effect hits

Targeted cell actions take a `target: TargetSpec`:

```ts
{ mode: 'choose' }        // UI: player picks a living rival (preview shown)
{ mode: 'leader' }        // furthest ahead by map depth
{ mode: 'last' }          // furthest behind
{ mode: 'nearestAhead' }  // next society ahead of the actor
{ mode: 'nearestBehind' } // next society behind the actor
{ mode: 'random' }        // random rival (seeded at apply time)
```

`leaderPenalty`/`underdogBoost`/`neighborEffect` resolve their targets
automatically. Leader/last comparisons use BFS depth (`NODE_DEPTH`, computed
from `EDGES`) — if you add edges, depths recompute automatically.

## 6. Metrics, teams, starting values — `initialState.ts`, `teams.ts`

- `INITIAL_METRICS`, `METRIC_RANGES` (0–20, Population 0–60), `METRIC_ORDER`
  (display order) in `src/config/initialState.ts`
- `STONE_COUNT` / `MAX_REROLLS` (fate-stone hand size and reroll budget), `CRITICAL_FRACTION` (≤15% of range =
  pin/sidebar warning)
- Team colours/names and `MIN_PLAYERS` in `src/config/teams.ts`
  (exactly 4 team slots; raise `MIN_PLAYERS` and slot count together if needed)
- Metric display names live in `METRIC_LABELS` (`src/config/strings.ts`) and
  icons in `METRIC_ICON` (`src/components/Icon.tsx`)

## 7. Adding a new stat-op kind (code, contained)

1. Add the variant to the `StatOp` union in `src/types.ts`.
2. Write **one handler** in `src/logic/handlers/statOps.ts` and register it in
   `STAT_OP_HANDLERS` (`apply` + `describe` — `describe` feeds previews/chips/logs).
   The registry is typed `Record<StatOp['kind'], …>`, so TypeScript forces this step.
3. Use it in card/cell data; add a unit test in `src/logic/logic.test.ts`.
   No reducer/UI changes are needed — `evaluateOps` dispatches by registry.

## 8. Adding a new cell-action kind (code, contained)

1. Add the variant to the `CellAction` union in `src/types.ts`.
2. Write **one handler** in `src/logic/handlers/cellActions.ts`
   (`needsTarget`/`needsChoice`/`evaluate`/`describe`) and register it in
   `CELL_ACTION_HANDLERS`. Handlers return a resolution plan; they never mutate state.
3. Movement-like kinds (teleports/repeat) also need routing in `gameReducer`
   (`APPLY_CELL` special cases) — everything else flows through the generic
   plan application, previews, logging, elimination and Utopia checks for free.
4. Add the kind to `ACTION_KINDS` validation in `cells.ts` and a handler test.

## 9. Presentation — eras, types, icons, text, styles

- Eras: names/years/mottos/colours/order ranges/label positions in
  `src/config/eras.ts` (order = main-route index; Utopia order is era-less).
- Cell-type look: stamp colour, paper colour, label, icon per type in
  `src/config/cellTypes.ts` (types: start/neutral/boom/crisis/policy/milestone/utopia).
- Icons: add a stroke path to `PATHS` in `src/components/Icon.tsx` (24×24, currentColor).
- Every player-facing string: `src/config/strings.ts` (actions, hints, metric labels).
- Card/cell/panel styling: classes in `src/styles.css` (`.acard…`, `.slip…`,
  `.targetbtn…`, `.quit-…`); board rendering in `BoardWorld.tsx`/`Minimap.tsx`
  reads geometry from `src/logic/layout.ts` — board size is derived, don't hardcode it.
- Strong/critical pin visuals: thresholds are `score ≥ 52` (gold glow) and
  `CRITICAL_FRACTION` (red flash) — tuned in `BoardWorld.tsx`/`Sidebar.tsx`.

## 10. Turn flow & win rules — `src/logic/reducer.ts` (change with care)

Current flow: `DRAW_CARD → SHOW_CARD → MOVE ⇄ ROUTE_CHOICE → CELL_EVENT/
SELECT_TARGET → END_TURN`, then `NEXT_TEAM` (extra turns replay the same
society; stuck societies are skipped and released when freed; eliminated skipped).

- Win/elimination checks live in `applyPlan` (Population ≤ 0 eliminates;
  reaching Utopia by any means wins; last society alive wins by survival).
- Card pipeline order (don't reorder casually):
  requires → own effects → `effectsAll` → spend → move (`src/logic/options.ts`).
- Movement: `MOVE_STEP` walks one edge per tick; at forks it pauses in
  `ROUTE_CHOICE` unless the branch is forced, the only affordable one, or the
  other branch is closed. Fork tolls are on edges (`EDGES`), paid in `performStep`.
- If you change `GameState`/`Team` shape or cell ids, **bump `STORAGE_KEY`**
  in `src/logic/useGame.ts` (currently `v6`) or stale saves will break.

## 11. Making a new version / level — checklist

1. **Data-only variant** (new level): edit cards/cells/eras/metrics/tolls above;
   keep every card with a start-affordable option and every cell reachable.
2. **Structural variant** (new map): rebuild `CELLS`/`EDGES` keeping invariants —
   unique integer grid points, orthogonal-only road drawing is automatic via
   `elbowPoint`, every cell has an outgoing edge, branches reconverge.
3. **New mechanics**: add handler kinds per §7–§8, plus a test each.
4. Bump `STORAGE_KEY` if ids/shape changed.
5. Run `npm test` (content validation: registered kinds, affordable options,
   geometry separation, dynamic bounds) and `npm run build`.
6. Update the counts in `SPEC.md`/`README.md` (cell count, deck size, tests).
