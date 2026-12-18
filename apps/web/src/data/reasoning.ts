/**
 * The reasoning behind a parameter's value, where there is any: why this number, and where it comes from. Longer than
 * its source line; shown when its row in a list of numbers to change is opened.
 */
import { tx, type Text } from '../i18n'

export const PARAM_REASONING: Record<string, Text> = {
  people_within_reach: tx(
    `A lone killer from outside central Stockholm was considered, but has no branch of their own. Anyone who happened to be in town that evening is already in this number: a visitor only makes the pool of people within reach a little bigger. A visitor would also have needed a .357 that was never checked, like an illegal one, and very few had that. A separate branch would make the model harder to follow without adding anything that matters.`,
    `En ensam gärningsman från platser utanför centrala Stockholm har övervägts, men har ingen egen gren. Den som råkade vara i stan den kvällen finns redan med i det här talet: en besökare gör bara gruppen personer inom räckhåll lite större. En besökare hade också behövt en .357 som aldrig kontrollerats, som ett illegalt vapen, och det var mycket få som hade det. En egen gren skulle göra modellen svårare att följa utan att tillföra något av vikt.`,
  ),
  illegal_guns_sweden: tx(
    `Background from SOU 1989:44. About 1,000 guns were reported stolen a year (1985: 1,118; 1986: 947; 1987: 969; 1988: 994 from homes), and few were found again: of those stolen in 1988, only 135 had been recovered by the end of the year (p. 182). There were 1,876 reported illegal-possession offences in 1988 (p. 195). Illegal guns come from theft or other crime, but also from guns forgotten after a death or a move (p. 19); those are technically illegal but rarely end up with a killer, so counting them inflates the number of usable illegal guns.

In 2011 Leif G W Persson estimated “några tiotusentals” illegal guns in criminal circles, plus about 100,000 in old estates (TT/SVT, 27 July 2011). That is later context, not 1986.

A figure of about 35,000 guns without a valid licence has no source and is not used.`,
    `Bakgrund från SOU 1989:44. Ungefär 1 000 vapen anmäldes stulna per år (1985: 1 118; 1986: 947; 1987: 969; 1988: 994 från bostäder), och få hittades igen: av dem som stals 1988 hade bara 135 återfunnits vid årets slut (s. 182). Det anmäldes 1 876 brott om olaga vapeninnehav 1988 (s. 195). Illegala vapen kommer från stölder eller andra brott, men också från vapen som glömts bort efter ett dödsfall eller en flytt (s. 19); de är formellt illegala men hamnar sällan hos en gärningsman, så att räkna med dem blåser upp antalet användbara illegala vapen.

År 2011 uppskattade Leif G W Persson ”några tiotusentals” illegala vapen i kriminella kretsar, plus ungefär 100 000 i gamla dödsbon (TT/SVT, 27 juli 2011). Det är senare sammanhang, inte 1986.

En siffra på ungefär 35 000 vapen utan giltig licens saknar källa och används inte.`,
  ),
  licensed_357_stockholm: tx(
    `483 is the police's list of revolvers in Stockholm county to be test-fired in 1990–91 (620), minus the ones that could not have fired the murder bullets: 75 of the wrong type or calibre, 44 with a barrel shorter than three inches, and 18 that were registered twice. 620 − 75 − 44 − 18 = 483. Barrels shorter than four inches leave a mark on the bullet that the murder bullets do not have. Source: SOU 1999:88, pp. 152 and 203.

The earlier value, 650, came from an enthusiast site. It is the number of all registered revolvers in Stockholm county in 1986, of every make and calibre (SOU 1999:88, p. 153, footnote 20, quoting the police's 1994 offender profile). Most of those could not have fired the bullets, so 650 made the list too long, the share of innocent owners who held out too small and the evidence against Andersson too strong.

A 1988 police memo gives “ca 500-600” legal revolvers of the relevant type in the county (p. 202). The commission adds that there is no reliable count (p. 153).

The innocent owners who held out (0 of the 482 others) are counted from the same list.`,
    `483 är polisens lista över revolvrar i Stockholms län som skulle provskjutas 1990–91 (620), minus de som inte kan ha avfyrat kulorna: 75 av fel typ eller kaliber, 44 med en pipa kortare än tre tum och 18 som var dubbelregistrerade. 620 − 75 − 44 − 18 = 483. Pipor kortare än fyra tum lämnar ett spår på kulan som mordkulorna saknar. Källa: SOU 1999:88, s. 152 och 203.

Det tidigare värdet, 650, kom från en entusiastsajt. Det är antalet registrerade revolvrar i Stockholms län 1986, av alla fabrikat och kalibrar (SOU 1999:88, s. 153, fotnot 20, som citerar polisens gärningsmannaprofil från 1994). De flesta av dem kan inte ha avfyrat kulorna, så 650 gjorde listan för lång, andelen oskyldiga ägare som höll sig undan för liten och bevisningen mot Andersson för stark.

En PM från polisen 1988 anger ”ca 500-600” legala revolvrar av aktuell typ i länet (s. 202). Kommissionen tillägger att det saknas säkra uppgifter om antalet (s. 153).

De oskyldiga ägare som höll sig undan (0 av de 482 andra) räknas från samma lista.`,
  ),
}
