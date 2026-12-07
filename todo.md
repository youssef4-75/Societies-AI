# TODO: From presentation game to real game — redesign plan

> **Status:** implemented (2026-12-07). All phases below are built: no-dice decision
> cards, stat-ops/cell/item handler registries, interactive cells, items/status,
> rewritten tests (35/35) and a green build. The deck was later trimmed to 18 short
> cards (one-sentence descriptions) so the scaled hero card fits the screen — §4.2's
> 36-card target was deliberately not kept. `SPEC.md` now describes the v2 rules as
> shipped. Decisions **D1–D10** were resolved by adopting the recommendations in §10
> (bundle evaluation, spend-to-move, pushed-to-Utopia wins, no landing-cell chains,
> any-other-society targeting, turn-start items, 2-item cap, discard reshuffle, v2 saves).
> **v3 supersedes parts of the above (2026-12-07):** 5 metrics only (Energy/Trust removed), items deleted (all cell effects immediate), branching map with toll crossroads and route choices, global-event cards, and strong/critical pin visuals. See the rewritten `SPEC.md`.

---

## 1. Goal and the one example turn that defines the design

Today the game is presenter-driven theatre: draw a card (fixed effect), roll dice,
move by a die. The redesign turns it into a real game of decisions:

- **No dice.** Movement comes from the card you draw and the stats you spend.
- **Cards are decisions**, not events that happen to you. Each card offers options
  (move 1, 3 or 5… up to a hard cap of **6 steps per card**, forwards *or* backwards),
  where moving further costs more of a chosen metric.
- **Card effects are varied stat operations** — plain deltas, conversions
  (3 Energy → 2 Infrastructure), multiplications, conditionals, swaps — but cards
  only ever modify **your own** stats plus your movement. Interaction between
  societies lives in **cells and items**.
- **Cells are interactive events**, not flat bonuses: they can move other societies,
  block a rival's turn, grant an extra turn, or hand you an **item** for later.

### Canonical turn (the design in miniature)

1. Society draws **"Build more data centers"**.
2. The card offers a conversion: *each 3 Energy Supply → 2 AI Infrastructure*
   (data centers consume energy but give infrastructure).
3. The card offers movement: *spend 2 AI Infrastructure per step, choose 1–6 steps*
   (6 is the per-card maximum). The society picks **4 steps**.
4. It moves and lands on an **Ally cell**: *"Select one society to help: move it
   forward 2. If you do, gain +1 Public Trust."* The society chooses a rival,
   helps it, and gains trust.

Every system below exists to make this turn — and its variations — work well.

## 2. Design principles

1. **Agency over luck.** Remove dice entirely. The only randomness left is the deck
   order and team formation. A player who aims for a good cell and can afford it
   should usually reach it — skill replaces rerolls.
2. **One decision per card.** Choosing a card option is a single bundle:
   *costs + stat operations + movement*. No separate conversion phase (see D1).
3. **Preview everything.** Before confirming, the UI shows the exact resulting
   stats and landing cell ("if you choose this: Energy 9→3, Infrastructure 4→8→0,
   move 4 → lands on *GPU shipment*"). A presenter/audience must never need mental
   arithmetic. Disabled options explain *why* ("Needs 6 Energy").
4. **Cards are selfish, cells are social.** Cards never target other societies;
   all take-that / help effects happen on cells (and via items), where they're
   visible, telegraphed, and can be shielded.
5. **Stats are a currency with a second job.** Metrics are both your engine
   (spending them moves you) and your vulnerability (running one to 0 is bad or
   blocks good options). Population 0 remains elimination.
6. **Backward is a real choice, not a punishment.** Some options deliberately step
   back (deliberation, safety, better cells behind you) in exchange for stats.
7. **Keep the presentation soul.** Click-driven beats, Space/Enter primary action,
   educational descriptions on every card/cell, printed-board look. Decisions must
   stay presentable: max ~3 options per card, readable numbers.
8. **Extensible by registration, not by surgery.** Adding content in an existing
   category (a new card using today's ops, a new cell using today's actions) is a
   data-only change. Adding a **new category** — a new stat operation, a new cell
   behaviour, a new item kind — means writing **one handler function and linking
   it in a registry**; the reducer, turn flow and UI must not need to change.
   See the extensibility contract below; this is a design requirement of the
   engine, not a nice-to-have.

### Extensibility contract (cards, cells, items)

The engine must never contain `switch`/`if`-chains on an effect kind scattered
through the reducer or components. Instead, every extensible kind is a
discriminated union dispatched through a **registry** — a plain
`Record<Kind, Handler>` map in one dedicated file per family:

| Family | New kind = | Registry (proposed home) | Engine calls |
|---|---|---|---|
| Stat operations (§4.1 `StatOp`) | one pure handler + one registry entry + one union member | `STAT_OP_HANDLERS` in `src/logic/handlers/statOps.ts` | `evaluateOps` loops ops and delegates to `STAT_OP_HANDLERS[op.kind]` — it never inspects `kind` itself |
| Card behaviours (`CardOption`) | a new `StatOp` (above), or — if a future card category needs card-level behaviour — one card-behaviour handler | `CARD_HANDLERS` in `src/logic/handlers/cards.ts` (only if a category beyond the §4.1 bundle is ever needed) | `applyOption` stays the generic requires → effects → spend → steps pipeline for all card content |
| Cell behaviours (§6.1 `CellAction`) | one handler + one registry entry + one union member | `CELL_ACTION_HANDLERS` in `src/logic/handlers/cellActions.ts` | `evaluateCell` looks up `CELL_ACTION_HANDLERS[action.kind]` and returns a generic resolution plan (below) |
| Items (§7) | one catalogue entry; one handler only if its timing/effect is new | `ITEM_HANDLERS` in `src/logic/handlers/items.ts`, keyed by item id | turn-start/reactive hooks call the registry; the catalogue stays data |

Handler contract (all families):

- **Pure and plan-returning.** A handler receives the relevant context (metrics /
  teams / actor / target) and returns a *plan* — stat deltas per affected team,
  position changes, items granted/consumed, blocks, extra turns, log notes —
  it never mutates `GameState`. The reducer applies plans atomically, so every
  present and future handler automatically gets elimination checks, logging,
  floaters and save/load for free.
- **Self-describing.** Each handler also provides `describe(...)` text (chip /
  tooltip / log wording, fed from `strings.ts`) so previews and logs work for
  new kinds without touching components. The generic option/target/cell panels
  (§8) render whatever the plan + description say; no per-kind components.
- **Compiler-enforced completeness.** Registries are typed
  `Record<Union['kind'], Handler>`, so adding a union member without a handler
  is a TypeScript error, not a runtime surprise. Content/save validation (§9)
  additionally rejects unknown kinds at runtime (defence for edited saves).
- **Injectable for tests.** `evaluateOps`/`evaluateCell` accept an optional
  registry parameter defaulting to the production one, so a test can register a
  dummy handler and prove a new kind flows end-to-end without touching prod code.

Checklist for adding a new category later (the full extent of the friction):

1. Add the kind to the union in `src/types.ts` (with its payload shape).
2. Write its handler function and add **one line** to the family's registry.
3. Add its `describe` strings (and an icon in `Icon.tsx` if it shows in the UI).
4. Add validation rules + unit tests for the handler.

Explicitly **not** on that list: the turn state machine, `NEXT_TEAM`, movement,
elimination checks, `GameScreen`'s primary-action mapping, and every existing
handler. If a proposed new category seems to require editing those, the design
has failed this contract — widen the plan/handler interface instead.

## 3. Target turn flow (new state machine)

```
DRAW_CARD ──► SHOW_CARD (decision + options, live previews)
           ──► APPLY_OPTION        (pay costs, run stat operations, log deltas)
           ──► MOVE                (animate pawn, signed steps, camera follows;
                                    clamp at cell 0, cap overshoot at Utopia)
           ──► CELL_EVENT ──► (optional sub-flow, §6)
           │        ├─ SELECT_TARGET      (another society must be chosen)
           │        ├─ SELECT_OPTION       (cell offers a choice / decline)
           │        └─ CONFIRM_TARGET
           ──► END_TURN ──► NEXT_TEAM
```

Turn-start item window (proposed, see D6): before drawing, if the active society
holds a usable item it may play **one** item ("Use an item or continue"), then draws.
Reactive items (shield/key) resolve automatically when triggered, with a log line.

`NEXT_TEAM` must skip: eliminated teams, and **blocked** teams (a blocked team logs
"X is blocked and skips this turn", consumes one block charge, and play passes on;
the round counter only increments when play wraps past team 0 to a team that
actually plays).

## 4. Cards redesign

### 4.1 New card model (proposed `src/types.ts`)

```ts
type StatOp =
  | { kind: 'delta';    metric: MetricKey; amount: number }
  | { kind: 'convert';  from: MetricKey; to: MetricKey; spend: number; gain: number; times?: number /*cap, default 1*/ }
  | { kind: 'multiply'; metric: MetricKey; factor: number; mode?: 'floor' | 'round' }
  | { kind: 'scaleBy';  metric: MetricKey; basedOn: MetricKey; per: number; cap?: number }
  | { kind: 'swap';     a: MetricKey; b: MetricKey }
  | { kind: 'setAtLeast'; metric: MetricKey; value: number }
  | { kind: 'conditional'; if: Condition; then: StatOp[]; else?: StatOp[] };

type Condition =
  | { metric: MetricKey; gte?: number; lte?: number }
  | { metricIsHighest: MetricKey } | { metricIsLowest: MetricKey };

interface CardOption {
  id: string;
  label: string;                 // "Build 2 data centers — move 4"
  detail?: string;               // flavour/consequence line for players
  spend?: Partial<Record<MetricKey, number>>;  // paid after effects, must stay ≥ 0
  requires?: Partial<Record<MetricKey, number>>; // holding thresholds (not spent)
  effects?: StatOp[];            // applied first, in order, clamped per op
  steps: number;                 // signed; invariant: −6 ≤ steps ≤ 6
}

interface Card {
  id: string; title: string; year?: number;
  description: string;           // educational stakes of the decision
  category?: string;             // e.g. Research / Industry / Policy / Risk
  options: CardOption[];         // 1–3 options, incl. optionally a 0-step abstain
}
```

Notes:

- **Costs vs requirements (D2):** the canonical example uses *spend* for movement
  ("for each 2 infrastructure it has" = each step costs 2, so moving 4 needs 8 and
  spends 8). The model supports both spend and holding-requirements so individual
  cards can do either — recommended default is **spend**, because it makes stats a
  real currency and prevents a rich society free-riding every turn.
- **Op ordering is part of the design:** check `requires` against current stats →
  apply `effects` in array order (clamp after every op) → pay `spend` from the
  *resulting* stats → move `steps`. Conversions therefore finance the movement they
  enable (the data-center example: Energy converts into the Infrastructure that the
  step cost then spends). The preview engine evaluates the whole bundle atomically
  (see D1), so players see one net before→after, never intermediate states.
- **Loop safety:** `convert` with `times` omitted applies once per spend amount.
  Any "repeat up to N times" behaviour must be an explicit authored cap, never
  "repeat until empty" — conversions must not be able to chain into each other
  (A→B and B→A on the same card is rejected by content validation, §9).
- **Multiply** floors by default and always clamps to the metric range after.
  Multiplying population is allowed by the engine but content guidance: avoid
  ×2 population cards (swingy); ×½ with floor is acceptable for crises.
- **Abstain option:** most cards should include a cheap/zero "Do nothing — move 0"
  (or small backward "wait and see") option so a society is never forced into a
  spiral by its draw. Backward steps also serve as the built-in escape hatch.

#### Worked example — one card: "Build more data centers"

The society **Helios** is on cell 4, mid-game. Only the metrics this card touches
are listed (others: Engineers 7, Governance 4, Innovation 5, Population 12):

| Energy Supply | AI Infrastructure | Public Trust |
|---:|---:|---:|
| 9 | 6 | 5 |

```ts
{
  id: 'build-data-centers',
  title: 'Build more data centers',
  description:
    'Data centres give AI its infrastructure, but every rack drinks electricity. ' +
    'How much of your grid — and your budget of public patience — will you commit?',
  category: 'Industry',
  options: [
    {
      id: 'pilot',
      label: 'Pilot one site',
      detail: 'Convert 3 Energy → 2 Infrastructure, then commit 2 Infrastructure per step.',
      effects: [{ kind: 'convert', from: 'energy', to: 'compute', spend: 3, gain: 2, times: 1 }],
      spend: { compute: 4 },
      steps: 2,
    },
    {
      id: 'hub',
      label: 'Build a regional hub',
      detail: 'Convert 3 Energy → 2 Infrastructure, twice, then commit 2 Infrastructure per step.',
      effects: [{ kind: 'convert', from: 'energy', to: 'compute', spend: 3, gain: 2, times: 2 }],
      spend: { compute: 8 },
      steps: 4,
    },
    {
      id: 'network',
      label: 'National network',
      detail: 'Also convert 2 Public Trust → 2 Infrastructure, twice, to fund the full rollout.',
      effects: [
        { kind: 'convert', from: 'energy', to: 'compute', spend: 3, gain: 2, times: 2 },
        { kind: 'convert', from: 'trust', to: 'compute', spend: 2, gain: 2, times: 2 },
      ],
      spend: { compute: 12 },
      steps: 6,
    },
  ],
}
```

What the player sees (all three options are affordable here, so none is greyed out;
with Energy 5 instead of 9, "hub" and "network" would show *"Needs 1 more Energy
Supply"* and only "pilot" could be chosen):

| Option | Energy | Infrastructure | Public Trust | Move | Lands on |
|---|---:|---:|---:|---:|---|
| Pilot one site | 9 → 6 | 6 → 4 | 5 → 5 | +2 → cell 6 | Data privacy leak *(bad)* |
| **Build a regional hub (chosen)** | **9 → 3** | **6 → 2** | **5 → 5** | **+4 → cell 8** | **Pilot projects (ally cell)** |
| National network | 9 → 3 | 6 → 2 | 5 → 1 | +6 → cell 10 | Public debate |

Play-by-play for the chosen option, following the §4.1 ordering
(requires → effects → spend → steps):

1. **Effects run:** the conversion fires twice — Energy 9 → 3, Infrastructure 6 → 10.
2. **Spend is paid:** 8 Infrastructure is committed as the price of 4 steps
   (2 per step) — Infrastructure 10 → 2.
3. **UI/log show the net bundle**, not the intermediates: "-6 Energy Supply,
   -4 Infrastructure, move 4" (the conversion happens inside the bundle).
4. **MOVE** animates Helios cell-by-cell 4 → 8. Cell 8 is the ally cell worked
   through in §6.1 below.

Why 4 steps and not 6? The player is *aiming*: 6 steps costs 4 Public Trust and
lands on a merely-decent cell, 2 steps lands on a crisis, and 4 steps deliberately
lands on the ally cell. That aim-for-the-cell decision is the core skill the
redesign creates — and it is impossible with dice.

### 4.2 Movement pricing guidance (for content authors)

- Hard cap: **|steps| ≤ 6 per card** (former dice maximum). Cells/items may add
  movement on top, but a target society pushed by a cell never triggers its own
  landing cell (§6.3), so chains can't spiral.
- Suggested pattern per card: 2–3 tiers, e.g. `steps 1 / 3 / 5` with spend scaling
  ~1×/2×/3× of a base cost, plus a `steps −1 or 0` cautious option with a
  compensating stat gain (trust/governance flavour).
- Backward options must never be strictly dominant: they trade position for stats
  or safety (e.g. −2 steps, +2 Trust: "pilot it carefully first").
- Balance target: average forward progress ≈ 3 steps/turn → a society needs ≈8 of
  its own turns to cross 22 cells. Deck of **36 cards** (4 teams × ~8 turns ≈ 32
  draws) so the deck shouldn't exhaust in a normal game; reshuffle-discard becomes
  the safety net instead of game-over (fixing today's dead code path, §4.4).

### 4.3 Content: rewrite the deck as decisions

Current 17 cards are historical events with fixed effects (SPEC §7). Rewrite each
holding as a *decision a society faces*, reusing the educational descriptions.
Add new cards to reach 36. Coverage requirement: every `StatOp` kind appears on at
least 3 cards; every metric is a movement/spend cost on at least 4 cards.

Worked examples (numbers tuned to current 0–20 ranges, start: compute 3, energy 5,
engineers 3, trust 5, governance 3, innovation 3, population 10, then +1/+1/+1 from
the intro card):

| Decision | Options (effects → spend → steps) | Op kinds |
|---|---|---|
| **Build more data centers** (canonical) | "Convert & expand": pay nothing upfront; convert 3 Energy→2 Compute ×2, then spend 2 Compute/step; choose steps 1–6. "Small site": convert 3 Energy→2 Compute ×1, move 2. "Wait": move 0, +1 Trust | convert, spend-for-move |
| **Subsidise chips (GPUs)** | Spend 2 Trust → +3 Compute, move 3 · Spend 4 Trust → +5 Compute, move 5 · "Buy later": move −1, +2 Governance | delta, backward |
| **Open the training data** | +2 Innovation, −2 Governance, move 2 · "Publish with licenses": −1 Compute, +2 Trust, move 4 · Require **Governance ≥6**: +3 Innovation, move 5 | delta, requires |
| **Safety summit** | Spend 2 Innovation → +3 Governance, +2 Trust, move 1 · "Move fast instead": +2 Innovation, −2 Trust, move 4 | convert-flavoured delta |
| **Train engineers** | Convert 2 Trust→2 Engineers, move 2 · Convert 4 Trust→5 Engineers, move 4 · "Hire abroad": −2 Population, +3 Engineers, move 3 | convert, population cost |
| **Roll out AI assistants** | +2 Innovation per 3 Engineers (cap 6), move 3 · "Pilot first": move −2, +3 Trust, +1 Governance | scaleBy, backward |
| **The model hallucinates** (crisis) | "Admit & fix": −2 Trust, +2 Governance, move 0 · "Cover up": +2 Compute, move 4, −3 Trust (risky now, rich later) | conditional flavour via options |
| **Energy crunch** | Convert 2 Compute→3 Energy, move 2 · Spend 3 Energy→+2 Innovation (efficient cooling), move 4 · "Ration": −2 steps, +2 Trust | convert both ways |
| **Acquire a star lab** | Swap Innovation↔Compute, move 4 · Pay 5 Trust → ×2 Innovation (floor, cap by range), move 5 | swap, multiply |
| **Demographic dividend** | **If Population ≥ 12**: +3 Engineers, move 4 · else: +2 Trust, move 2 | conditional |

The intro `START_CARD` stays a plain delta applied to all (§SPEC 4.5) but should be
re-expressed as `effects: StatOp[]` so preview/logging unify; its "card" shape can
become a one-option card with `steps: 0` that is never drawn.

### 4.4 Engine work for cards

- [ ] `src/logic/effects.ts`: replace/augment `applyEffect` with a **stat-ops engine**:
  `evaluateOps(metrics, ops, registry = STAT_OP_HANDLERS) → { metrics, appliedDelta, notes }`
  (pure, immutable, clamp after each op, returns per-op narration for the log/tooltips) and
  `applyOption(metrics, option) → { valid, reasons[], after, appliedDelta, steps }`
  handling requires → ops → spend → affordability reasons ("Needs 3 more Energy").
- [ ] `src/logic/handlers/statOps.ts`: one handler function per `StatOp` kind
  (`delta`, `convert`, `multiply`, `scaleBy`, `swap`, `setAtLeast`, `conditional`)
  registered in `STAT_OP_HANDLERS: Record<StatOp['kind'], StatOpHandler>` per the
  extensibility contract (§2) — `evaluateOps` contains no per-kind branching, so a
  future op kind is one new function + one registry line.
- [ ] `src/logic/deck.ts`: fix `newDeck()` to actually shuffle with the action seed;
  `DRAW_CARD` reshuffles discard into deck when empty instead of ending the game
  (keep `deck_exhausted` only if deck+discard are both empty — impossible with
  recycle; remove the win reason or keep as unreachable guard, D9).
- [ ] Delete `src/logic/dice.ts`, `src/components/Die.tsx`, `DiceStage`; remove
  `DICE_COUNT`/`MAX_REROLLS`/`COMBO_LABELS` from config/strings; add
  `MAX_CARD_STEPS = 6` to `initialState.ts`.
- [ ] Content validation (dev + tests): unique ids; 1–3 options/card; `|steps| ≤ 6`;
  spends ≥ 0; no convert cycles within one option; all metrics valid; at least one
  option always affordable from the *starting* metrics (the abstain).

## 5. Turn engine changes

- [ ] `src/types.ts`: new `TurnStep`s (`SHOW_CARD` merges choose+preview;
  `APPLY_OPTION`, `MOVE`, `CELL_EVENT`, `SELECT_TARGET`/`SELECT_CELL_OPTION`,
  `END_TURN`), `Team` gains `items: ItemInstance[]`, `blockedTurns: number`,
  `extraTurns: number` (see §7 for why counters, not a status list, for v1).
- [ ] `src/logic/reducer.ts`: rewrite turn actions —
  `DRAW_CARD` → `CHOOSE_OPTION(optionId)` (validates affordability via engine) →
  `APPLY_OPTION` (pay + ops, elimination check, log deltas) → `CONFIRM_MOVE` →
  `MOVE_STEP` (signed: step toward target, works backwards; stops at 0 / Utopia) →
  cell resolution actions (§6) → `END_TURN` → `NEXT_TEAM` (skip eliminated **and
  blocked**; consume `extraTurns` by keeping the same active team; blocked teams
  log their skip and decrement).
- [ ] Elimination checks run after **every** stat-changing bundle (option, cell,
  item, hostile push effects), not only the active team's own effects — a society
  hurt by a cell/item can be eliminated by it (§6.4).
- [ ] Fix while there (SPEC §14): the `APPLY_BONUS` elimination-overwrite bug
  disappears with the rewrite; ensure `MOVE` handles negative direction and that a
  mid-`MOVE` refresh resumes correctly (target stored in turn state, as today).

## 6. Cells redesign

### 6.1 New cell model

Replace `cell.effect: Effect` with an interactive action. Keep `type/title/
description` for presentation; `policy`/`milestone` types finally get used.

```ts
type CellAction =
  | { kind: 'none' }
  | { kind: 'stats'; ops: StatOp[] }                                  // self only
  | { kind: 'choice'; options: { label: string; ops?: StatOp[]; steps?: number;
                                  grantItem?: ItemId; decline?: string }[] }
  | { kind: 'moveSelf'; steps: number; ops?: StatOp[] }               // signed
  | { kind: 'helpOther'; steps: number; reward?: StatOp[];           // canonical ally cell
       rewardRequiresHelp?: boolean }
  | { kind: 'blockOther'; charges?: number }                          // target skips N turns
  | { kind: 'grantItem'; item: ItemId }
  | { kind: 'extraTurn'; if?: Condition }                             // conditional bonus turn
  | { kind: 'drainOther'; ops: StatOp[]; gain?: StatOp[] }            // hostile: target loses, you may gain
  | { kind: 'conditional'; if: Condition; then: CellAction; else?: CellAction };
```

Targeting (`helpOther`, `blockOther`, `drainOther`) always goes through
`SELECT_TARGET`: any **other, alive** society (D4). Targets are chosen by clicking a
pawn/sidebar bar — eliminated societies and self are not selectable, and the UI must
say so.

#### Worked example — one cell: "Pilot projects" (cell 8, the ally cell)

This cell continues the data-center turn from §4.1: Helios has just moved 4 and
landed here. Helios now stands at cell 8 with Energy 3, Infrastructure 2,
Public Trust 5 (Engineers 7, Governance 4, Innovation 5, Population 12).
The other living societies are Kestrel (cell 3, Trust 4), Maris (cell 15, Trust 8)
and Orbital (cell 18, Trust 2).

```ts
// src/config/cells.ts — cell 8
{
  index: 8,
  type: 'neutral',
  title: 'Pilot projects',
  description:
    'Cities test AI in public services. A neighbouring society is piloting too — ' +
    'lend it your experience and your citizens will hear about it.',
  action: {
    kind: 'helpOther',
    steps: 2,
    rewardRequiresHelp: true,
    reward: [{ kind: 'delta', metric: 'trust', amount: 1 }],
  },
}
```

Play-by-play:

1. **CELL_EVENT:** the landing slip shows the cell text plus the choice:
   *"Select one society to help: it moves forward 2. If you help, gain +1 Public Trust."*
   Helping is optional — **Decline** is offered (Helios keeps Trust 5, nobody moves,
   turn ends).
2. **SELECT_TARGET:** the three other societies are listed (or clickable on the
   board / sidebar bars), each with a live preview. Self and any eliminated society
   are never listed:

   | Candidate | If chosen | Helios gains |
   |---|---|---|
   | **Kestrel (cell 3) — chosen** | Kestrel 3 → 5 | +1 Public Trust |
   | Maris (cell 15) | Maris 15 → 17 | +1 Public Trust |
   | Orbital (cell 18) | Orbital 18 → 20 | +1 Public Trust |

3. **RESOLVE_CELL applies both halves atomically**, using one shared evaluator
   (`evaluateCell`, §6.4) so the preview above is exactly what happens:
   Kestrel's pawn hops 3 → 5 (no stat change for Kestrel), Helios's Trust goes
   5 → 6, and both changes float above their pawns and enter the log
   ("Helios helped Kestrel (+2 cells)" / "Helios earns +1 Public Trust").
4. **No chain reaction:** Kestrel lands on cell 5 ("GPU shipment arrives") but does
   **not** trigger it — pushed societies never trigger landing cells (§6.3/D4),
   and Kestrel draws no card. Its next turn proceeds normally, just from cell 5.
5. **END_TURN** passes play to the next society.

Two edge cases the evaluator must already handle here: helping is never hostile, so
a target's Buffer Reservoir is *not* consumed (§7); and if the chosen society were
on cell 21, the +2 would cap at Utopia — which wins the game for that society under
recommendation D3, making "help the leader" a genuinely risky gift.

### 6.2 Proposed 23-cell map (creative pass — to balance in playtesting)

| # | Cell (keep name/theme) | Action | Item / notes |
|---|---|---|---|
| 0 | Start (2017) | `none` | Landing here by moving backwards: nothing |
| 1 | Research labs open | `choice`: +2 Engineers **or** +1 Innovation | teaches cell choices |
| 2 | Venture capital wave | `stats`: convert 2 Trust→2 Innovation | |
| 3 | First winter | `conditional` Innovation ≥5 → −1 Innovation; else −2 Innovation, move back 1 | crisis that bites the weak |
| 4 | Standards meeting | `grantItem` **Clearance Key** | diploma-adjacent neutral |
| 5 | GPU shipment arrives | `stats`: convert 3 Energy→3 Compute | thematic conversion |
| 6 | Data privacy leak | `conditional` Governance ≥6 → −1 Trust; else −3 Trust | governance shields |
| 7 | AI health screening | `stats`: +1 Population, +1 Trust | rare population source |
| 8 | Pilot projects | `helpOther` +2 steps; reward +1 Trust if you help (declinable) | **the canonical ally cell** |
| 9 | Layoffs in call centers | `choice`: accept (−1 Pop, +2 Compute) or severance fund (−2 Trust, +1 Pop) | tradeoff choice |
| 10 | Public debate | `stats`: +1 Trust per 3 Engineers (cap 3) | scaleBy on a cell |
| 11 | University AI programs | `grantItem` **Exchange Scholar** + `stats` +1 Engineers | |
| 12 | Model hallucination | `drainOther`: target −2 Trust (shieldable); you +1 Governance | first hostile cell |
| 13 | Safety review | `choice`: remove your block **or** +2 Governance | cleanse cell |
| 14 | Power shortage | `conditional` Compute ≥8 → −1 Energy; else −3 Energy | infrastructure resilience |
| 15 | Mass surveillance revealed | `blockOther` (1 charge); you −1 Trust backlash | the block cell; Key/Shieldable |
| 16 | Critical system failure | `stats`: −1 Compute, −1 Trust; **leader** (furthest other) also −1 Compute | area pressure |
| 17 | Red-team exercise | `conditional` Governance ≥5 → `grantItem` **Buffer Reservoir**; else −1 Trust | reward competence |
| 18 | Alignment incident | `stats`: Trust ×½ (floor) unless Governance ≥8 → −1 Trust | multiply on a cell |
| 19 | Long-term planning | `conditional` Governance ≥7 → `extraTurn`; else +2 Governance | the extra-turn cell |
| 20 | Fusion breakthrough | `stats` +3 Energy **and** `grantItem` **Battery Pack** (choice of one if both too strong, D8) | jackpot cell |
| 21 | The last mile | `choice`: move self +1 **or** `helpOther` +2 & +1 Trust | endgame ally finale |
| 22 | Utopia | win (existing) | |

Distribution sanity: items at 4/11/17/20 (+conditional), help at 8/21, block at 15,
hostile at 12/16, extra turn at 19, choice cells at 1/9/13/21 — most turns land on
something interactive, early cells stay gentle.

### 6.3 Resolution rules (decide once, encode in engine)

- **Only the moving society triggers the landing cell.** A society pushed by
  `helpOther`/`drainOther` movement, or moved by an item, does **not** trigger the
  cell it lands on (prevents chain explosions). Its position changes, camera/log
  acknowledge it, done. (D4 — recommended.)
- **Pushing into Utopia wins** for the pushed society (checked whenever any team's
  position reaches the last cell) — or not (D3). Recommended: yes, it's a gift that
  ends the game; `helpOther` near the finish is a real strategic weapon/decision.
- **Backward clamp:** no position below 0; steps beyond clamp are lost (log "already at the start").
- **Decline paths:** `helpOther` and `choice` cells always offer "Decline" (forfeit
  reward, keep moving on) so nobody is forced to help a rival or take a bad item —
  unless the cell is a pure crisis (`stats`/`conditional` may be mandatory).
- **Hostile defaults respect shields** (§7): a `Buffer Reservoir` negates the stat
  part of `drainOther`/`blockOther` exactly once. A `Clearance Key` cancels a block
  instead of a skipped turn. Consume-and-log, never silent.

### 6.4 Engine/UI work for cells

- [ ] `src/logic/cells.ts` (new or extended): pure evaluators —
  `evaluateCell(cell, actor, teams, registry = CELL_ACTION_HANDLERS) → preview/resolution plan`
  (who can be targeted, what changes for actor/target, shield/key interactions
  precomputed for the UI), shared by reducer and tooltips so previews can never
  drift from outcomes.
- [ ] `src/logic/handlers/cellActions.ts`: one handler function per `CellAction` kind
  registered in `CELL_ACTION_HANDLERS: Record<CellAction['kind'], CellActionHandler>`
  per the extensibility contract (§2). The reducer and cell UI learn a new cell
  category solely from its handler's plan + `describe` text — no new steps, no
  per-kind components, no reducer edits.
- [ ] Reducer cell sub-flow (§3): `CELL_EVENT` → optional `SELECT_TARGET(teamId)` /
  `SELECT_CELL_OPTION(optionId)` / `DECLINE_CELL` → `RESOLVE_CELL` applies actor +
  target changes atomically, elimination checks for **both**, logs with both colours,
  then `END_TURN`. Reuse floaters for the *target's* pawn as well as the actor's.
- [ ] `src/config/cells.ts`: rewrite `DEFS` to the §6.2 map (all 23 cells), keep
  `validateCells()` and extend it: action kinds valid, item ids exist, target cells
  can't target self-only kinds, exactly one utopia & start.
- [ ] Tooltip (`CellTooltip`): preview the *action* for the hovering team —
  conditional outcomes, "you may select a society", item granted — not just deltas.

## 7. Items & status

### 7.1 Catalogue (6 items — small, legible, all generic-engine friendly)

| Item | Timing | Effect | Flavour source |
|---|---|---|---|
| `clearance-key` | passive | Cancels a block instead of skipping your turn (consumed) | cell 4 |
| `buffer-reservoir` | reactive | Negates the next hostile stat/move effect imposed by another society (consumed) | cell 17 |
| `summit-pass` | on use (turn start) | Take an extra turn after this one | cell 19 alt. / content TBD |
| `battery-pack` | on use | +3 Energy (clamped) | cell 20 |
| `exchange-scholar` | on use | Convert 2 Trust → 2 Engineers | cell 11 |
| `diplomatic-letter` | on use | Choose another society: it moves +2 (no cell trigger) | cell 8 alt. |

Proposed constraints (D6/D7): max **2 items** held (pick/decline at grant when full),
no expiry in v1 (items-kept-forever is simpler to explain; blocks/shields are the
timed things), on-use items limited to **1 per turn**, items are never stealable in
v1. Inventory instance: `{ itemId, fromCell, round }` so the log can narrate origin.

### 7.2 Status counters on `Team`

```ts
items: ItemInstance[];      // §7.1
blockedTurns: number;       // skip next N turns; decremented when a skip happens
extraTurns: number;         // consumed by NEXT_TEAM to replay the same society
```

Blocks stack by **adding charges, capped at 2** (D6). An extra turn does not
increment `round` and does not re-trigger turn-start effects beyond a normal draw.
If a society gains a block while holding a Key, the Key is **not** auto-consumed
until the skip would happen (player may prefer… actually the Key only ever saves a
turn, so auto-consume at skip time is strictly good — log it).

### 7.3 Engine/UI work

- [ ] `src/config/items.ts`: catalogue with `id, name, description, timing, icon,
  ops/action payload` — the engine interprets payloads, components only render them.
  Timing/effects that don't fit an existing payload shape get one handler in
  `ITEM_HANDLERS` (`src/logic/handlers/items.ts`), per the extensibility contract (§2).
- [ ] Reducer: `USE_ITEM(itemIndex, targetId?)` at turn start (before `DRAW_CARD`
  only, or any time before `END_TURN`? recommend turn-start window, D6), reactive
  interception helper `applyHostile(state, targetId, effect)` used by cells/items so
  shield/key logic lives in exactly one place.
- [ ] UI: inventory chips in `Sidebar` (icon + name + "usable now" state), item-use
  prompt stage + target picker (reuse cell target UI), pawn badges on `BoardWorld`
  (🔒-style SVG badge for blocked — via `Icon`, not emoji; shield ring for reservoir),
  sidebar bars show blocked/extra-turn state at a glance. New icons in `Icon.tsx`:
  `key, shield, ticket, battery, letter, scale…` (extend the path dictionary).

## 8. UI / presentation changes

- [ ] `CardView` → decision card: title, stakes text, then **option rows** rendered
  from `CardOption[]` (label, spend chips, resulting steps arrow, per-option
  preview stats). Hero card during `SHOW_CARD` *is* the option picker; after choosing,
  it docks and can be re-opened read-only (as today) showing the chosen option.
- [ ] New `OptionPicker`/`TargetPicker` components (in `Stages.tsx` or sibling file):
  option cards with before→after metric deltas, disabled reasons, landing-cell name;
  target picker reuses sidebar bars + clickable pawns with a highlight ring.
- [ ] `GameScreen`: primary-action mapping for new steps (Draw → Choose… happens on
  the card; Move button confirms the previewed option; Cell stage buttons become
  context actions: "Help Solar…" / "Decline" / "Apply"). Space/Enter must never
  confirm an irreversible hostile action without the preview being on screen.
- [ ] Reachable-cell highlighting: instead of per-die cells, highlight the landing
  cell of the **hovered/selected option** (and briefly show all option landings as
  ghost markers). Camera framing already fits a rect — feed it option landings.
- [ ] `CellSlip` → interactive resolution panel per §6 (target selection list with
  each target's resulting position/stats, decline button, item-grant visual).
- [ ] `Sidebar` metrics: mark metrics that are *spendable this turn* subtly (e.g.
  cost-coloured pips) once an option is hovered; show items/blocked/extra-turn chips.
- [ ] `EventLog`/`addLog`: entries already carry colour; extend log text formats for
  conversions ("spent 3 Energy → +2 Infrastructure"), blocks/skips, item use/consume,
  pushes. Consider a `kind` field on `LogEntry` later — not required for v1.
- [ ] `strings.ts`: full rewrite of turn-action strings/hints; remove dice/combo
  strings; add option/target/item/blocked vocabulary. Keep the "all strings in one
  file" rule.
- [ ] `styles.css`: option-card, target-picker, item-chip, badge, cell-choice styles
  in the existing printed style (no new visual language); keep reduced-motion rules.
- [ ] `EndScreen`: add final items held + turns blocked stats? Optional; at minimum
  ensure eliminations by cells/items read correctly in the final table/log.

## 9. Tests & validation plan

Rewrite `src/logic/logic.test.ts` around the new engine (delete dice tests):

- [ ] Stat ops: delta clamping (to current 0–20/0–60 ranges), convert spends exactly
  and caps at `times`, multiply floors + clamps, scaleBy respects cap, swap exchanges,
  setAtLeast, conditional branches, ops never mutate input, applied-delta reporting.
- [ ] Options: affordability reasons, ops-before-spend ordering (canonical data-center
  turn end-to-end), `|steps| ≤ 6` invariant, abstain always affordable from start.
- [ ] Movement: signed `MOVE_STEP`, clamp at 0, overshoot→Utopia cap, mid-move state.
- [ ] Cells: helpOther declinable + reward only on help, target validation (no self,
  no eliminated), pushed society does **not** trigger its landing cell (D4),
  drain respects reservoir, block respects key, extra turn does not bump round,
  cell elimination of actor **and** target both handled.
- [ ] Items/status: grant cap (2) & decline-at-cap, on-use once per turn, reactive
  consumption logged once, blocked skip decrements and logs, extra turn replays same
  team then passes, survival still triggers correctly after indirect eliminations.
- [ ] Full-turn reducer journeys (draw→choose→move→cell target→next, blocked turn
  skipped in rotation, extra-turn loop terminates).
- [ ] Content validation tests: every card/cell/item id referenced exists; no convert
  cycles in an option; every metric used as spend somewhere; cell map covers 0–22 with
  exactly one start/utopia; eras/geometry consistent (fix SPEC §14 drift as part of
  Phase 0 below, or fold its fixes into the relevant phases).
- [ ] Persistence: old `v1` key ignored after bump to `v2` (fresh start, no crash);
  corrupt v2 save falls back cleanly (existing behaviour).
- [ ] Extensibility proof: register a throwaway test-only `StatOp` kind and a
  throwaway test-only `CellAction` kind through the injectable registries and run
  them end-to-end (preview + resolve + log) with **zero** changes to the reducer,
  turn flow or components; plus a grep-level check that no per-kind branching on
  op/action kinds exists outside `src/logic/handlers/`.

## 10. Open decisions (confirm before building the marked phase)

| # | Decision | Recommendation | Blocks |
|---|---|---|---|
| D1 | Conversion/immediacy model: single bundle (spend+ops+steps, evaluated atomically with preview) vs. separate convert phase before choosing movement | **Single bundle** — one click, preview shows net result; matches "choose 4 steps" example | §4 engine, card authoring |
| D2 | Movement cost semantics: spend metric vs. minimum-holding gate vs. per-card mix | **Spend by default**, `requires` available per option | §4 content |
| D3 | Does being pushed onto Utopia win? | **Yes** | §6 engine/tests |
| D4 | Does a pushed/moved-by-item society trigger its landing cell? | **No** (no chains) | §6 engine/tests |
| D5 | Targets: any other alive society, or only neighbours/ahead/behind? | **Any other alive** for v1 (simpler; revisit if griefing dominates playtests) | §6 UI |
| D6 | Item timing windows: on-use only at turn start? one per turn? "extra turn" immediate vs banked? | Turn-start window, 1/turn, `extraTurns` counter consumed at `NEXT_TEAM` | §5/§7 |
| D7 | Item limits/expiry | Max 2 held, no expiry, not stealable (v1) | §7 |
| D8 | Cell 20 (Fusion) grants both stats and item — too strong? | Keep, tune after playtest; it's *the* jackpot cell | §6.2 content |
| D9 | Deck exhaustion & `winReason` | Recycle discard (no exhaustion ending); keep code path as guard only | §4.4 |
| D10 | Save migration | Bump key to `v2`, discard v1 saves (presentation sessions are disposable) | §9 persistence |

## 11. Implementation phases (order of work)

- [x] **Phase 0 — Repair current drift** (optional but recommended first, small):
  fix `Die.tsx` unused `PIPS` (build), reconcile `PATH_MOVES` vs `BOARD_SIZE`
  (25 vs 23), era start-cell coverage, metric-range test expectations, the
  sum-based dice power + `console.log`, and `newDeck()` shuffling — *or* explicitly
  defer each item into the phase that replaces it. Don't build the redesign on a
  geometry that disagrees with the cells.
- [x] **Phase 1 — Types + stat-ops engine** (§4.1, §4.4): `StatOp`, `evaluateOps`,
  `applyOption`, `STAT_OP_HANDLERS` registry (§2 contract), unit tests. No UI change yet.
- [x] **Phase 2 — Cards as decisions**: new `Card`/`CardOption` types, deck rewrite
  (§4.3, 36 cards), deck-shuffle fix, content validation tests.
- [x] **Phase 3 — Turn flow without dice**: reducer rewrite (§5), `MOVE` signed,
  `NEXT_TEAM` with block/extra-turn counters (stubs for cells/items as `stats` only).
- [x] **Phase 4 — Interactive cells**: cell actions via `CELL_ACTION_HANDLERS`
  registry (§2 contract), target/choice sub-flow, shield/key interception point,
  §6.2 map, tooltip previews.
- [x] **Phase 5 — Items**: catalogue, inventory, turn-start use window, pawn/sidebar
  badges, icons.
- [x] **Phase 6 — UI/UX pass**: option picker, target picker, cell resolution panel,
  spend highlighting, strings rewrite, styles.
- [x] **Phase 7 — Balance playtest checklist**: solo-simulate or hot-seat several
  games; check avg. steps/turn ≈3, no dominant abstain/backward strategy, block/hostile
  frequency tolerable, deck lasts a full game, a team with 0 in a spend-metric still
  has options. Tune numbers in config only.
- [x] **Phase 8 — Docs**: rewrite `SPEC.md` to the new rules (move this todo's design
  into the spec), update `README.md` rules/editing tables, bump storage key to v2.

## 12. Acceptance criteria for the redesign

- A full game can be played with **no dice anywhere** (code, UI, strings, tests).
- The canonical turn (§1) works exactly as narrated, including spending converted
  infrastructure to move 4 and helping a rival for trust.
- Every card offers a genuine choice (≥2 meaningfully different options or an
  abstain), every cell on the §6.2 map behaves as tabled, and previews always match
  outcomes (single evaluation engine shared by UI and reducer).
- Interaction is bounded: no chain-triggered cells, movement from one card ≤6,
  eliminations can't be missed regardless of source.
- Extensible without friction (§2 contract): a new stat-op / cell-action / item
  category is one handler function + one registry entry (+ union member, strings,
  icon, tests) — proven by the test-only-handler end-to-end test, with no edits to
  the turn flow, reducer dispatch, or components.
- `npm test` green (including content validation), `npm run build` green, and a
  mid-game refresh at any new step resumes cleanly.
- `SPEC.md` rewritten to describe the shipped rules; this file checked off phase by phase.
