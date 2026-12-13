# Attacks on well-known people: lone actor or plot

`cases.csv` (pipe-separated, 123 rows) is the reference class behind the model's P(plot). The analysis is the write-up `plot-base-rate` (src/library/writeups/plot-base-rate.*.md); the sources are in src/library/sources.ts.

Columns:

- `target`, `year`, `country`, `role`
- `tier`: 1 head of state or government (serving, former, heir, leading candidate); 2 other national figure; 3 celebrity (left out of the political counts)
- `region`: W Western democracy (Europe, North America, Australia, democratic at the time); D other rich democracy (post-war Japan, Israel, South Korea); X other
- `setting`: street (on foot in a street, shop, station, café), event (rally, reception, speech, parade), vehicle, private (office, residence, restricted building), other
- `guard`: none, light (a handful of guards at most), heavy
- `weapon`: gun, knife, bomb, other
- `outcome`: killed, wounded, survived
- `cls`: L lone actor; S small circle (lone attacker with knowing helpers); O organised (state, group, hired killer)
- `cert`: H courts, inquiries and historians agree; M a serious alternative exists; L genuinely open
- `alt`: the alternative class for M and L cases, used for the ranges
- `note`
- `country_sv`, `role_sv`, `note_sv`: the same in Swedish, shown in the Swedish view

Included: attacks actually carried out (fired, thrown, set off, stabbed, or trigger pulled). Left out: foiled plots, coups, deaths in war or custody, unsettled causes of death, local officials, Palme.
