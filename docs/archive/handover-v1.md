# Handover: probability that Christer Andersson killed Olof Palme

## Goal
Build a Bayesian estimate of the probability that Christer Andersson (licensed .357 Magnum owner living near Sveavägen, questioned by police in January 1995, later died by suicide) shot Olof Palme on 28 February 1986. Never charged; the prosecutor named Stig Engström in 2020 and closed the case.

## Agreed method (user's rules)
- List all evidence first, then attach numbers. Don't jump to numbers early.
- One likelihood ratio per piece of evidence, multiplied together, with dependencies handled (bundle overlapping items rather than double-counting).
- Be pessimistic: give every coincidence its most generous innocent explanation.
- Ground numbers in base rates from other crime cases wherever possible.
- Structure: P(lone killer vs plot) first, then P(Andersson | lone local killer).
- Control test: run the same method on Christer Pettersson and Stig Engström (the Skandia Man). If they also come out high, the method is too generous.
- One solid alibi would multiply by near zero. No alibi is known for Andersson.
- The user knows probability theory: no lectures, keep answers short.

## Evidence list

### Hard evidence
1. Gun: owned a licensed .357 Magnum revolver, the type used. Error term for investigators misjudging the weapon: ~1%, negligible.
2. Ammunition: the bullets were unusual Winchester metal-piercing rounds; he had such ammunition. Score together with the gun (strongly dependent).
3. Only unaccounted licensed gun: his was the one licensed revolver of this type the police could not clear. Key numbers needed: P(murder weapon was unlicensed) and P(exactly one licensed gun goes unaccounted by chance), given Swedish licence tracking was good. If every licensed gun had been cleared, the weapon would have to be unlicensed.
   - Unverified: an enthusiast site claims he was the only one of ~650 legal owners in Stockholm who never let police test-fire his weapon. Needs checking.
   - The 1999 Review Commission described an inner-city man who had disposed of a never-recovered revolver of the murder type, so it was officially taken seriously.
4. Stopped going to the gun range at about the time of the murder. Rough: if he'd have quit sometime within ~5 years anyway, P(within a month or two of the murder) ≈ 2–3%; pessimistic 5%.
5. Gun never seen after the murder (seen shortly before). Overlaps heavily with 3 and 4; small extra weight at most.
6. Lived near the murder scene. Compare P(killer lives within ~1 km) with the share of people who could plausibly have been on Sveavägen that night who live that close (likely a few percent).
   - Groff & McEwen (2006), Washington DC, 4,552 homicides 1990–2002: offender median distance home-to-scene 0.69 miles (~1.1 km). Firearm homicides were committed farther from home (against him); older offenders travelled the shortest distances (fits him).
   - Santtila et al. (2008), Finnish difficult-to-solve cases: homicide distances typically under 1 km.
   - No Swedish study found.
   - Pessimistic working figure: 30–40% of killers in such a case live within ~1 km.

### Witness / description evidence
7. Matched the witness description, including the distinctive gait. He was singled out by the gun, not by looks, so the match is independent. Description fairly generic apart from the walk.
8. Man matching the description seen waiting outside the Grand cinema; a sketch resembling him. Split into P(waiting man = killer) and P(waiting man = Andersson). Witness memory may be contaminated by press coverage.
9. A drawing made afterwards that didn't surface until decades later: couldn't have been shaped by press photos of him. Weakness: resemblance judged with hindsight.
10. Jacket: witnesses mostly described a long dark coat; Lisbeth Palme described a blue padded jacket. A YouTube video claims he owned both. Working factor ~2, flagged as weak source.

### Profile (bundle as one factor to avoid double-counting)
11. Hated Palme / motive (Gunnar Wall's blog describes him as antisocial and hostile to Palme). Palme was very polarising, so maybe 10–20% of ordinary Stockholm men disliked him strongly; motive alone ~factor 5.
12. Skilled shot; fits two accurate close-range shots.
13. Reportedly once fired his gun into his own television (unverified). Shows impulsive gun use; soft, maybe factor 2–3.

### Soft / hard to quantify
14. Appeared at the 10-year anniversary ceremony in 1996, when already known to police. Odd, but not scored.
15. Claimed links to South African intelligence. Soft.
16. Later suicide. Soft.

### Lone killer vs plot
- A traceable licensed gun going missing fits a lone local far better than a professional hit (who'd use an untraceable weapon), so the gun evidence pushes up the lone-killer branch too.
- Lone attackers on politicians are common (e.g. Anna Lindh's killer, 2003).

## Comparison suspects
- Stig Engström: clocked out of Skandia at 23:19, about two minutes before the shooting, and admitted being at the scene. Claimed to have talked with a guard; as far as known this wasn't confirmed in a way that accounts for his time, and the prosecutor didn't treat it as an alibi. Big penalty: no gun was ever shown in his possession, and he'd have to meet Palme by chance.
- Christer Pettersson: convicted 1989, acquitted on appeal. To be scored with the same method.

## To-do
- Find the number of licensed .357 revolvers in Stockholm/Sweden in 1986 and how many police checked.
- Verify the "only one of ~650 owners who refused test-firing" claim.
- Verify the TV-shooting and jacket claims against better sources.
- Compile political murders by lone attackers with how far each attacker travelled (note: Charlie Kirk's suspected killer reportedly drove ~4 hours, so that one counts as travelling).
- Set the prior (pool of plausible men) and the P(lone killer) split.
- Assign likelihood ratios, handle dependencies, compute.
- Run the control test on Pettersson and Engström.
- Note: Swedish sources (e.g. Palmeutredningen's own material) can and should be used.

## Sources
- Groff, E. & McEwen, T. (2006). Exploring the Spatial Configuration of Places Related to Homicide Events, Final Report. NIJ. https://www.ojp.gov/index%2Ephp/node/1153506
- Santtila, P. et al. (2008). Distance Travelled and Offence Characteristics in Homicide, Rape, and Robbery Against Business. Legal and Criminological Psychology 13(2). https://ojp.gov/ncjrs/virtual-library/abstracts/distance-travelled-and-offence-characteristics-homicide-rape-and
- Background on Andersson as a suspect: IMDb biography; PokerHistory.eu (names Anders Christer Henning Andersson and the Smith & Wesson .357 licence).
