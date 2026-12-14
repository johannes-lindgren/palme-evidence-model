# Palme case: a Bayesian estimate of who shot Olof Palme

A Bayesian model comparing suspects in the murder of Olof Palme
(28 February 1986): Christer Andersson, Christer Pettersson, Stig Engström,
"another lone man", and plot explanations. Every number has a source or is
labelled as an estimate or guess.

End product: a public JavaScript app where anyone can see the evidence, the
inputs and their sources, change the numbers, and watch the result update.

The full brief (rules, method, data model, evidence, first-pass results and
to-do list) is in [docs/handover.md](docs/handover.md).

## Running it
Stack: React + TypeScript + Vite, tests with Vitest, hosted on GitHub Pages.
A pnpm workspace; Turbo runs each task per package and caches the results.

```
pnpm install
pnpm dev         # local app at http://localhost:5173
pnpm test        # tests, per package (cached)
pnpm typecheck   # type check, per package (cached)
pnpm lint        # oxlint
pnpm build       # build the app to apps/web/dist/
```

## Layout
- `packages/calc/` – calculation trees: types and evaluation, no React
- `packages/calc-view/` – draws calculation trees as boxes joined by arrows
- `packages/math/` – normal curves, fuzzy estimates, population averages, basic statistics
- `packages/format/` – how numbers are written for readers (%, "1 in 3,600", "33× likelier"), Swedish and English
- `apps/web/` – the app: model, data, library and components
- `docs/handover.md` – current consolidated handover
- `docs/notes.md` – project decisions and workflow
- `docs/archive/` – earlier handover versions
