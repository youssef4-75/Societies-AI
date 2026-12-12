# Game content (context) architecture

The game uses a **context manager** contract. The engine/UI never imports files from a
context folder directly — it only uses the active context manager exposed by
`src/content/index.ts`.

## Contract

`src/content/context.types.ts` defines the `ContextManager` interface (the contract a
context must satisfy): `getCards()`, `getCells()`, `getEras()`, `getStrings()`,
`getBrand()`, `getMetrics()`, `getTeams()`, `getCellTypes()`, `getBoardLayout()`.

## Black-box contexts

Each context folder (e.g. `src/content/ai-society/`) is a **black box**. Its internal
structure is private. The only thing it must expose is a `contextManager` that implements
`ContextManager` (see `ai-society/index.ts`).

## Switch / wire the active context

`src/content/index.ts` is the only wiring point:

```ts
import { contextManager as aiSociety } from './ai-society';
// import { contextManager as aliens } from './aliens';

export const content = aiSociety; // <- switch here
```

## Add a new context

1. Create a new context folder (copy `ai-society/` as a starting point, or build your own).
2. Make its `index.ts` export a `contextManager` that satisfies `ContextManager`.
3. Import and select it in `src/content/index.ts`.

No other code changes are needed as long as the context fulfills the contract.

## Notes

- Metric **keys** (`compute`, `engineers`, `governance`, `innovation`, `population`) are
  defined as the `MetricKey` type in `src/types.ts`. If a context keeps the same metric
  structure, only content changes are needed; changing the metric set requires updating the
  shared type/engine.
- `validateCells()` is provided by the context (called at dev startup) so broken maps fail fast.
