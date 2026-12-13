# Handover: illegal guns in Sweden and the estimated number of illegal .357 Magnums (Palme model)

Supplement to "Palme handover.md" and evidence.json. Labels on numbers: [sourced], [rough estimate], [guess], [check].

## 1. What this part of the model needs

- How many unlicensed (illegal) .357 Magnum revolvers there were in Stockholm in 1986. Global parameter `illegal_357_stockholm`.
- How much likelier an illegal gun is to be used in a killing than a licensed one. New parameter `illegal_use_multiplier`.

Every hypothesis in which the killer used a gun police could not trace depends on these two numbers: "an illegal .357 holder in the pool", and Engström or Pettersson as the shooter, since neither had a licence. The bigger they are, the weaker Andersson's gun factor becomes.

## 2. Sourced figures

All from SOU 1989:44, *Översyn av vapenlagstiftningen* (Review of the firearms legislation), final report, June 1989. Page numbers are from the lagen.nu text version.

| Figure | Value | Where |
|---|---|---|
| Licensed civilian firearms in Sweden, 1986 | ~2,100,000 (rough estimate in the report); 1976: ~1,700,000, so +24% | p. 315 |
| Licensed firearms, general statement | "ett par miljoner" (a couple of million) | p. 11, p. 72 |
| National count of licensed guns | The report says it is not actually known how many licensed guns there are | p. 220 |
| Illegally held firearms | "några tiotusental" (a few tens of thousands), the inquiry chair's own estimate; the exact number cannot be known | p. 11, p. 72, p. 195 |
| Where illegal guns come from | Some through theft or other crime; others through mundane causes such as guns forgotten after a death or a move | p. 19 |
| Firearm thefts reported | 1985: 1,118; 1986: 947; 1987: 969; 1988: 994 from homes (OCR partly garbled). About 1,000 a year | p. 182, p. 195 |
| Stolen guns recovered | 1988: only 135 of those stolen had been found by year end | p. 182 |
| Which guns are stolen | The common hunting rifles are the ones stolen most. 1988 thefts include 289 shotguns and 186 hunting rifles (OCR garbled) | p. 17–18, p. 182 |
| Reported illegal-possession offences | 1,876 in 1988 | p. 195 |
| Licensed handguns (pistols/revolvers) | No count given. Licences for handguns only "om det föreligger synnerliga skäl" (only for exceptional reasons) | p. 163 |
| **Illegal guns in fatal violence, Stockholm 1970–1987** | **Between 29% and 53% of firearms used were illegal.** The report says illegal guns are probably underestimated | p. 330 |
| Guns used in crime | Usually not licensed to the offender; stolen or otherwise illegally obtained | p. 308 |

Later context, not 1986:
- Leif G W Persson (police professor), 2011: "några tiotusentals" illegal guns in criminal circles, plus about 100,000 guns in old estates (TT/SVT, 27 July 2011).

Not verified:
- "~35,000 guns without a valid licence" (a later police estimate mentioned during the call). No source found. Don't use it until one is.

## 3. Estimating illegal .357s in Stockholm

Method: assume .357s are as likely to be illegal as guns in general, then apply that share to the licensed .357 count.

1. Illegal share of all guns = illegal / licensed.
   - "A few tens of thousands" read as 20,000–40,000 [interpretation, check] ÷ 2,100,000 ≈ **1–2%**.
2. Licensed .357s in Stockholm ≈ 650 [check; enthusiast site, still unverified].
3. Illegal .357s ≈ 650 × 1–2% ≈ **6.5–13, working value 10** [rough estimate].
4. Pessimistic preset: **50** [guess]. Covers a higher illegal share for revolvers, and any untraceable .357s from outside Stockholm.

Weak points:
- **Correction to the earlier note.** We previously said handguns are "probably stolen more often than hunting rifles". The report doesn't support that: it says hunting rifles are stolen most. That is in absolute numbers, and there are far more of them, so the theft rate per gun for revolvers is still unknown [source needed]. The pessimistic 50 should rest on the general uncertainty, not on that claim.
- "A few tens of thousands" is the chair's own estimate, and the report says the true number can't be known.
- The 2,100,000 is itself a rough estimate, and the report also says the national count isn't really known.
- Guns "forgotten" in estates (p. 19; Persson's ~100,000 in 2011) are technically illegal but rarely end up with a killer. Including them inflates the count of usable illegal guns.

## 4. New parameter: how much more often illegal guns are used in killings

- The report: illegal guns are 29–53% of firearms used in fatal violence in Stockholm 1970–1987 (p. 330), but only ~1–2% of all guns.
- Multiplier = [s / (1 − s)] ÷ [f / (1 − f)], where s = illegal share among homicide guns and f = illegal share among all guns.
  - Range: **≈ 20 to ≈ 110**. Low end: s = 0.29, f = 0.02. High end: s = 0.53, f = 0.01.
- Meaning: per gun, an illegal gun was roughly 20–110 times likelier to be used in a fatal shooting in Stockholm than a licensed one. In the model this multiplies every hypothesis that needs an unlicensed .357: the illegal holder, Engström and Pettersson.
- Caveat: most of those killings were probably in criminal or domestic settings, not attacks on politicians, so the multiplier may overstate the effect for this case [check]. Default: show the range and let the user set it.

## 5. Effect on the first-pass result (lone-gunman branch only)

The first-pass script (old 14,000 pool), with the multiplier m added to every unlicensed-gun hypothesis:

| m | Untested guns | Andersson, best | Andersson, pessimistic | Illegal holder, pessimistic | Engström, pessimistic |
|---|---|---|---|---|---|
| 1 (as before) | 1 | 99.99% | 99.95% | 0.03% | 0.01% |
| 1 | 20 | 96.52% | 95.04% | 0.59% | 0.21% |
| 20 | 1 | 99.89% | 99.15% | 0.61% | 0.22% |
| 20 | 5 | 98.76% | 95.11% | 2.94% | 1.03% |
| 20 | 20 | 94.72% | 82.50% | 10.20% | 3.59% |
| 110 | 1 | 99.43% | 95.56% | 3.25% | 1.14% |
| 110 | 5 | 96.54% | 80.59% | 13.70% | 4.82% |
| 110 | 20 | 87.05% | 50.77% | 34.53% | 12.14% |

Pettersson stays below 0.4% in every case.

Conclusion: in the realistic preset, the illegal-gun numbers change little. But a high use multiplier combined with many untested guns and the pessimistic preset pulls Andersson down to about 50%. So `illegal_357_stockholm`, `illegal_use_multiplier` and `untested_licensed_357` together are the parameters the result depends on most. The app should make all three prominent.

## 6. Changes for the app / evidence.json

- `illegal_357_stockholm`: value 10 [rough estimate], pessimistic 50 [guess]. Source: SOU 1989:44 p. 72, 195 (illegal "några tiotusental") and p. 315 (2,100,000 licensed, 1986). Method as in section 3.
- New global parameter `illegal_use_multiplier`: default 20, pessimistic 110, also allow 1 to switch it off. Source: SOU 1989:44 p. 330. Formula in section 4. Apply it to the illegal-holder, Engström and Pettersson hypotheses.
- Fix the source text of `illegal_357_stockholm` in evidence.json: remove "handguns probably stolen more often" and add the correction from section 3.
- Show the theft figures (~1,000 a year, few recovered) in the parameter's info panel as background.
- Mark "35,000 without valid licence" as unverified; don't use it.

## 7. To-do

1. Find the number of licensed handguns or revolvers in Sweden/Stockholm around 1986 (police licence register, SOU 1989:44 chapters not yet read, Rikspolisstyrelsen statistics).
2. Find handgun theft figures per year (to get a revolver-specific illegal share).
3. Read the context of SOU 1989:44 p. 330: how many cases, and what kind of killings.
4. Verify the ~650 licensed .357s in Stockholm.
5. Find the source of "35,000 without valid licence", or drop it.

## 8. Sources

- SOU 1989:44, *Översyn av vapenlagstiftningen: slutbetänkande* (June 1989): https://lagen.nu/sou/1989:44
- SVT/TT, "Illegala vapen i Sverige ökar", 27 July 2011 (Leif G W Persson's estimate): https://www.svt.se/nyheter/utrikes/illegala-vapen-i-sverige-okar
- Proposition 1990/91:130, om ändringar i vapenlagen (follow-up bill; the visible part has no figures): https://www.riksdagen.se/sv/dokument-och-lagar/dokument/proposition/om-ansdringar-i-vapenlagen-19731176-mm_GE03130/html/
