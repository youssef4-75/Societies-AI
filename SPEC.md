# SPEC: "Societies & AI" – Educational Board Game (Frontend Only)

## 1. Overview

A browser-based, turn-based board game used to present how AI develops inside societies. Players are split into 4 teams. Each team runs a **society** described by 7 metrics. Teams draw event cards, roll 5 dice, move along a path of squares, and suffer or benefit from events. The first team to reach **Utopia** wins. A team whose **Population** hits 0 is eliminated.

- **Stack:** React only (no backend). Vite + React 18 + TypeScript.
- **State:** a single reducer (`useReducer`). The game is persisted in `localStorage` so a refresh doesn't kill a session.
- **Styling:** plain CSS. Board, hexagonal pawns, dice, cards and icons drawn with CSS/SVG.
- **Language:** UI strings in a single `strings.ts` file to make translation easy.
- **No assets required** beyond SVG/CSS.

## 2. Core Concepts

### 2.1 Society metrics (7)

| Key | Label displayed | Meaning | Range |
|---|---|---|---|
| `compute` | AI Infrastructure | Compute capacity | 0–10 |
| `energy` | Energy Supply | Energy available | 0–10 |
| `engineers` | AI Engineers | AI literacy & education | 0–10 |
| `trust` | Public Trust | Public trust in AI | 0–10 |
| `governance` | Governance on AI | Governance & regulation quality | 0–10 |
| `innovation` | Innovation | Innovation rate | 0–10 |
| `population` | Population | Number of inhabitants (millions, abstract unit) | 0–20 |

Rules:
- All values are clamped to their range after every effect.
- **Population = 0 → team is eliminated.**
- The 6 non-population metrics at 0 do not eliminate a team, but may trigger penalties through cards/cells.

### 2.2 Teams

- Exactly **4 teams**, with fixed colors (configurable in `config/teams.ts`): Red `#E5484D`, Green `#30A46C`, Yellow `#F5C518`, Blue `#3E63DD`.
- Each team has: `id`, `name`, `color`, `players[]`, `metrics`, `position` (cell index), `eliminated`, `hasWon`.
- Pawn = a **hexagon** in the team color placed on the board cell. Several pawns on one cell are displayed side by side.

### 2.3 Initial state (same for all societies)

Configurable in `config/initialState.ts`: compute 3, energy 5, engineers 3, trust 5, governance 3, innovation 3, population 10.

### 2.4 Starting card

At game start, every team automatically receives the **"Attention Is All You Need" (2017)** card: it marks the birth of modern AI in their society. It applies a fixed starting effect, identical for all teams (default: `compute +1, engineers +1, innovation +1`), shown once on a dedicated screen.

## 3. User Journey / Screens

1. **Home screen** – title, "Start a game" button.
2. **Players screen** – add player names (unbounded list; add via input + Enter, remove with ✕, minimum 4 players). **Names can also be imported from a text file, one name per line** (file picker or drag & drop). Button "Form teams".
3. **Teams formation screen** – random, as-even-as-possible split into 4 teams (sizes differ by at most 1). Buttons: "Reshuffle" and "Confirm".
4. **Team naming screen** – one input per team, labelled with team color. Names must be non-empty and unique.
5. **Intro cards screen** – the 2017 card is applied to each society; metrics shown before/after.
6. **Board screen** (main game) – see §4 and §13.
7. **End screen** – winner announcement, final metrics of all teams, "Play again" (keeps players) and "New game".

## 4. Board Screen Layout

Superseded by §13 (visual spec). Summary: the board fills the screen; a narrow sidebar shows the teams and the current team's data; one action button drives the turn; the history log is a secondary drawer.

## 5. Turn Flow (state machine)

States: `DRAW_CARD → SHOW_CARD → ROLL → REROLL → APPLY_BONUS → CHOOSE_DIE → MOVE → CELL_EVENT → END_TURN`

1. **Draw a card** from the shared deck (shuffled; when empty, reshuffle the discard pile).
2. **Card is displayed**: category/title, flavor text, a **bonus** on one metric (the dice-bonus target), an **event** with an immediate effect.
3. **Event effect applied.**
4. **Roll 5 dice** (d6).
5. **Reroll phase:** reroll **one die at a time**, up to **3 rerolls total**. Other dice keep their values. "Keep" ends the phase.
6. **Dice bonus:** the final 5 values define a **power level** (§6); the card's bonus is scaled by it.
7. **Choose a die:** its value = number of cells to move forward.
8. **Move** the pawn (animated, cell by cell). Position is capped at the Utopia cell (overshoot allowed).
9. **Cell event:** the landing cell's effect is applied.
10. **End checks:** population 0 → eliminated (skipped afterwards); Utopia → win; one team left → wins by survival.
11. Next team.

Everything is driven by explicit clicks (nothing automatic after the card appears), so a presenter can discuss each event.

## 6. Dice Bonus Rule

| Combination | Power level | Multiplier |
|---|---|---|
| No combination | 0 | ×0 |
| One pair | 1 | ×1 |
| Two pairs, three of a kind, small straight | 2 | ×2 |
| Full house, four of a kind, large straight, five of a kind | 3 | ×3 |

`appliedBonus = card.bonus.amount × MULTIPLIERS[powerLevel]`. The UI shows the combination and multiplier before applying it.

## 7. Cards

```ts
interface Card {
  id: string;
  title: string;
  year?: number;
  description: string;       // educational text shown to the audience
  bonus: { metric: Exclude<MetricKey, 'population'>; amount: number };
  event: { text: string; effect: Effect };
}
```

Cards live in `config/cards.ts` (`START_CARD` + `DECK`, 36 placeholder cards).

## 8. Board Cells

```ts
type CellType = 'start' | 'neutral' | 'boom' | 'crisis' | 'policy' | 'milestone' | 'utopia';
interface Cell { index: number; type: CellType; title: string; description: string; effect: Effect; }
```

Cells live in `config/cells.ts` (40 cells, validated in dev). The path's shape is in `config/boardLayout.ts`, the historical eras in `config/eras.ts`.

## 9–11. Structure, State, Acceptance

See the code (`src/config`, `src/logic`, `src/components`) and the unit tests in `src/logic/logic.test.ts`. Acceptance criteria from the original spec still apply.

## 12. Decisions on the open questions

Bonus may target any of the 6 non-population metrics · cards carry an educational description · ranges 0–10 / 0–20 · combo-based bonus (§6) · overshooting Utopia allowed · last survivor wins · metrics at 0 have no automatic penalty · TypeScript · English only, strings centralised.

---

## 13. Visual & Interaction Spec

### 13.1 Art direction: "the AI era as a historical journey"

- The game is a journey through the **history of modern AI**. The board path is split into **eras**, each with its own name, year span, colour and short motto, printed on the board next to its stretch of road:
  1. *The Attention Era* (2017–2019)
  2. *The Scaling Era* (2020–2022)
  3. *The Generative Era* (2022–2024)
  4. *The Agentic Era* (2025–2027)
  5. *The Alignment Era* (2028–2035)
  6. *Utopia* (the finish).
- The look is that of a **physical, printed board game on a table**: a dark table surface, a paper board with an ink frame, archival typography (serif titles, typewriter-style numbers), cards that look like printed archive cards with a year stamp.
- It must **not** look like a generic AI-generated web app: no purple/indigo gradients, no glassmorphism, no emoji used as icons, no uniform grid of identical rounded cards, no "dashboard" look. Icons are simple line drawings made in SVG. Layouts are deliberately asymmetric.
- The home screen shows a short animated **timeline of AI history** (1950 → 2017) leading into the game.

### 13.2 Main game screen (board first)

```
┌──────────────────────────────────────────────┬────────┐
│ ┌──────┐                                     │ ACTIVE │
│ │ mini │        winding board path           │ TEAM   │
│ │ map  │        (zoom / pan camera)          │ data   │
│ └──────┘                                     ├────────┤
│                                              │ team 2 │
│                                              │ team 3 │
│                                  ┌────────┐  │ team 4 │
│        [ dice tray when rolling ]│ card   │  │        │
│                                  └────────┘  │ [DRAW] │
└──────────────────────────────────────────────┴────────┘
```

- The **board is the main element** and fills the screen. Everything else is secondary (inspired by online board-game platforms: board on a table, player panels at the side).
- **Right sidebar (narrow):** the **current team** in a large block with its colour, name, players and the 7 metrics; the other teams as slim coloured bars (name, position). Clicking a bar peeks that team's data and moves the camera to its pawn.
- **One action button** at the bottom right, whose label follows the turn: *Draw → Roll → Keep dice → Apply bonus → Move → Apply → Next team*. Space/Enter also triggers it.
- **History log** is a small drawer, closed by default.

### 13.3 Camera & minimap

- The board is a large world that can be **zoomed (mouse wheel, pinch, +/− buttons) as much as wanted and panned (drag)**.
- A **minimap** in the top-left corner always shows the whole board, every pawn and the current camera rectangle. It does not zoom. Clicking or dragging on it moves the camera.
- **When the turn passes to a team, the camera automatically flies to that team's pawn** and a banner announces the team. While a pawn moves, the camera follows it.

### 13.4 Turn presentation

1. **Draw:** the card flies out of the deck and flips open **in the centre of the screen as the main element**. Clicking anywhere applies its event; the card then shrinks to the **bottom-right corner** of the board (it can be clicked to re-open it) and the button becomes **Roll**.
2. **Roll:** five dice tumble onto a tray at the bottom of the board. Each die can be clicked to reroll it (max 3). The live combination and **multiplier (×N)** are shown next to the tray.
3. **Bonus:** the board dims, the five dice line up in the centre under a large **×N** with the combination name and the resulting bonus.
4. **Choose & move:** the cells reachable with each die are highlighted on the board with the die value. **Hovering any cell shows its description and what it would do to the team.** Clicking a highlighted cell (or a die) selects it; *Move* makes the pawn hop cell by cell.
5. **Cell event:** a slip shows the landing cell and its effect; clicking applies it. Metric changes float above the pawn and animate in the sidebar.

### 13.5 Animation & interaction

- Every phase has motion: screen transitions, players popping into teams, card fly/flip/dock, dice tumble, pawn hops, camera flights, metric bars sliding with floating +/− values, a turn banner, an elimination overlay and confetti on victory.
- Every visible element reacts to the pointer: cells lift and show a tooltip, pawns focus the camera, dice wobble on hover, the deck can be clicked to draw, the docked card re-opens, team bars expand.
- Motion respects `prefers-reduced-motion`.
