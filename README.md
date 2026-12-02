# Societies & AI

A browser-based, turn-based educational board game about how AI develops inside societies.
Frontend only: Vite + React 18 + TypeScript. No backend, no assets.

## Run

```
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest unit tests for the game logic
npm run build    # static site in dist/ (deploy anywhere, works from a sub-folder)
```

The current game is saved in `localStorage`, so refreshing the page keeps the session.
"Quit game" (under the action button) or "New game" clears it.

During play: drag to pan the board, mouse wheel / pinch / `+ −` to zoom, click the minimap to jump,
Space or Enter triggers the main action (works with a presentation clicker). See `SPEC.md` §13 for the full visual spec.

## Editing the content

Everything game-designers need to change lives in `src/config/`:

| File | What it controls |
|---|---|
| `cards.ts` | `START_CARD` (2017 card) and the `DECK` (36 cards) |
| `cells.ts` | The 40 board cells (`BOARD_SIZE`), validated at dev start-up |
| `boardLayout.ts` | Shape of the winding path (`PATH_MOVES`), tile size and spacing |
| `eras.ts` | The historical eras printed on the board (names, years, colours, which cells) |
| `cellTypes.ts` | Colour and icon per cell type |
| `teams.ts` | Team colours, minimum number of players |
| `initialState.ts` | Starting metrics, metric ranges, number of rerolls / dice |
| `strings.ts` | Every UI string (for translation) |

Dice-bonus tuning (`MULTIPLIERS`, `COMBO_POWER`) is in `src/logic/dice.ts`.

## Code layout

- `src/logic/` – pure game logic: `reducer.ts` (state machine), `dice.ts`, `effects.ts`, `deck.ts`, `teams.ts`.
  Randomness is passed in as a seed on each action, so the reducer stays pure and testable.
- `src/components/` – screens and UI pieces (board, hexagon pawns, dice, dashboards, action wizard, log).

## Rules decisions (defaults for the open questions in the spec)

1. The card dice-bonus can target any of the 6 non-population metrics.
2. Every card has an educational `description` shown to the audience.
3. Metrics are 0–10, population 0–20; initial values as in the spec.
4. Dice bonus = card bonus × multiplier from the combination's power level (spec §6).
5. Overshooting Utopia is allowed (no exact roll needed).
6. Board 40 cells, deck 36 cards: placeholder content, meant to be rewritten.
7. If all teams but one are eliminated, the survivor wins.
8. Other metrics at 0 have no automatic penalty (shown in red on the dashboards).
9. TypeScript.
10. English only, all strings in `strings.ts`.

A population hit to 0 eliminates the team immediately, ending its turn.
