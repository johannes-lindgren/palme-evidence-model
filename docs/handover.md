# Handover: Bayesian estimate of who shot Olof Palme (Christer Andersson vs Pettersson vs Engström)

Consolidated version of a long brainstorm (10 Dec 2026). Supersedes the earlier step-by-step notes. Labels on numbers: **[sourced]**, **[rough estimate]** (user's estimate, to refine), **[guess]** (unsourced, must be replaced), **[check]** (claim needs verifying).

---

## 0. Instructions for Claude Code (read first)

Two files go together: this document (the reasoning) and **evidence.json** (the structured data: hypotheses, global parameters with values, labels and sources, presets, suspect profiles, and 33 evidence items). Build the app from evidence.json.

The app MUST:
1. Show every evidence item with its **title and description** (what the evidence is, in plain words), plus its formula, likelihood ratio(s), comment, overlaps, sources and status.
2. Have a separate **"Shared evidence"** section for items with `applies_to: "shared"` (pool, no alibi, age, height, clothing, motive, weapon type). These apply to every named suspect and matter against the catch-all "someone else".
3. Show one section per suspect (Andersson, Engström, Pettersson) with the profile and that suspect's own items.
4. Split items into **set A** (quantified, editable inputs, feed the model) and **set B** (locked at 1, shown with description and comment, don't affect the result).
5. Show each item in the agreed layout: P(E | guilty), P(E | not guilty), the likelihood ratio, overlaps, the source for each number, and the status ("computed" or "not computed yet, LR 1").
6. Put global parameters in one place with value, unit, label (sourced / rough estimate / guess / check) and source. Changing one updates everything.
7. Offer the **realistic** and **pessimistic** presets, plus user presets that can be named, saved and reloaded.
8. Let the user sort the evidence by strength and toggle items on and off.
9. Show the hypothesis tree with results, normalised so the leaves add up to 100%, and show the branch totals (lone vs plot).
10. Show the result as conditional, with its key assumptions next to the number.
11. Start with a small worked example (3 hypotheses, 2 evidence items) that the user can learn from.

## 0b. Details restored (lost in the first consolidation)

- Lars J followed the fleeing killer up towards the steps. The killer ran east along Tunnelgatan, coat flapping around the knees.
- Lisbeth Palme's jacket description: possible reasons are shock, a seconds-long event, street-light colours, or looking at someone else. She was also the closest witness and may be right.
- Journey-to-crime working figure: 30–40% of killers in such a case live within ~1 km [rough estimate].
- Expected illegal .357s among the ~2,000 men on the street ≈ 0.04, i.e. about a 1-in-27 chance that any of them owned one.
- Grand scenario: someone spotted Palme going into the Grand around 21:00 and waited. The first sighting is still chance.

---

## 1. Goal

Estimate the probability that Christer Andersson shot Olof Palme on Friday 28 February 1986, at about 23:21 on Sveavägen / Tunnelgatan, Stockholm. Compare him with Christer Pettersson (convicted 1989, acquitted on appeal the same year) and Stig Engström, "the Skandia Man", named by the prosecutor in 2020, who then closed the case. Andersson was questioned from January 1995 on but never charged, and died by suicide in 2008.

End product: a public JavaScript app where anyone can see the evidence, the inputs and their sources, change the numbers, and watch the result update.

## 2. Rules (from the user)

- **Number rule (strict):** every number has a source, or is clearly labelled as an estimate or guess. Invented numbers must never enter the model silently.
- Collect evidence first, then attach numbers.
- Each piece of evidence gets a likelihood ratio. Ratios are multiplied, and overlapping items are bundled so nothing is counted twice.
- Use base rates from real data wherever possible.
- Best estimate first, pessimistic version last. Pessimistic means each coincidence gets its most generous innocent explanation.
- Items that can't be quantified stay listed at ratio 1 (neutral), with a comment.
- Control test: run the same method on Pettersson and Engström. If they also come out high, the method is too generous.
- Present the result as conditional: "if these assumptions hold, then X%", with the assumptions shown next to the number.
- The user knows probability theory: no lectures, short answers. The user wants a small worked example (3 hypotheses, 2 evidence items) to learn the method before building the full version.

## 3. Method

- **Likelihood ratio:** LR = P(E | guilty) / P(E | not guilty). Above 1 points towards guilt, below 1 away from it, 1 is neutral.
- **Odds:** posterior odds = prior odds × LR₁ × LR₂ × …, using only non-overlapping evidence. Probability = odds / (1 + odds).
- **Hypothesis tree:** the top split is lone gunman vs plot. The leaves are:
  - Andersson alone
  - Pettersson alone
  - Engström alone
  - another lone man (catch-all)
  - Andersson as hired shooter in a plot (small side branch; the user considers the South Africa/right-wing link far-fetched)
  - other plot

  Leaves must be mutually exclusive and together cover everything.
- **Calculation:** go down the tree to give each leaf its prior. Multiply each leaf by P(each evidence item | that leaf). Add up all leaves and divide each by the total (normalise). A branch's probability is the sum of its leaves.
- **The lone vs plot split is not fixed.** Evidence updates it. For example, a missing licensed revolver fits a lone local much better than a hired hitman. A suspect who appears in both branches gets both leaves added together.
- **Shared evidence** (pool, no alibi, height, coat, age) applies to every named suspect. It doesn't change the ranking between suspects, but it does matter against the catch-all "someone else".
- **Sanity check:** if suspects computed separately add up to more than 100%, something is too generous.
- This is a Bayesian network. Tools such as pgmpy and Hugin exist, but the model is small, so build it ourselves.

## 4. Data model for the app

- **Each evidence item has:**
  - raw inputs (value, source, label)
  - a small formula that turns the inputs into P(E | each hypothesis) and the likelihood ratio
  - a comment explaining the choices
  - an overlap note
- **Set A, quantified:** items with a number. Their inputs can be edited and they change the result.
- **Set B, listed but locked:** items fixed at 1. They are shown with their comment and don't affect the result. Every new item starts in set B and moves to set A once it has a sourced number.
- **Global parameters** are set once and feed every item that uses them: pool size, age range, untested guns, illegal .357s, coat odds, and so on.
- **Presets:** "realistic" and "pessimistic" are built in. Users can name, save and reload their own presets.
- **Inputs:** number fields; sliders are optional, and the UI comes later. The evidence list can be sorted by strength and items toggled on and off. The tree shows hypotheses and results; the evidence lives in a table.
- **Later, not now:** keep the model itself (suspects, items, formulas) in a data file so it can be edited without changing code.
- **Language:** JavaScript for the app. The only integral so far is the normal CDF, used for height.

## 5. The pool (lone-gunman branch)

The pool is everyone who could have crossed Palme's path by chance that evening: residents within walking distance (at home or out) plus visitors in town. The Palmes decided on the cinema that evening and had no bodyguards. The lone branch also covers someone who spotted Palme at the Grand cinema around 21:00 and waited for him.

| Step | Value | Basis |
|---|---|---|
| People within reach | ≈ 100,000 | [rough estimate]. Vasastan alone has ~60,000 residents today (modern figure) |
| Men | ≈ 50,000 | witnesses described a man |
| Age 30–44 | ≈ 13,000 (26.0% of men) | [sourced] Stockholm city men, 31 Dec 1987: 30–34: 29,834; 35–39: 26,175; 40–44: 24,828; all men 310,671 (Statistisk årsbok för Stockholm 1989). Assumes the inner city has the same age mix as the city as a whole |
| No alibi | ≈ 3,600 | × 28% living alone [sourced, but all ages and both sexes]: 1985 census, Stockholm city, 178,348 one-person households out of 349,923 households, 633,996 persons. The share for men aged 30–44 is still needed |

Notes:
- At 23:21 on a Friday many people are at home asleep. For a man who lives alone, being at home means having no alibi, so the share living alone is a reasonable stand-in.
- The witnesses' age estimates vary: 30–50 (Swedish Wikipedia), around 30–40 (Göteborgs-Posten op-ed), 30–45 (other summaries). Make the range an input and use the graded approach (see height). Alternatives: 30–49 gives ≈ 4,400; 35–49 gives ≈ 3,100.
- Age is now part of the pool, so it must not also be counted as a separate evidence factor.
- Make the alibi factor personal: 1 / P(this man would lack an alibi if innocent).
- The pessimistic pool was 1 million in an earlier framing (all of greater Stockholm).
- **Engström's street pool:** men outdoors close enough to have appeared at the Tunnelgatan corner around 23:21 ≈ 2,000 [rough estimate], to be age-filtered the same way. If innocent, he was just one of them. He had his own reason to be there (he clocked out of Skandia at 23:19), so his presence counts for little.

## 6. Evidence: Christer Andersson

**Profile:**
- Age 33 in 1986 [check]
- 186 cm, ~95 kg, heavily built, dark hair, steel-rimmed glasses (case-file summaries) [check]
- Lived alone at Hälsingegatan 19, Vasastan, about a 15-minute walk from the Grand cinema
- Keen sports shooter; registered since 1980 as owner of a Smith & Wesson .357 Magnum with a 6-inch barrel, among other guns (wpu.nu)

**Quantified or partly quantified:**

1. **Weapon type matches.** Two bullets were recovered, Winchester-Western .357 Magnum. The rifling marks point to a Smith & Wesson-type revolver, and no cartridge cases were found, which fits a revolver. The police know the type, not the specific gun. P(E | guilty) ≈ 1. The calibre error is ~0; there is a small error term for the make.
2. **Only untested licensed .357 (bundle: gun + ammunition + gun missing + never seen again).**
   - Claim: of ~650 licensed .357s in Stockholm, his was the only one never test-fired [check; enthusiast site].
   - **Disputed:** journalist Gunnar Wall criticised an SvD piece (2026) for giving that impression, and describes another revolver that police records show was never test-fired.
   - Andersson ignored at least two reminders. The investigation only noted in August 1993 that his revolver was still untested. The revolver was never recovered.
   - The 1999 Review Commission described an inner-city man who had got rid of a never-recovered revolver of the murder type.
   - **Input:** the number of untested guns, default 1, test up to 20.
   - **Coincidence logic:** if k of N licensed .357s went untested, P(his is among them | innocent) ≈ k/N.
   - Andersson lived nearby, so he didn't need to carry the gun all evening: he could have fetched it after spotting Palme. Whether he spotted Palme early enough is an open factor.
3. **Local gun-owner chain.** ~650 owners × ~6% local share [guess, from 100,000 / 1.6 million] ≈ 40 local owners. × 28% living alone ≈ 10 men. This needs redoing with the age-filtered pool.
4. **Lived nearby.**
   - Journey-to-crime studies: Groff & McEwen (2006), Washington DC, 4,552 homicides: median distance from the offender's home to the scene 0.69 miles (~1.1 km). Firearm homicides happened farther from home; older offenders travelled less. Santtila et al. (2008), Finland: under 1 km for hard-to-solve homicides. No Swedish study was found.
   - Mostly absorbed into the pool definition now, so don't count it twice.
5. **Stopped going to the shooting range** around the time of the murder. If he would have quit at some point within ~5 years anyway, P(the timing falls within a month or two) ≈ 2–3%; pessimistic 5% [rough estimate]. Overlaps partly with item 2.
6. **Height:** see section 9.
7. **Clothing:** see section 9. He reportedly owned both a dark coat and a padded jacket [check; YouTube claim, weak].

**Set B (ratio 1, with comment):**
- **Witness description match and gait.** Some witnesses described the run as clumsy, limping or rolling; others said smooth (Swedish Wikipedia). Count the actual witness statements before using it.
- **Man waiting outside the Grand cinema** and a sketch that resembles him. Split into P(waiting man = killer) and P(waiting man = Andersson). The press coverage may have contaminated memories.
- **A drawing that didn't surface until decades later**, so it couldn't have been shaped by press photos. Hindsight bias in judging the resemblance.
- **Profile bundle:** hostility to Palme (Gunnar Wall describes him as antisocial and hostile; told his cousin he loathed Palme); a skilled shot; the TV shot. The TV shot: around summer/autumn 1980 he fired into his own TV, reportedly while Palme was on screen. He was reported and his licence was suspended; he denied doing it on purpose (wpu.nu). Bundle these to avoid double-counting.
- **Café Svea** on Sveavägen, diagonally across from the scene: he was a regular, and police questioned the owners. A forum claims he was there on the afternoon of the murder [check]. He sat there on the 10-year anniversary in 1996. Overlaps with "lived nearby"; later fold both into one opportunity factor.
- **Alibi:** said he was home in bed with flu; not confirmed, and police found contradictions.
- **Claimed confession (2019):**
  - Tip in August 2019 from his cousin Lennart's former partner.
  - The cousin denied it in October 2019; the ex-partner stood by it in November.
  - The cousin then denied any confession but said he was convinced Christer did it: Christer loathed Palme, had shown him the gun, and moved away after the murder.
  - Secondhand, 33 years late, after Andersson had been publicly named. ~1.
- **Suicide (2008):** his brother asked police to check on him; a shot was heard when they arrived. It was a welfare check, not the Palme investigation. He had been questioned in 2007 by an investigator who told him directly that he was strongly suspected. A range of 2–5 was discussed. Needed: suicide rates during welfare checks vs police visits to people with something serious to hide.
- **Escape route:** the steps were the obvious getaway. Factor 1.
- **South African intelligence links:** far-fetched (user's judgement). Small side branch only.

## 7. Evidence: Stig Engström

**Profile:**
- 52 at the time (interrogation transcript)
- 182 cm, just over 80 kg, ash-blond hair (interrogation transcript)
- Worked at Skandia next to the scene; clocked out at 23:19
- Admits being at the scene; gave interviews afterwards as a witness
- Married [check]
- No gun licence

**Items:**
- **Presence:** covered by his street pool; not counted again.
- **Gun:** not evidence but a requirement of his hypothesis. He would have needed an unlicensed .357: illegal ≈ 10 / 550,000 ≈ 1 in 55,000 per man, plus an unknown chance of a borrowed gun.
  - A close acquaintance had a large gun collection. A Smith & Wesson Highway Patrolman .357 from it was test-fired and not tied to the murder bullets. Whether it was ruled out or the result was inconclusive needs checking.
  - He would have had to carry the gun at work.
- **Age:** 52 is outside the witness range, which counts against him.
- **Set B:**
  - Account contradicted other witnesses. The more witnesses there are, the likelier at least one gives a contradictory account, so this is ~1.
  - Clothing roughly matched some descriptions. Check whether it was a coat or a jacket.
  - Gun/military training.
  - Moved in circles critical of Palme; reportedly harboured a grudge (Finnish paper summarising the prosecutor's case).
  - Ljungqvist and Johansson, two key witnesses, say they are certain it wasn't him (SVT). Their memories are decades old, so modest weight against him, not a veto.
- **2020 theory and critics:** the prosecutor's theory is that he shot, ran up the steps, came back and posed as a witness. Critics point out that no witness at the scene remembered seeing him there early.

## 8. Evidence: Christer Pettersson

**Profile:**
- 38 in 1986 [check]
- Lived in Rotebro, Sollentuna, ~20 km north
- By his own account he was in central Stockholm that evening, so he is in the pool as a visitor
- No solid alibi: said he'd been around town, including near a gambling den, then went home
- Height not found; assumed within range for now

**Items:**
- **Clothing:** jackets only; he never wore a long coat (site on Swedish political murders [check]). Fits Lisbeth Palme's description but not the coat most witnesses described.
- **Gun:** no licence. Theory that he borrowed a .357 from Sigge Cedergren; that gun was never found. Give this its own parameter later.
- **Set B:**
  - Lisbeth Palme picked him out in a 1988 lineup, but had been told beforehand that the suspect was an alcoholic, which made him stand out. Lineup error-rate research could quantify this later.
  - Some witnesses later placed him near the Grand and Sveavägen, but only after his face had been all over the media.
  - **Earlier manslaughter conviction.** LR = P(the killer had killed before) / P(a random man aged 30–44 had killed before).
    - Numerator: the share of Swedish homicide offenders with an earlier homicide conviction [source needed]. Background: Sturup & Lindqvist followed homicide offenders for 32 years; 10% re-offended, on average 9.4 years later. A review lists 3% and 10% [check what each means].
    - Denominator: ~1 homicide per 100,000 people a year in 1980s Sweden [check], over 20–35 adult years, gives roughly 1 in 1,000 [guess].
    - Even a big factor barely moves him, because of the gun.

## 9. Shared items

**Height**
- Witnesses: mostly 180–185 cm (blog summary [check]); working value 182.5 cm.
- Population: SD ≈ 6.5 cm [check; the conscription register shows 6.5–8.5, but it's unclear that column is height]. Mean for men born ~1940–1955: not found; 179 used [guess].
- Simple version: share of men in 180–185 ≈ 26% → factor ≈ 3.8, applied to Andersson and Engström for now. Pettersson is assumed to fit.
- **Better version, to implement:** model the witness error. LR = N(182.5; h, σ_w) / N(182.5; μ, √(σ² + σ_w²)). Someone 1 cm outside the range then loses a little and someone 10 cm outside loses a lot. Combine witnesses only if they are independent. Allow for shoes and posture.
- **To find:**
  - the police's compiled witness heights
  - the height mean and SD for Swedish men born 1940–1955
  - eyewitness height error σ_w
  - Pettersson's height
  - confirmation of Andersson's 186 cm and Engström's 182 cm
  - the Leif GW Persson claim that technical evidence matched Andersson's height to the killer's

**Clothing (global parameter)**
- c = P(killer wore a long dark coat). Most witnesses said coat; Lisbeth Palme said blue padded jacket. Coat odds 5–10 → c ≈ 0.83–0.91 [guess].
- To replace the guess: the police count of coat vs jacket witnesses, and research on how accurately witnesses describe clothing. Witnesses are not fully independent (same moment, same light).
- LR = c·[owns coat]/q_coat + (1 − c)·[owns jacket]/q_jacket, with q = 0.5 for both [guess].
- With c = 0.85:

| Suspect | Factor |
|---|---|
| Andersson, both garments | 2.0 (coat only: 1.7) |
| Engström, coat | ~1.7 |
| Pettersson, jackets only | 0.3 |

**Motive (set to 1 for everyone for now)**
- Election studies: Palme's 1985 average like-dislike rating was +11 (scale −50 to +50); −19 among voters clearly on the right; −16 among Moderate supporters. December 1984: 26% said he inspired "great confidence". Source: Gothenburg University report "Olof Palme – a popular party leader" [add reference].
- Proxy ideas: voted against the Social Democrats (~45% S in 1985 [check] → factor ~1.8), or the share placing themselves clearly on the right.
- The numerator isn't close to 1 either. Anna Lindh's killer was mentally ill and driven by voices, not by a specific political hatred of her.
- To do: a list of attacks on politicians with the attackers' motives.

## 10. Guns: base numbers

- Licensed .357s in Stockholm ≈ 650 [check].
- SOU 1989:44 (1989 gun inquiry): illegal guns in Sweden "a few tens of thousands" (pp. 11, 72, 195); ~2,100,000 licensed civilian guns in 1986 (p. 315). The "~35,000 without a valid licence" has no source and is not used. Details: docs/handover-illegal-guns.md.
- Illegal .357s in Stockholm are calculated, not set (trees under "Illegal guns"): illegal guns in Sweden (middle of 20,000 and 40,000) / licensed guns in Sweden (2,100,000) = 1.4%, x licensed .357s in Stockholm (483) x how many times likelier a .357 is to be illegal (1, unknown) = 6.9. Pessimistic: factor 7 (about 50) [guess]. The use multiplier (x28 from SOU 1989:44 p. 330) was dropped on 12 Dec 2026 (user): an illegal .357 is only illegal .357s per man, for everyone. It multiplies every hypothesis that needs an unlicensed .357. More illegal .357s weakens Andersson's gun factor.
- Ownership rate ≈ 660 / 550,000 ≈ 1 in 850 men → about 2 owners among the ~2,000 men out walking. Owning a gun is not carrying it. Licensed owners could generally only transport their guns to the range. The share carrying a gun that night is unknown.

## 11. First-pass results (lone-gunman branch only)

Script: `first_pass.py`, Python. It still uses the old 14,000 pool and the old gun chain, so it needs redoing with the age-filtered pool. That mainly shifts the "someone else" share, not the ranking.

| Untested guns | Andersson, best | Andersson, pessimistic | Engström | Pettersson | Other owners/illegal holders |
|---|---|---|---|---|---|
| 1 | 99.99% | 99.95% | ≤0.01% | ~0% | ≤0.04% |
| 5 | 99.24% | 98.87% | ≤0.05% | ~0% | ~0.8–1.1% |
| 20 | 96.52% | 95.04% | ≤0.21% | ≤0.01% | ~3.5–4.7% |

The pessimistic preset uses: 50 illegal .357s, a 5% chance of a wrongly cleared gun, a 1-in-100 chance of a borrowed gun for Engström and Pettersson, coat odds 5, and Andersson owning a coat only.

**The result rests on:**
1. The weapon was a .357 revolver.
2. The number of untested guns. This drives almost everything, and the "only one" claim is disputed.
3. No large hidden pool of untraceable .357s.
4. Lone-gunman branch only; the plot branch is not included yet.
5. The pool definition.

## 12. To-do (priority order)

1. Verify the number of untested licensed .357s: 1999 Review Commission report, police files, Gunnar Wall's posts.
2. Rebuild the model in JavaScript with the data model above. Start with the small worked example.
3. Redo the gun chain and script with the age-filtered pool; age-filter Engström's street pool too.
4. Add the plot branch and set P(lone) vs P(plot), including Andersson as hired shooter.
5. Find the share of men aged 30–44 living alone (1985 census).
6. Police compiled witness descriptions: heights, ages, coat vs jacket, gait.
7. Height distribution for Swedish men born 1940–1955; eyewitness height error.
8. Confirm the ages and heights of all three suspects.
9. Add references: 1989 gun inquiry, SvD and Wall pieces, SVT witnesses, Finnish paper, election study report, Sturup & Lindqvist, interrogation transcripts, case-file summaries.
10. Base rates: suicide at welfare checks vs at visits to suspects; prior homicide among homicide offenders; motives of attackers on politicians; lineup error rates.
11. Verify the jacket/coat ownership claims and the Café Svea afternoon visit.
12. Compile political murders by lone attackers with the distance each travelled. (Charlie Kirk's suspected killer reportedly drove ~4 hours, so that case counts as travelling.)
13. Use Swedish sources (Palmeutredningen material) where possible.

## 13. Sources found so far

- Statistisk årsbok för Stockholm 1989 (household table 1950–1985; population by age and sex, 1987): https://sok.stadsarkivet.stockholm.se/bildarkiv/egenproducerat/StatistiskArsbok/ststat_1989_liten.pdf
- SCB, Folk- och bostadsräkningen 1985: https://www.scb.se/hitta-statistik/aldre-statistik/innehall/sveriges-officiella-statistik-sos/folk-och-bostadsrakningarna/1965-1990/1985/
- Groff & McEwen (2006), Exploring the Spatial Configuration of Places Related to Homicide Events, NIJ: https://www.ojp.gov/index%2Ephp/node/1153506
- Santtila et al. (2008), Distance Travelled and Offence Characteristics in Homicide, Rape, and Robbery Against Business: https://ojp.gov/ncjrs/virtual-library/abstracts/distance-travelled-and-offence-characteristics-homicide-rape-and
- wpu.nu, Christer Andersson (case-file summary): https://wpu.nu/wiki/Christer_Andersson
- Flashback forum, timeline of the 2019 confession tip (weak): https://www.flashback.org/t3125412p250 and https://www.flashback.org/p87035784
- Background: IMDb; PokerHistory.eu (names Anders Christer Henning Andersson and the .357 licence)
- Still to reference: the 1989 government gun inquiry, Gunnar Wall's posts, SvD, SVT, Göteborgs-Posten op-ed, Swedish Wikipedia "Mordet på Olof Palme", the Finnish paper, the Gothenburg University election-study report, Sturup & Lindqvist, Engström's interrogation transcript.
