## The question

Before any evidence about Palme's murder, how likely is it that the killer was part of a plot rather than a lone gunman? The model needs this as its starting probability for a plot. Every lone-killer hypothesis is multiplied by one minus it.

## How it was counted

We listed 123 attacks since 1900 on people the public would recognise: heads of state and government (serving, former, heirs and leading candidates), other national figures (ministers, party leaders, national MPs, popes, movement leaders) and three celebrities. The full list, with setting, guard, weapon, outcome, classification and certainty for each case, is in [docs/research/assassinations/cases.csv](https://github.com/johannes-lindgren/palme-evidence-model/blob/main/docs/research/assassinations/cases.csv).

- **Included:** attacks actually carried out: the weapon was fired, thrown, set off or used to stab, or the trigger was pulled. This follows Jones and Olken's "serious attempt" rule.
- **Left out:** plots foiled before an attack, coups, deaths in war or in custody, killings whose cause is unsettled, local officials, and Palme himself.
- **Lone actor:** one attacker, with no one else who knew and helped.
- **Plot:** a small circle (a lone attacker with a few knowing helpers, such as Rabin's killer and his brother) or an organised plot (a state, a group or a hired killer). Anyone else knowing makes it a plot.
- **Certainty:** high where courts, inquiries and historians agree; medium where a serious alternative has been put forward; low where it is genuinely open. Each uncertain case has an alternative class, which gives the ranges below.

## The share of plots, by kind of attack

The share falls each time the class moves closer to Palme's case. The model uses the Palme-like row.

| Attacks | Cases | Plots | Share | If disputed cases flip |
|---|---|---|---|---|
| Bombs, all regions | 20 | 17 | 85% | 85% |
| Target in a vehicle, all regions | 27 | 22 | 81% | 81–89% |
| Non-democracies | 62 | 41 | 66% | 63–84% |
| All political cases | 120 | 61 | 51% | 48–68% |
| Western democracies | 52 | 19 | 37% | 35–52% |
| Public, little or no guard, all regions | 53 | 17 | 32% | 30–57% |
| **Like Palme's: Western democracy, on foot in public, little or no guard, a gun** | **26** | **6** | **23%** | **19–46%** |
| The same, since 1946 | 13 | 3 | 23% | 15–54% |

Two published studies bracket this. Jones and Olken found that 41% of attacks on national leaders worldwide, 1875–2004, were by groups. The US Secret Service found that 6 of 74 attacks on prominent US public figures, 1949–1996, were by groups (8%).

## The attacks like Palme's

| Year | Target | Place | Class |
|---|---|---|---|
| 1901 | William McKinley | Buffalo, public reception | Lone |
| 1912 | José Canalejas | Madrid, at a bookshop window | Lone |
| 1912 | Theodore Roosevelt | Milwaukee, outside a hotel | Lone |
| 1913 | George I of Greece | Thessaloniki, walking | Lone (disputed) |
| 1914 | Jean Jaurès | Paris café | Lone |
| 1919 | Kurt Eisner | Munich, walking to parliament | Lone |
| 1921 | Matthias Erzberger | Black Forest, on a walk | Plot (Organisation Consul) |
| 1922 | Heikki Ritavuori | Helsinki, his front door | Lone (disputed) |
| 1922 | Henry Wilson | London, his front door | Plot (IRA) |
| 1922 | Gabriel Narutowicz | Warsaw art gallery | Lone |
| 1927 | Kevin O'Higgins | Dublin, walking to Mass | Plot (IRA) |
| 1932 | Paul Doumer | Paris book fair | Lone |
| 1933 | Franklin D. Roosevelt | Miami rally | Lone |
| 1965 | Malcolm X | New York ballroom | Plot (Nation of Islam members) |
| 1968 | Martin Luther King Jr. | Memphis motel balcony | Lone (disputed) |
| 1968 | Robert F. Kennedy | Los Angeles hotel | Lone (disputed) |
| 1968 | Rudi Dutschke | West Berlin street | Lone (disputed) |
| 1972 | George Wallace | Laurel shopping centre | Lone |
| 1981 | John Paul II | St Peter's Square | Small circle (disputed) |
| 1990 | Wolfgang Schäuble | Oppenau, after a rally | Lone |
| 1991 | André Cools | Liège car park | Plot (hired killers) |
| 2002 | Pim Fortuyn | Hilversum car park | Lone |
| 2011 | Gabrielle Giffords | Tucson supermarket | Lone |
| 2016 | Jo Cox | Birstall street | Lone |
| 2024 | Robert Fico | Handlová street | Lone |
| 2025 | Charlie Kirk | Orem campus event | Lone (disputed; not yet tried) |

## The disputed cases

Seven of the 26 are disputed, and all but one point the same way: an official lone-gunman finding that a serious minority believes hid a plot. Martin Luther King (a 1999 civil jury found a conspiracy; the Justice Department's 2000 review rejected it) and Robert Kennedy (second-gunman theories) are the best known. Reading all of them as plots gives 12 of 26; reading John Paul II's attacker as alone gives 5 of 26.

Three biases pull in opposite directions. A lone attacker may have had hidden backers, which pushes the true share up. Failed attacks by lone attackers are less often remembered than plots, which pushes it down. Coups are left out, which matters outside the West but not in the Palme-like row.

## What the model uses

P(plot) = plots ÷ attacks like Palme's, from the row in bold. A reasonable range to test is about 15% to 40%; with a flat start the count gives a mean of 25%.

These are all gun attacks, so a lone killer had a gun as surely as a plot did. Since 18 December 2026 the model picks a lone killer among the men within reach who had a handgun (about 2% of them), so the lone cases still add up to 1 − P(plot). A man known to have one, such as Andersson, counts 1 ÷ 2%; a man with none known counts as an average man. Before, every lone man was also charged his chance of having a .357 at all (about 1 in 1,500), while a plot was only charged that its handgun was a .357 (about 1 in 30). That counted the gun against lone killers twice, about ×43. Now both are charged the same way: a handgun at close range (from this table, 22 of 26), then a .357 among handguns.

## Kept out of the starting probability

In the Palme-like row, 18 of the 20 lone attackers were caught at or near the scene; only the killers of Martin Luther King and Charlie Kirk got away, and both were caught later. In 3 of the 6 plots the killers got away. That the killer escaped is evidence about this murder, so it belongs in the evidence, not here: roughly five times likelier under a plot, on very few cases.

## Sources

The case facts come from the standard historical record, checked against the Wikipedia lists of assassinated and attacked leaders and news reports for the cases since 2022. The classification of each case is ours. The studies are cited above by author.
