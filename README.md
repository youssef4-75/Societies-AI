# Societies & AI

A browser-based, turn-based educational board game about how AI develops inside societies.
Frontend only: Vite + React 18 + TypeScript. No backend, no assets, **no dice, no items** —
movement is bought by spending your society's stats, and every cell pays out (or bites) immediately.

## Run

```
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest unit tests for the game logic
npm run build    # static site in dist/ (deploy anywhere, works from a sub-folder)
```

The current game is saved in `localStorage` (key `societies-ai:game:v7`), so refreshing
the page keeps the session — even mid-move at a fork. "Quit game" or "New game" clears it.

During play: drag to pan, mouse wheel / pinch / `+ −` to zoom, minimap to jump,
Space/Enter for the main action. See `SPEC.md` for the full rules.

## How a turn works

1. **Draw a decision card** (or a global-event card that hits every society — epidemics,
   heatwaves, market crashes…). Each option previews its exact stat result and landings.
2. **Dock the card** (click away or *See positions*) after picking a conversion option,
   then **roll the stones**: reroll up to 3, keep a combination (pair, trio, full house…)
   to pick a stat for its bonus, choose one stone — or click a highlighted landing
   cell — to move that many cells. Matching stones glow while you roll.
3. **At a fork**, choose your branch: scenic roads are free but long; tunnels/lifts are
   short but charge a toll (Innovation/Governance). You stick to your branch until the
   branches reconverge. Other societies can force your route or close a branch on you.
4. **Landing cell resolves immediately**: shortcuts and setbacks, duels and trades,
   leader penalties and underdog boosts, stuck-until-released cells, shared pools,
   extra turns — no items are ever held for later.

Societies track just **5 metrics** — Infrastructure, Engineers, Governance, Innovation,
Population. Strong societies get a big gold-glowing pin; a metric running out flashes
red on the pin and in the sidebar, so danger is visible at a glance.
First to reach Utopia wins; Population 0 eliminates.

## Editing the content

All theme/context content lives in **`src/content/`**. To reskin the game (for example
"AI & society" → "aliens & invasion"), edit the files in that folder — the engine,
rules, and UI components stay the same.

| File | What it controls |
|---|---|
| `src/content/cards.ts` | `START_CARD`, decision cards + global-event cards (text, options, effects) |
| `src/content/cells.ts` | The map graph: nodes, branch edges/fork tolls, cell actions (validated at dev startup) |
| `src/content/eras.ts` | Era names, years, mottos, colors, and which cell range each era covers |
| `src/content/strings.ts` | All UI text and metric labels |
| `src/content/brand.ts` | Home screen title/timeline, board stamp, deck mark |
| `src/content/initialState.ts` | Starting metric values, metric ranges/order, stone/reroll counts |
| `src/content/teams.ts` | Team count, colors, minimum players |
| `src/content/cellTypes.ts` | Cell-type labels/icons/colors |
| `src/content/boardLayout.ts` | Tile/grid metrics and board shape constants (`BOARD_COLS`, `ROW_GAP`) |

**Extending:** new cards/cells using existing effect kinds are data-only. A new *kind*
of stat operation or cell effect is one handler registered in
`src/logic/handlers/statOps.ts` / `cellActions.ts` — turn flow and UI pick it up
through the registries (see `SPEC.md` §2).

## Code layout

- `src/logic/` – pure game logic: `reducer.ts` (graph movement, route choices, atomic
  plan application), `options.ts` (card/global evaluation), `handlers/` (stat-op and
  cell-action registries), `effects.ts`, `deck.ts`, `layout.ts` (graph geometry).
- `src/components/` – screens and UI (board with branch roads, step-badge card picker,
  route-choice panel, interactive cell panel, pin badges, dashboards, log).

## Rules decisions

1. Metrics: Infrastructure, Engineers, Governance, Innovation (0–20), Population (0–60).
2. Card bundles evaluate as: requirements → own effects → global effects → spend → move.
3. Forks: scenic free, shortcuts pay a toll; forced/closed branches override choice.
4. Only the moving society triggers its landing cell; pushed societies never chain —
   except the cell's own explicit routing (shortcut/setback/secret passage).
5. Being pushed or jumping onto Utopia wins. Empty deck reshuffles the discard pile.
