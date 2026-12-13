# The app as built (2026-12-11)

A description of what the app shows now, screen by screen. Mark each line **keep**, **change** (with how) or **remove**, and add anything missing. The marked-up version becomes the next handover.

The same content is in [app-as-built.json](app-as-built.json).

## Everywhere

### Top bar
- Title: "Palme: bayesiansk modell över misstänkta" / "Palme: Bayesian suspect model".
- Preset selector: Realistic, Pessimistic, plus presets you saved. Shows "Custom" when the inputs match no preset. Hover a preset to see its note.
- "Save as…": saves the current inputs under a name, in this browser only.
- "Delete": shown only when one of your own presets is selected.
- Language switch: SV / EN. Swedish by default; the choice is remembered.

### Tabs (sticky)
- Overview, then one tab per hypothesis: Andersson, Engström, Pettersson, Someone else.
- Each suspect tab shows the posterior next to the name, e.g. "Andersson · 96.18%".
- The open tab is in the URL (`#andersson`).

### Numbers
- Small probabilities as fractions ("1/3,600"), larger ones as decimals ("0.25").
- Likelihood ratios as factors ("×65,000", "÷19").
- Posteriors as percentages ("96.18%", "<0.01%").
- Swedish: decimal comma, space-grouped thousands, "96,18 %".

### Labels on numbers
- Every input carries one label: sourced, rough estimate, guess or check.

## Overview tab

### Heading
- Model title: "Worked example: 4 hypotheses, 2 evidence items".
- One line: "Lone-gunman branch only. Every result is conditional on the inputs below."

### Tree (top to bottom)
- Root box: "Who shot Olof Palme?"
- Branch box: "Lone gunman", with its share before → after.
- One column per hypothesis:
  - Branch label: P(H) as a fraction.
  - Box: the name and its prior in %. Clicking it opens that person's tab.
  - Per evidence item: branch label "<item> <P(E|H)>", then a box with P(H) after that step and a thin bar.

### Evidence and inputs
- One box for the prior, then one box per evidence item, sorted by strength.
- Each evidence box:
  - On/off switch.
  - Title: "<short>: <full sentence>". Hovering shows the overlap note.
  - Chip: "set A".
  - LR for every hypothesis on one line: "Andersson ×65,000 · Engström ÷19 · …".
  - Every input the item uses, each with: label, number field, label chip. Hovering the name shows source and comment.
  - An input used by several items appears in each box with the same value, marked "also in …".
- The prior box lists P(H) per hypothesis and the pool inputs.

## Suspect tab (Andersson, Engström, Pettersson, Someone else)

### Profile
- Photo, or initials when there is none. Photos are not downloaded yet.
- Photo credit and licence under the photo.
- Full name.
- Facts table: label, value, label chip where the handover gives one.
  - Andersson: age 1986, build, appearance, home, guns, investigation, died.
  - Engström: age, build, work, at the scene, family, guns, investigation, died.
  - Pettersson: age, height, home, that evening, guns, trial, earlier record, died.
  - Someone else: people within reach, men 30–44, of those with no alibi, licensed .357 owners.

### Tree (top to bottom, one column)
- Prior box: "P(H) 1/3,600 (0.028%)", plus a "Formula" toggle.
- Per evidence item:
  - Branch label: "LR ×65,000".
  - Box: item name, (density) for height, then one line: P(E|H) · P(E|¬H) · LR · P(H) before → after.
  - "Formula" toggle: the breakdown as one formula, e.g. `(1/55,000 + 1/100) × 1/650 = 1/65,000`, then each number with its meaning and label chips.
- Posterior box:
  - Big percentage.
  - "Rests on N guesses and M unverified inputs", then a table of the guesses: name, value, chip.

### Evidence and inputs
- The same boxes as on the Overview, with these differences:
  - Titles come from this person's profile, e.g. "Licensed .357 never test-fired, never recovered".
  - Only this person's LR is shown.
  - Hovering a title shows the profile text.
- Set B box, "Not counted yet (set B, ratio 1)": one chip per piece of evidence not yet in the calculation. Hovering shows the text.
  - Andersson has 12 such items, Engström 7, Pettersson 4, Someone else none.

## The model behind it
- Hypotheses: Andersson, Engström, Pettersson, Someone else. Lone-gunman branch only.
- Priors:
  - Andersson and Pettersson: 1 / pool (3,600).
  - Engström: 1 / street pool (2,000).
  - Someone else: the rest.
- Evidence in the calculation (set A): Gun and Height.
- Results (Realistic): Andersson 96.18%, Someone else 3.81%, Engström <0.01%, Pettersson <0.01%.
- Presets:
  - Realistic: the defaults.
  - Pessimistic: illegal .357s 50 instead of 10.

## Not built
- Plot branch and other branches beyond lone gunman.
- Set B evidence with its own numbers.
- Ranges per input and a sensitivity ranking.
- Photos (waiting for your OK).
- Publishing on GitHub Pages.
