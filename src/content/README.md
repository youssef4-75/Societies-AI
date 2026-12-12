# Game content / context

This folder contains everything that defines the game's **theme and content**.

To switch the game to a different context (for example from "AI & society" to
"aliens & invasion"), edit the files here. The game engine (`src/logic/`) and
UI (`src/components/`) read from these files and should not need to change for a
content reskin.

## What to edit

- `cards.ts` — the start card and the full deck (decision/global-event cards, options, effects).
- `cells.ts` — the board map: cells, routes, branches/tolls, and per-cell actions.
- `eras.ts` — era names, year ranges, mottos, colors, and cell ranges.
- `strings.ts` — all player-facing UI text and metric labels.
- `brand.ts` — home screen title/timeline and board/deck branding.
- `initialState.ts` — starting metric values, metric min/max ranges, stone/reroll settings.
- `teams.ts` — team slots/colors and minimum player count.
- `cellTypes.ts` — cell type names/icons/colors.
- `boardLayout.ts` — board grid/spacing metrics.

## Notes

- Metric **keys** (`compute`, `engineers`, `governance`, `innovation`, `population`) are
  defined as the `MetricKey` type in `src/types.ts`. If you keep the same five metrics you
  only need to change labels/values here; if you rename or change the metric set, update
  `src/types.ts` and the logic/components that reference those keys.
- `cells.ts` is validated at dev startup (`validateCells`) so broken maps fail fast.
- Keep card/cell text short so it fits the UI.
