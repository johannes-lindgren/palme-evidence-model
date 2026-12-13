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
Stack: React + TypeScript + Vite, tests with Vitest, to be hosted on GitHub Pages.

```
npm install
npm run dev     # local app at http://localhost:5173
npm test        # calculation tests
npm run build   # type-check and build to dist/
```

## Layout
- `src/model/` – calculation core: types, Bayes update, normal distribution, the worked example
- `src/App.tsx` – page showing inputs, evidence and results
- `docs/handover.md` – current consolidated handover
- `docs/notes.md` – project decisions and workflow
- `docs/archive/` – earlier handover versions
