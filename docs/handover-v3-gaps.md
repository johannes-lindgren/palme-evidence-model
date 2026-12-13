# Handover v3 vs the app (2026-12-11)

Handover: [handover.md](handover.md) + [evidence.json](evidence.json) (33 items, 21 global parameters, 8 hypotheses). Old handover: [archive/handover-v2.md](archive/handover-v2.md).

## What the handover asks for (§0) and where the app stands

| # | Requirement | App now | Gap |
|---|---|---|---|
| 0 | Build from evidence.json | Model hand-written in code | Read titles, descriptions, comments, overlaps, sources, status, parameters, presets and profiles from evidence.json. Formulas are text in the JSON, so each set-A item's formula is coded by item id. |
| 1 | Every item: title, description, formula, LR(s), comment, overlaps, sources, status | Title and LR; description only on hover | Show all fields on every item. |
| 2 | "Shared evidence" section (7 items) | None; height and gun are ordinary items | New section: pool, no alibi, age, height, clothing, motive, weapon type. |
| 3 | One section per suspect: profile + own items | Tabs with profile; only gun and height | Andersson 13, Engström 7, Pettersson 6 items. Profiles from `suspects` in the JSON. |
| 4 | Set A / set B split | Set A boxes; set B as chips | Set B shown in full (description, comment), locked at LR 1. |
| 5 | Layout: P(E\|guilty), P(E\|not guilty), LR, overlaps, source per number, status | Tree shows P(E\|H), P(E\|¬H), LR | Add overlaps, source per number, status to each item. |
| 6 | Global parameters in one place: value, unit, label, source | Spread over the evidence boxes | One parameter table. The boxes can keep showing the parameters they use, bound to the same values. |
| 7 | Realistic, pessimistic, user presets | Built, but the values are wrong | Realistic: clearance error 0.01, borrowed gun 0, coat odds 5.7. Pessimistic: 50 illegal, 0.05, 0.01, coat odds 5, Andersson owns no jacket. |
| 8 | Sort by strength, toggle on/off | Fixed sort, toggles | Add a sort control. |
| 9 | Tree normalised to 100%, branch totals lone vs plot | Lone branch only, 4 leaves | 8 leaves: Andersson, Pettersson, Engström alone; other licensed owner; illegal .357 holder; someone else; Andersson hired; other plot. |
| 10 | Result conditional, key assumptions next to it | Lists the guesses | Use the handover's list (§11): weapon type, number of untested guns, no hidden pool of .357s, lone branch only, pool definition. |
| 11 | Worked example: 3 hypotheses, 2 items | 4 hypotheses, 2 items | Cut to 3. |

## Numbers in the handover that need a decision

1. **P(plot):** no value anywhere (to-do 4). The tree must show lone vs plot.
2. **Witness height error σ_w:** `null`, "source needed". The planned height formula needs it. The app uses 5 [guess].
3. **Age penalty for Engström (52):** "graded", no numbers given.
4. **Stopped going to the range:** set A, LR ≈ 20 pessimistic (2–3% realistic, 5% pessimistic), but it overlaps the untested gun. Not a global parameter yet.
5. **Engström's clothing:** `owns_coat: "check"`; the JSON gives "1.7 if coat (check)".
6. **Worked example:** which 3 hypotheses and which 2 items.
7. **Pool items:** pool, no alibi, age, lived nearby, Engström's presence and Pettersson's presence are set A but folded into the prior, so their own LR is 1. They'd show as "computed, in the prior", not as a separate factor.
