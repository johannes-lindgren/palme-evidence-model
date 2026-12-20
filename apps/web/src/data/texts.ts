/**
 * Display texts that evidence.json doesn't carry: parameter labels, short titles,
 * hypothesis names, and Swedish versions of the JSON's English texts.
 * English text for items, parameter sources and profiles comes from evidence.json itself.
 */
import { tx, type Text } from '../i18n'
import { sampleSd } from '@repo/math'
import { WITNESS_AGES } from './witnessAges'
import { WITNESS_HEIGHTS, heightCentre } from './witnessHeights'
import { witnessCentre } from '../model/age'

export interface ItemSv {
  title: string
  description: string
  formula: string
  comment: string
}

/** Labels for the global parameters in evidence.json, plus Swedish sources. */
export const PARAM_TEXT: Record<string, { label: Text; sourceSv: string }> = {
  people_within_reach: {
    label: tx('People within reach', 'Personer inom räckhåll'),
    sourceSv: 'användarens uppskattning; bara Vasastan har ~60 000 invånare i dag (modern siffra)',
  },
  share_men: { label: tx('Share of men', 'Andel män'), sourceSv: 'vittnena beskrev en man' },
  share_men_age_30_44: {
    label: tx('Share of men aged 30–44', 'Andel män 30–44 år'),
    sourceSv: 'Statistisk årsbok för Stockholm 1989, män 31 dec 1987: 30–34 29 834; 35–39 26 175; 40–44 24 828; alla män 310 671',
  },
  share_living_alone: {
    label: tx('Share of people living alone (no alibi)', 'Andel ensamboende (inget alibi)'),
    sourceSv: 'FoB 1985, Stockholms stad: 178 348 enpersonshushåll av 349 923; 633 996 personer. Alla åldrar och båda könen; andelen för män 30–44 behövs',
  },
  street_pool_men: {
    label: tx('Men outdoors near Tunnelgatan (Engström’s pool)', 'Män utomhus nära Tunnelgatan (Engströms urval)'),
    sourceSv: 'män utomhus nära Tunnelgatan ~23.21; ska åldersfiltreras',
  },
  men_stockholm: { label: tx('Men in Stockholm', 'Män i Stockholm'), sourceSv: 'Stockholms län ~1,6 miljoner invånare 1986 (kontrollera)' },
  licensed_357_stockholm: {
    label: tx('Licensed .357s in Stockholm', 'Licensierade .357:or i Stockholm'),
    sourceSv: 'SOU 1999:88, s. 152 och 203: 620 på polisens provskjutningslista, minus 75 av fel typ eller kaliber, 44 med en pipa kortare än tre tum och 18 som var dubbelregistrerade',
  },
  illegal_357_stockholm: {
    label: tx('Illegal .357s in Stockholm', 'Illegala .357:or i Stockholm'),
    sourceSv:
      'Beräknas i appen, sätts inte här: SOU 1989:44 s. 11, 72, 195 (illegala ”några tiotusental”, tolkat som 20 000–40 000) och s. 315 (~2 100 000 licensierade, 1986) ger 1–2 %, tillämpat på de licensierade .357:orna. Pessimistiskt högre (gissning), för allmän osäkerhet, inte för att handeldvapen stjäls oftare (rapporten säger att jaktgevär stjäls mest). Se docs/handover-illegal-guns.md.',
  },
  test_clearance_error: {
    label: tx('Probability a tested gun was wrongly cleared', 'Sannolikhet att ett provskjutet vapen avskrevs felaktigt'),
    sourceSv: 'chansen att ett avskrivet vapen avskrevs felaktigt',
  },
  local_share_of_county: { label: tx('Local share of the county', 'Lokal andel av länet'), sourceSv: 'personer inom räckhåll / Stockholms läns folkmängd (~1,6 miljoner 1986, kontrollera)' },
  coat_prob: {
    label: tx(
      'Probability that the killer wore a long coat rather than a padded jacket, judged from the witnesses alone',
      'Sannolikhet att gärningsmannen bar lång rock snarare än vadderad jacka, bedömd enbart från vittnena',
    ),
    sourceSv: 'sannolikheten att gärningsmannen bar lång rock snarare än vadderad jacka, bedömd enbart från vittnena (som om rockar och jackor vore lika vanliga); från en räkning av vittnenas beskrivningar av gärningsmannens kläder (rock mot jacka) på vittnenas sidor på wpu.nu',
  },
  q_coat: {
    label: tx('Share of men out that night wearing a long dark coat', 'Andel män ute den kvällen som bar en lång mörk rock'),
    sourceSv: 'andel män ute en februarikväll som bar en lång mörk rock; rocken var vanligast, så den säger lite',
  },
  q_jacket: { label: tx('Share of men out that night wearing a padded jacket', 'Andel män ute den kvällen som bar en vadderad jacka'), sourceSv: 'resten: 1 − andelen med rock' },
  height_mean_cm: { label: tx('Mean height, men born 1940–55', 'Medellängd, män födda 1940–55'), sourceSv: 'män födda ~1940–1955; hittades inte' },
  height_sd_cm: { label: tx('How much men’s heights vary (SD)', 'Hur mycket mäns längd varierar (SD)'), sourceSv: 'mönstringsregistret visar SD 6,5–8,5; oklart om det är längd' },
}

/**
 * Parameters the formulas need that evidence.json has no global parameter for.
 * Each one cites where in the handover its value comes from, or says it has none.
 */
export const EXTRA_PARAMS: {
  id: string
  label: Text
  value: number
  /** For a share counted as x of n: n (value is x). */
  total?: number
  unit?: string
  status: 'sourced' | 'rough' | 'guess' | 'check' | 'needed'
  source: Text
}[] = [
  {
    id: 'innocent_holdouts',
    label: tx(
      'Innocent owners who never had their .357 tested, of all other licensed Stockholm .357 owners',
      'Oskyldiga ägare som aldrig fick sin .357 provskjuten, av alla andra licensierade .357-ägare i Stockholm',
    ),
    value: 0,
    total: 482,
    status: 'sourced',
    source: tx(
      'SOU 1999:88, pp. 152 and 203–204. The 1990–91 test-firing list of Stockholm county held 620 revolvers; 75 of the wrong type or calibre, 44 with a barrel under three inches and 18 registered twice could not have fired the bullets, which leaves 483. By 1999 only one of them was left untested, Andersson’s; the other 7 of the last 8 were cleared. So of the 482 others, 0 held out. 31 guns were excluded without a check (9 of them diplomats’); they are not counted here.',
      'SOU 1999:88, s. 152 och 203–204. Listan för provskjutningen i Stockholms län 1990–91 hade 620 revolvrar; 75 av fel typ eller kaliber, 44 med en pipa under tre tum och 18 dubbelregistrerade kan inte ha avfyrat kulorna, vilket lämnar 483. År 1999 var bara en av dem oprovskjuten, Anderssons; de andra 7 av de sista 8 var avskrivna. Av de 482 andra höll alltså 0 sig undan. 31 vapen avfördes utan kontroll (9 av dem diplomaters); de räknas inte här.',
    ),
  },
  {
    id: 'mp_share',
    label: tx('.357 owners with Metal Piercing rounds, of all .357 owners in Sweden', '.357-ägare med Metal Piercing-patroner, av alla .357-ägare i Sverige'),
    value: 2000,
    total: 10000,
    status: 'guess',
    source: tx(
      'A rough guess, not from a source. The top: 5,900 Metal Piercing rounds reached 19 Swedish dealers from October 1979 to December 1980, and about 350 possible buyers were questioned (SOU 1999:88 p. 206). The bottom, all .357 owners in Sweden in 1986, is not in any report found; it is in the police binders from the March 1986 check of every S&W .357 licence holder (SOU 1999:88 pp. 200–201). See docs/research/metal-piercing-ammunition.md.',
      'En grov gissning, inte från en källa. Täljaren: 5 900 Metal Piercing-patroner gick till 19 svenska handlare från oktober 1979 till december 1980, och omkring 350 möjliga köpare hördes (SOU 1999:88 s. 206). Nämnaren, alla .357-ägare i Sverige 1986, finns inte i någon rapport vi hittat; den finns i polisens pärmar från kontrollen i mars 1986 av alla licensinnehavare av S&W .357 (SOU 1999:88 s. 200–201). Se docs/research/metal-piercing-ammunition.md.',
    ),
  },
  {
    id: 'mp_access_andersson',
    label: tx('Probability Andersson had Metal Piercing rounds', 'Sannolikhet att Andersson hade Metal Piercing-patroner'),
    value: 0.9,
    status: 'guess',
    source: tx(
      'A rough guess: his club bought a box about 1983–84 and members bought their ammunition through the club (IVA 20894-01, IVA 16655); below 1 because he may not have taken rounds from it.',
      'En grov gissning: hans klubb köpte en ask omkring 1983–84 och medlemmarna köpte sin ammunition genom klubben (IVA 20894-01, IVA 16655); under 1 eftersom han kanske inte tog patroner ur den.',
    ),
  },
  {
    id: 'mp_lot_match',
    label: tx('What is left after the club box’s lead did not match', 'Vad som återstår sedan klubbaskens bly inte stämde'),
    value: 0.6,
    status: 'guess',
    source: tx(
      'A rough guess: the club’s box was from another lead melt than the murder bullets (IVA 20894-07, 2011). A non-match is common even from the right source: 9 of 31 seized lots matched (SOU 1999:88 p. 207), so it lowers the factor only somewhat.',
      'En grov gissning: klubbens ask kom från en annan blysmälta än mordkulorna (IVA 20894-07, 2011). Att det inte stämmer är vanligt även från rätt källa: 9 av 31 beslagtagna partier stämde (SOU 1999:88 s. 207), så det sänker faktorn bara något.',
    ),
  },
  {
    id: 'sweden_population',
    label: tx('Population of Sweden', 'Sveriges folkmängd'),
    value: 8358139,
    status: 'sourced',
    source: tx('SCB, Sweden’s population in summary 1960–2025: 8,358,139 on 31 December 1985.', 'SCB, Sveriges befolkning i sammandrag 1960–2025: 8 358 139 den 31 december 1985.'),
  },
  {
    id: 'people_out_near_scene',
    label: tx('People out within a few minutes of the scene', 'Personer ute inom några minuter från mordplatsen'),
    value: 5000,
    status: 'guess',
    source: tx(
      'Claude’s rough guess, no source: people within about five minutes’ walk of Sveavägen/Tunnelgatan at 23:21 on a Friday who were not at home: outdoors, in bars and restaurants, leaving cinemas, at work.',
      'Claudes grova gissning, ingen källa: personer inom ungefär fem minuters gångavstånd från Sveavägen/Tunnelgatan kl. 23.21 en fredag som inte var hemma: utomhus, på barer och restauranger, på väg från biografer, på jobbet.',
    ),
  },
  {
    id: 'share_alone',
    label: tx('Share alone, or able to slip away alone', 'Andel ensamma, eller som kunde smita i väg ensamma'),
    value: 0.3,
    status: 'guess',
    source: tx(
      'Claude’s rough guess, no source: most people out on a Friday night are in company; this is the share who were alone, or could leave their company for a few minutes (to the toilet, for a smoke) without being missed.',
      'Claudes grova gissning, ingen källa: de flesta som är ute en fredagskväll är i sällskap; det här är andelen som var ensamma, eller kunde lämna sällskapet några minuter (till toaletten, för att röka) utan att saknas.',
    ),
  },
  {
    id: 'illegal_guns_sweden',
    label: tx('Illegal guns in Sweden', 'Illegala vapen i Sverige'),
    value: 30000,
    status: 'rough',
    source: tx(
      'SOU 1989:44, pp. 11, 72 and 195: “några tiotusental” (a few tens of thousands), the inquiry chair’s own estimate; the true number cannot be known. The number here is our reading of it [interpretation, check].',
      'SOU 1989:44, s. 11, 72 och 195: ”några tiotusental”, utredningsordförandens egen uppskattning; det verkliga antalet går inte att veta. Talet här är vår tolkning [tolkning, kontrollera].',
    ),
  },
  {
    id: 'illegal_handgun_share',
    label: tx('Share of illegal guns that were handguns', 'Andel av de illegala vapnen som var handeldvapen'),
    value: 0.3,
    status: 'guess',
    source: tx(
      'Claude’s guess, no source for 1986. SOU 1989:44 (pp. 17–18, 182): stolen guns were mostly hunting rifles. A 1995 police report (RPS, Illegala vapen): pistols and revolvers were the most common guns in crime.',
      'Claudes gissning, ingen källa för 1986. SOU 1989:44 (s. 17–18, 182): stulna vapen var mest jaktgevär. En polisrapport från 1995 (RPS, Illegala vapen): pistoler och revolvrar var de vanligaste vapnen vid brott.',
    ),
  },
  {
    id: 'licensed_handguns_sweden',
    label: tx('Licensed handguns in Sweden', 'Licensierade handeldvapen i Sverige'),
    value: 110000,
    status: 'rough',
    source: tx(
      'About 110,000 licensed pistols and revolvers in 2015, out of 1.9 million licensed guns (Swedish Prepper, 2015, unverified). No 1986 figure found; SOU 1989:44 (p. 163) gives none.',
      'Ungefär 110 000 licensierade pistoler och revolvrar 2015, av 1,9 miljoner licensierade vapen (Swedish Prepper, 2015, ej kontrollerat). Ingen siffra för 1986 hittad; SOU 1989:44 (s. 163) anger ingen.',
    ),
  },
  {
    id: 'crime_guns_borrowed',
    label: tx('Share of offenders’ guns that were borrowed', 'Andel av brottslingars vapen som var lånade'),
    value: 0.065,
    status: 'rough',
    source: tx(
      'BJS, Source and Use of Firearms Involved in Crimes: Survey of Prison Inmates, 2016 (2019), table 5: of prisoners who had a gun during their offence, 6.5% had rented or borrowed it from family or friends. US prisoners in 2016, not a lone killer in Sweden in 1986.',
      'BJS, Source and Use of Firearms Involved in Crimes: Survey of Prison Inmates, 2016 (2019), tabell 5: av fångar som hade ett vapen vid brottet hade 6,5 % hyrt eller lånat det av familj eller vänner. Amerikanska fångar 2016, inte en ensam gärningsman i Sverige 1986.',
    ),
  },
  {
    id: 'crime_guns_owned_unlicensed',
    label: tx('Share of offenders’ guns owned without buying them in a shop', 'Andel av brottslingars vapen som ägdes utan att ha köpts i butik'),
    value: 0.684,
    status: 'rough',
    source: tx(
      'Same survey, table 5: off the street or underground market 43.2%, theft 6.4%, bought or traded from family or friends 8.0%, a gift or bought for them 10.8%; 68.4% together. Left out: bought in a shop (the licensed route), found at the scene, brought by someone else, other.',
      'Samma undersökning, tabell 5: på gatan eller svarta marknaden 43,2 %, stöld 6,4 %, köpt eller bytt av familj eller vänner 8,0 %, en gåva eller köpt åt dem 10,8 %; 68,4 % tillsammans. Utelämnat: köpt i butik (den licensierade vägen), hittat på platsen, medtaget av någon annan, annat.',
    ),
  },
  {
    id: 'killer_hands_in_gun',
    label: tx('Probability the killer hands in the murder weapon for test-firing', 'Sannolikhet att gärningsmannen lämnar in mordvapnet för provskjutning'),
    value: 0.01,
    status: 'guess',
    source: tx('Your judgement: a killer would rarely hand in a gun he knew he had used.', 'Din bedömning: en gärningsman skulle sällan lämna in ett vapen han visste att han hade använt.'),
  },
  {
    id: 'suicide_if_guilty',
    label: tx('Probability a man like him kills himself in a given year, if guilty of the murder', 'Sannolikhet att en man som han tar sitt liv ett givet år, om skyldig till mordet'),
    value: 0.003,
    status: 'rough',
    source: tx(
      'About twice the innocent rate (0.0015). Swedish killers who live on after the first years die by suicide at roughly 350 per 100,000 a year (our estimate from Jokinen et al. 2009: 29 suicides among 167 offenders, 72% within 2 years). Much of that comes from alcohol and mental illness, not guilt: in Denmark the violent-offence odds ratio falls from 4.6 to 1.8 after adjusting for them (Webb et al. 2011).',
      'Ungefär dubbla risken för en oskyldig (0,0015). Svenska gärningsmän i mordfall som lever vidare efter de första åren tar sitt liv cirka 350 per 100 000 och år (vår uppskattning från Jokinen m.fl. 2009: 29 självmord bland 167 gärningsmän, 72 % inom 2 år). Mycket av det beror på alkohol och psykisk sjukdom, inte skuld: i Danmark sjunker oddskvoten för våldsbrott från 4,6 till 1,8 när man justerar för dem (Webb m.fl. 2011).',
    ),
  },
  {
    id: 'suicide_if_innocent',
    label: tx('Probability a man like him kills himself in a given year, if not guilty of the murder', 'Sannolikhet att en man som han tar sitt liv ett givet år, om inte skyldig till mordet'),
    value: 0.0015,
    status: 'rough',
    source: tx(
      'Swedish men aged 45–64: 32.4 suicides per 100,000 in 2008 (NASP, Karolinska Institutet). Times about 4–5 for a single man with money trouble, guns at home and nine years as a public murder suspect. Acquitted men in Denmark: odds ratio 2.25 (Webb et al. 2011).',
      'Svenska män 45–64 år: 32,4 självmord per 100 000 år 2008 (NASP, Karolinska institutet). Gånger cirka 4–5 för en ensamstående man med skulder, vapen hemma och nio år som offentligt misstänkt för mord. Frikända män i Danmark: oddskvot 2,25 (Webb m.fl. 2011).',
    ),
  },
  {
    id: 'suicide_at_door_if_guilty',
    label: tx('Probability he does it while police are at the door, if guilty', 'Sannolikhet att han gör det medan polisen står vid dörren, om skyldig'),
    value: 0.02,
    status: 'guess',
    source: tx(
      'Your judgement (December 2026): the same as if not guilty. His brother says a letter with his burial wishes arrived on 11 or 12 August, before the police came (IVA 16644-D), so he had decided before the knock, and the police at the door tell us little. Was 0.05, on the view that he had no reason to expect police.',
      'Din bedömning (december 2026): samma som om inte skyldig. Hans bror säger att ett brev med önskemål om begravningen kom den 11 eller 12 augusti, innan polisen kom (IVA 16644-D), så han hade bestämt sig före knackningen, och polisen vid dörren säger lite. Var 0,05, utifrån att han inte hade anledning att vänta sig polisen.',
    ),
  },
  {
    id: 'suicide_at_door_if_innocent',
    label: tx('Probability he does it while police are at the door, if not guilty', 'Sannolikhet att han gör det medan polisen står vid dörren, om inte skyldig'),
    value: 0.02,
    status: 'guess',
    source: tx(
      'Our guess for a man who dies by suicide that year: the share who do it during a police visit, given a crisis that someone reports. Toronto police got about 1,400 calls a year about suicidal behaviour and about 15% ended in a suicide (Psychiatric Services, 2005), but most were found dead; few acted while police were at the door. No Swedish figure found.',
      'Vår gissning för en man som tar sitt liv det året: andelen som gör det under ett polisbesök, efter en kris som någon anmäler. Polisen i Toronto fick cirka 1 400 samtal per år om självmordsbeteende och cirka 15 % slutade i självmord (Psychiatric Services, 2005), men de flesta hittades döda; få gjorde det medan polisen stod vid dörren. Ingen svensk siffra hittad.',
    ),
  },
  {
    id: 'leader_attacks',
    label: tx(
      'Attacks like Palme’s since 1900: Western democracy, on foot in public, little or no guard, a gun',
      'Attacker som den mot Palme sedan 1900: västerländsk demokrati, till fots på allmän plats, lite eller inget skydd, skjutvapen',
    ),
    value: 26,
    status: 'sourced',
    source: tx(
      'Counted from our list of 123 attacks on well-known people since 1900 (docs/research/assassinations/cases.csv; write-up “Lone gunman or plot”). Attacks actually carried out; coups, wars and foiled plots left out; celebrities left out; Palme left out. Western democracy means Europe, North America or Australia, democratic at the time.',
      'Räknat ur vår lista över 123 attacker mot välkända personer sedan 1900 (docs/research/assassinations/cases.csv; utredningen ”Ensam gärningsman eller konspiration”). Attacker som faktiskt genomfördes; kupper, krig och avslöjade planer utelämnade; kändisar utelämnade; Palme utelämnad. Västerländsk demokrati betyder Europa, Nordamerika eller Australien, demokratiskt vid tillfället.',
    ),
  },
  {
    id: 'leader_attacks_plots',
    label: tx('Of those, plots (more than one person behind it)', 'Av dem, konspirationer (fler än en person bakom)'),
    value: 6,
    status: 'sourced',
    source: tx(
      'Erzberger 1921 (Organisation Consul), Field Marshal Wilson 1922 and O’Higgins 1927 (the IRA), Malcolm X 1965 (Nation of Islam members), Cools 1991 (hired killers), and John Paul II 1981 (Ağca, likely with helpers; disputed). Disputed the other way: Martin Luther King, Robert Kennedy, George I of Greece, Ritavuori, Dutschke and Charlie Kirk, all officially lone. Reading every disputed case as a plot gives 12; reading John Paul II as lone gives 5.',
      'Erzberger 1921 (Organisation Consul), fältmarskalk Wilson 1922 och O’Higgins 1927 (IRA), Malcolm X 1965 (medlemmar i Nation of Islam), Cools 1991 (inhyrda mördare) och Johannes Paulus II 1981 (Ağca, troligen med medhjälpare; omstritt). Omstridda åt andra hållet: Martin Luther King, Robert Kennedy, Georg I av Grekland, Ritavuori, Dutschke och Charlie Kirk, alla officiellt ensamma. Räknas alla omstridda fall som konspirationer blir det 12; räknas Johannes Paulus II som ensam blir det 5.',
    ),
  },
  {
    id: 'leader_attacks_handgun',
    label: tx('Of the attacks like Palme’s, those with a handgun at close range', 'Av attackerna som den mot Palme, de med ett handeldvapen på nära håll'),
    value: 22,
    status: 'rough',
    source: tx(
      'Claude’s classification from memory of the 26 attacks like Palme’s in the case list (check; the list does not record the kind of gun yet). Handgun at close range: McKinley, Canalejas, T. Roosevelt, George I, Jaurès, Eisner, Erzberger, Ritavuori, Wilson, Narutowicz, O’Higgins, Doumer, F. D. Roosevelt, R. Kennedy, Dutschke, Wallace, John Paul II, Schäuble, Cools, Fortuyn, Giffords, Fico. Not: Martin Luther King and Charlie Kirk (rifles from a distance), Malcolm X (a shotgun first, then pistols), Jo Cox (a modified rifle). Counted over all the attacks, not only the plots (5 of the 6 plots were handguns). A revolver leaves no cartridge cases, which a professional might prefer; not counted.',
      'Claudes klassning ur minnet av de 26 attackerna som liknar den mot Palme i fallistan (kontrollera; listan anger ännu inte vapentyp). Handeldvapen på nära håll: McKinley, Canalejas, T. Roosevelt, Georg I, Jaurès, Eisner, Erzberger, Ritavuori, Wilson, Narutowicz, O’Higgins, Doumer, F. D. Roosevelt, R. Kennedy, Dutschke, Wallace, Johannes Paulus II, Schäuble, Cools, Fortuyn, Giffords, Fico. Inte: Martin Luther King och Charlie Kirk (gevär på avstånd), Malcolm X (först ett hagelgevär, sedan pistoler), Jo Cox (ett ombyggt gevär). Räknat över alla attacker, inte bara konspirationerna (5 av de 6 konspirationerna var med handeldvapen). En revolver lämnar inga hylsor, vilket en yrkesmördare kan föredra; inte medräknat.',
    ),
  },
  {
    id: 'illegal_share_killings',
    label: tx('Share of guns used in killings in Stockholm that were illegal', 'Andel av vapnen vid dödligt våld i Stockholm som var illegala'),
    value: 0.29,
    status: 'sourced',
    source: tx(
      'SOU 1989:44, p. 330: of the guns used in fatal violence in Stockholm 1970–1987, 29–53% were illegal, probably an underestimate. The low end is used. Counted only for plots: a planned killing picks its gun, while a lone killer acting on impulse uses the gun he already has. At the high end, Andersson’s share as the gunman in a plot is smaller still.',
      'SOU 1989:44, s. 330: av vapnen som användes vid dödligt våld i Stockholm 1970–1987 var 29–53 % illegala, troligen en underskattning. Den lägre siffran används. Räknas bara för konspirationer: en planerad mördare väljer sitt vapen, medan en ensam gärningsman som handlar på impuls använder vapnet han redan har. Vid den högre siffran blir Anderssons andel som skytt i en konspiration ännu mindre.',
    ),
  },
  {
    id: 'range_quit_timing',
    label: tx('Probability an innocent male quits the range within a month or two of the murder', 'Sannolikhet att en oskyldig slutar på skjutbanan inom en månad eller två efter mordet'),
    value: 0.025,
    status: 'rough',
    source: tx('Handover §6 item 5: 2–3%; pessimistic 5%.', 'Överlämningen §6 punkt 5: 2–3 %; pessimistiskt 5 %.'),
  },
  {
    id: 'board_claim_true',
    label: tx('Probability the reports of his board-meeting absence are right', 'Sannolikhet att uppgifterna om hans frånvaro från styrelsemötena stämmer'),
    value: 0.5,
    status: 'guess',
    source: tx(
      'Placeholder set by Claude, no source. Two second-hand sources (wpu.nu’s timeline, “IVA andrahandsuppgift”, and a Flashback post) whose police document is not released. The club’s minutes would settle it (issue #8).',
      'Platshållare satt av Claude, ingen källa. Två andrahandskällor (wpu.nu:s tidslinje, ”IVA andrahandsuppgift”, och ett inlägg på Flashback) vars polishandling inte är utlämnad. Klubbens protokoll skulle avgöra det (ärende #8).',
    ),
  },
  {
    id: 'board_absence_if_guilty',
    label: tx('Probability a guilty Andersson stays away from the board after the murder', 'Sannolikhet att en skyldig Andersson håller sig borta från styrelsen efter mordet'),
    value: 1,
    status: 'guess',
    source: tx(
      'No data. Set to the most it can be, as quitting the range was: a killer might well keep going to meetings, so the true value is likely lower.',
      'Inga data. Satt till det högsta möjliga, som för att sluta skjuta: en gärningsman kan mycket väl fortsätta gå på möten, så det verkliga värdet är troligen lägre.',
    ),
  },
  {
    id: 'board_meetings_per_year',
    label: tx('Board meetings of his shooting club per year', 'Styrelsemöten i hans skytteklubb per år'),
    value: 11,
    status: 'check',
    source: tx(
      'Flashback post, 11 Jan 2023: no meeting is held in February, which suggests monthly otherwise. No count in any source; the club’s minutes would give it (issue #8).',
      'Inlägg på Flashback, 11 jan 2023: inget möte hålls i februari, vilket tyder på månadsvis i övrigt. Inget antal i någon källa; klubbens protokoll skulle ge det (ärende #8).',
    ),
  },
  {
    id: 'board_years',
    label: tx('Years he sat on the board', 'År han satt i styrelsen'),
    value: 11,
    status: 'check',
    source: tx('Flashback post, 11 Jan 2023: on the board 1982–1992. No document cited (issue #8).', 'Inlägg på Flashback, 11 jan 2023: i styrelsen 1982–1992. Ingen handling anges (ärende #8).'),
  },
  {
    id: 'unfound_if_guilty',
    label: tx('Probability a guilty Andersson’s gun is never found', 'Sannolikhet att en skyldig Anderssons vapen aldrig hittas'),
    value: 0.95,
    status: 'guess',
    source: tx(
      'Claude’s guess, no source. A killer who kept the murder weapon from the police would hide it or get rid of it (in water, say), not sell it on where it could be seized and traced to him.',
      'Claudes gissning, ingen källa. En gärningsman som höll mordvapnet borta från polisen skulle gömma det eller göra sig av med det (i vatten, till exempel), inte sälja det vidare där det kunde tas i beslag och spåras till honom.',
    ),
  },
  {
    id: 'gun_leaves_circulation',
    label: tx('Share of guns sold on that leave circulation (abroad, dumped, kept in a drawer)', 'Andel sålda vapen som lämnar omlopp (utomlands, dumpade, kvar i en låda)'),
    value: 0.5,
    status: 'guess',
    source: tx(
      'Claude’s guess, no source. A gun sold to a stranger may be taken abroad (Andersson thought the buyer might be from southern Europe), thrown away or kept unused at home, and then it is never seized. Nothing found measures this share; it decides most of the result.',
      'Claudes gissning, ingen källa. Ett vapen som säljs till en okänd kan tas utomlands (Andersson trodde att köparen kunde vara från Sydeuropa), slängas eller ligga oanvänt hemma, och då tas det aldrig i beslag. Inget som hittats mäter den här andelen; den avgör det mesta av resultatet.',
    ),
  },
  {
    id: 'gun_years_unfound',
    label: tx('Years since he says he sold the gun', 'År sedan han säger att han sålde vapnet'),
    value: 34,
    unit: 'years',
    status: 'sourced',
    source: tx(
      'He said he sold it in summer or autumn 1992 (SOU 1999:88, pp. 253–258); it had not been found by 2026.',
      'Han sa att han sålde det sommaren eller hösten 1992 (SOU 1999:88, s. 253–258); det hade inte hittats 2026.',
    ),
  },
  {
    id: 'guns_seized_per_year',
    label: tx('Guns seized by the Swedish police a year', 'Vapen som svensk polis tar i beslag per år'),
    value: 2000,
    unit: 'guns',
    status: 'sourced',
    source: tx(
      'Riksrevisionen, RiR 2026:16, section 1.1: “Polismyndigheten har beslagtagit cirka 2 000 skjutvapen per år under åren 2022–2025.” Not all of them in criminal circles. Customs seize far fewer, mostly gun parts. Recent years only: no count for the 1990s was found (SOU 1998:44 may have one).',
      'Riksrevisionen, RiR 2026:16, avsnitt 1.1: ”Polismyndigheten har beslagtagit cirka 2 000 skjutvapen per år under åren 2022–2025.” Inte alla i kriminella miljöer. Tullverket tar betydligt färre, mest vapendelar. Bara senare år: inget antal för 1990-talet hittades (SOU 1998:44 kan ha ett).',
    ),
  },
  {
    id: 'seized_share_shooting',
    label: tx('Share of seized guns linked to a shooting', 'Andel av de beslagtagna vapnen som kopplas till en skjutning'),
    value: 0.25,
    status: 'sourced',
    source: tx(
      'Riksrevisionen, RiR 2026:16, section 1.1: about a quarter of the guns seized in 2021 could be linked to a shooting. Used as the share that were criminals’ guns; that is narrower than all criminals’ guns, so the seizure rate comes out low, in Andersson’s favour.',
      'Riksrevisionen, RiR 2026:16, avsnitt 1.1: ungefär en fjärdedel av vapnen som togs i beslag 2021 kunde kopplas till en skjutning. Används som andelen som var kriminellas vapen; det är snävare än alla kriminellas vapen, så beslagstakten blir låg, till Anderssons fördel.',
    ),
  },
  {
    id: 'criminal_guns_sweden_now',
    label: tx('Illegal guns in Sweden now', 'Illegala vapen i Sverige nu'),
    value: 5000,
    unit: 'guns',
    status: 'rough',
    source: tx(
      'Riksrevisionen, RiR 2026:16, section 1.1: the police and Customs estimate at least about 3,000–5,000 illegal guns in Sweden; the true number is unknown. The high end is used, which makes the seizure rate lower, in Andersson’s favour. A modern estimate, paired with the modern seizures; not the 1986 count of illegal guns used elsewhere, which also holds guns forgotten in estates.',
      'Riksrevisionen, RiR 2026:16, avsnitt 1.1: polisen och Tullverket uppskattar att åtminstone cirka 3 000–5 000 illegala skjutvapen finns i Sverige; det verkliga antalet är okänt. Den högre siffran används, vilket gör beslagstakten lägre, till Anderssons fördel. En nutida uppskattning, ihop med de nutida beslagen; inte 1986 års antal illegala vapen som används på andra ställen, som också räknar vapen som glömts kvar i dödsbon.',
    ),
  },
  {
    id: 'height_witness_mean_error',
    label: tx('Witness average miss, height', 'Vittnenas snittfel, längd'),
    value: 6,
    unit: 'cm',
    status: 'rough',
    source: tx(
      'Crowds guessing people’s heights from photos are off by about 6.3 cm on average, even after averaging many guesses (Dutta et al., arXiv 2009.07828). A single witness at night, under stress, likely does worse, so this is on the low side. Tall people tend to be underestimated and short people overestimated (Flin & Shepherd 1986, in Meissner, Sporer & Schooler 2007). As a bell curve, the SD is this × √(π/2).',
      'Folk som gissar längd utifrån foton har i snitt omkring 6,3 cm fel, även när många gissningar slås ihop (Dutta m.fl., arXiv 2009.07828). Ett enskilt vittne en mörk kväll, under stress, har troligen mer fel, så det här är i underkant. Långa personer underskattas ofta och korta överskattas (Flin & Shepherd 1986, i Meissner, Sporer & Schooler 2007). Som klockkurva är SD detta × √(π/2).',
    ),
  },
  {
    id: 'height_witness_disagreement_sd',
    label: tx('Witness disagreement, height (SD)', 'Vittnenas oenighet, längd (SD)'),
    value: Math.round(sampleSd(WITNESS_HEIGHTS.map(heightCentre)) * 100) / 100,
    unit: 'cm',
    status: 'sourced',
    source: tx(
      'The SD of what the six witnesses said (a range: its middle), from their statements on wpu.nu. This is the part of each witness’s error that is their own; the rest they share.',
      'SD för vad de sex vittnena sa (ett spann: dess mitt), från deras förhör på wpu.nu. Det är den del av varje vittnes fel som är deras egen; resten delar de.',
    ),
  },
  {
    id: 'andersson_height_cm',
    label: tx('Andersson’s height', 'Anderssons längd'),
    value: 185,
    unit: 'cm',
    status: 'sourced',
    source: tx(
      'His own statements to the police (IVA 16636-C, 1994; IVA 16636-D, 1995); SOU 1999:88, p. 254: “omkring 185 cm”. The wpu.nu biography says 186, with no source.',
      'Hans egna uppgifter till polisen (IVA 16636-C, 1994; IVA 16636-D, 1995); SOU 1999:88, s. 254: ”omkring 185 cm”. Biografin på wpu.nu säger 186, utan källa.',
    ),
  },
  {
    id: 'engstrom_height_cm',
    label: tx('Engström’s height', 'Engströms längd'),
    value: 182,
    unit: 'cm',
    status: 'sourced',
    source: tx('Handover §7 (interrogation transcript).', 'Överlämningen §7 (förhörsprotokoll).'),
  },
  {
    id: 'pettersson_height_cm',
    label: tx('Pettersson’s height', 'Petterssons längd'),
    value: NaN,
    unit: 'cm',
    status: 'needed',
    source: tx(
      'Not found. Until it is, his height counts as a given male’s (factor 1). One witness, Göte Forsgren, put him at about 185 cm (1989).',
      'Hittades inte. Tills den hittas räknas hans längd som en given mans (faktor 1). Ett vittne, Göte Forsgren, uppskattade honom till omkring 185 cm (1989).',
    ),
  },
  {
    id: 'andersson_wore_coat',
    label: tx(
      'Probability Andersson wore a long coat (rather than a padded jacket) that night, if he did it',
      'Sannolikhet att Andersson bar lång rock (snarare än vadderad jacka) den kvällen, om han gjorde det',
    ),
    value: 0.8,
    status: 'needed',
    source: tx(
      'No record of what he wore that night has been found yet, so set to the same as for any male out that night. Weak hint: he is said to have owned both a coat and a jacket (handover §6 item 7, a YouTube claim).',
      'Inga uppgifter om vad han bar den kvällen har hittats än, så satt till samma som för vilken man som helst ute den kvällen. Svagt tecken: han sägs ha ägt både rock och jacka (överlämningen §6 punkt 7, ett påstående på YouTube).',
    ),
  },
  {
    id: 'engstrom_wore_coat',
    label: tx(
      'Probability Engström wore a long coat (rather than a padded jacket) that night, if he did it',
      'Sannolikhet att Engström bar lång rock (snarare än vadderad jacka) den kvällen, om han gjorde det',
    ),
    value: 0.95,
    status: 'rough',
    source: tx(
      'He wore a long dark coat that night by his own account to the police, twice: a buttoned black winter coat to below the knees (telephone interview 10 March 1986, E63-00-A, https://wpu.nu/wiki/Uppslag:E63-00-A) and an unbelted dark coat over a scarf (interview 25 April 1986, E63-00-C, https://wpu.nu/wiki/Uppslag:E63-00-C). His ex-wife says the same, a dark overcoat (2017, E63-07, https://wpu.nu/wiki/Uppslag:E63-07). One account differs: a Skandia guard remembered a duffel-type jacket, with a caveat about her memory (EA9982-04, https://wpu.nu/wiki/Uppslag:EA9982-04). Hence near, not at, 1.',
      'Han bar en lång mörk rock den kvällen enligt sina egna uppgifter till polisen, två gånger: en knäppt svart vinterrock till nedanför knäna (telefonförhör 10 mars 1986, E63-00-A, https://wpu.nu/wiki/Uppslag:E63-00-A) och en oknäppt mörk rock över en halsduk (förhör 25 april 1986, E63-00-C, https://wpu.nu/wiki/Uppslag:E63-00-C). Hans före detta fru säger detsamma, en mörk överrock (2017, E63-07, https://wpu.nu/wiki/Uppslag:E63-07). En uppgift avviker: en väktare på Skandia mindes en duffelliknande jacka, med reservation för sitt minne (EA9982-04, https://wpu.nu/wiki/Uppslag:EA9982-04). Därför nära, men inte, 1.',
    ),
  },
  {
    id: 'pettersson_wore_coat',
    label: tx(
      'Probability Pettersson wore a long coat (rather than a padded jacket) that night, if he did it',
      'Sannolikhet att Pettersson bar lång rock (snarare än vadderad jacka) den kvällen, om han gjorde det',
    ),
    value: 0.4,
    status: 'rough',
    source: tx(
      'Ulf Spinnars told the police that when Pettersson left that evening he wore, possibly, a military-green Fjällräven-type jacket ending a few inches above the knee (interview 17 December 1988, KD10406-00-E, listed on https://wpu.nu/wiki/Christer_Pettersson). One witness, two years after, and unsure; so below the base rate, not near 0. Weak hint the same way: he is said to have worn only jackets (handover §8).',
      'Ulf Spinnars berättade för polisen att Pettersson när han gick den kvällen eventuellt bar en militärgrön jacka av Fjällräven-typ som slutade någon decimeter ovanför knäna (förhör 17 december 1988, KD10406-00-E, listat på https://wpu.nu/wiki/Christer_Pettersson). Ett vittne, två år efteråt, och osäkert; därför under basnivån, inte nära 0. Svagt tecken åt samma håll: han sägs bara ha burit jackor (överlämningen §8).',
    ),
  },
  {
    id: 'age_witness_mean_error',
    label: tx('Witness average miss, age', 'Vittnenas snittfel, ålder'),
    value: 4.78,
    unit: 'years',
    status: 'sourced',
    source: tx(
      'Thorley et al. (2018, Psychology, Crime & Law 24:10), an archival study of 546 victims’ estimates of stranger offenders’ ages: off by 4.78 years on average. As a bell curve, the SD is this × √(π/2) (the same uncertainty, other unit; the age calculation shows it). Every witness, “about 40” or “35–45”, is counted as one number (a range: its middle) with this uncertainty, once. The same for every witness until we know how close each one was.',
      'Thorley m.fl. (2018, Psychology, Crime & Law 24:10), en arkivstudie av 546 brottsoffers bedömningar av okända gärningsmäns ålder: i snitt 4,78 år fel. Som klockkurva är SD detta × √(π/2) (samma osäkerhet, annan enhet; åldersberäkningen visar den). Varje vittne, ”cirka 40” eller ”35–45”, räknas som ett tal (ett spann: dess mitt) med den här osäkerheten, en gång. Samma för alla vittnen tills vi vet hur nära var och en var.',
    ),
  },
  {
    id: 'age_witness_disagreement_sd',
    label: tx('Witness disagreement, age (SD)', 'Vittnenas oenighet, ålder (SD)'),
    value: Math.round(sampleSd(WITNESS_AGES.map(witnessCentre)) * 100) / 100,
    unit: 'years',
    status: 'check',
    source: tx(
      'The SD of what the witnesses said (a range: its middle). This is the part of each witness’s error that is their own; the rest of the uncertainty they share. Rounding to “about 40” hides some disagreement, so this may be too low, which makes the result more cautious, not less.',
      'SD för vad vittnena sa (ett spann: dess mitt). Det är den del av varje vittnes fel som är deras egen; resten av osäkerheten delar de. Avrundning till ”cirka 40” döljer en del oenighet, så det här kan vara för lågt, vilket gör resultatet mer försiktigt, inte mindre.',
    ),
  },
  {
    id: 'andersson_looked_age_photo',
    label: tx('How old Andersson looked in his 1982 passport photo', 'Hur gammal Andersson såg ut på sitt passfoto från 1982'),
    value: 34,
    unit: 'years',
    status: 'guess',
    source: tx(
      'Judged by eye from his 1982 passport photo (wpu.nu); he was 29 or 30 then. The witnesses judged how old the gunman looked, so this, plus the time from mid-1982 to the murder, is what is compared with them, not his real age (33 or 34). Later: have several people (with the journalist, on the street) or several AI age estimators judge the photo, and use their mean.',
      'Bedömt med ögat från hans passfoto från 1982 (wpu.nu); han var då 29 eller 30. Vittnena bedömde hur gammal gärningsmannen såg ut, så det här, plus tiden från mitten av 1982 till mordet, är det som jämförs med dem, inte hans verkliga ålder (33 eller 34). Senare: låt flera personer (med journalisten, på gatan) eller flera AI-verktyg för åldersbedömning bedöma fotot, och använd deras medelvärde.',
    ),
  },
  {
    id: 'engstrom_age',
    label: tx('Engström’s age', 'Engströms ålder'),
    value: 52,
    unit: 'years',
    status: 'sourced',
    source: tx('Born 26 February 1934 (estate inventory).', 'Född 26 februari 1934 (bouppteckning).'),
  },
  {
    id: 'pettersson_age',
    label: tx('Pettersson’s age', 'Petterssons ålder'),
    value: 38,
    unit: 'years',
    status: 'sourced',
    source: tx('Born 23 April 1947 (Stockholms tingsrätt, DB 334).', 'Född 23 april 1947 (Stockholms tingsrätt, DB 334).'),
  },
]

export const HYPOTHESIS_NAME: Record<string, Text> = {
  andersson_alone: tx('Andersson shot him', 'Andersson sköt honom'),
  pettersson_alone: tx('Pettersson alone', 'Pettersson ensam'),
  engstrom_alone: tx('Engström alone', 'Engström ensam'),
  other_local_owner: tx('Another licensed .357 owner', 'Annan licensierad .357-ägare'),
  illegal_357_holder: tx('Someone with an illegal .357', 'Någon med en illegal .357'),
  someone_else_lone: tx('Someone else, alone', 'Någon annan, ensam'),
  andersson_hired: tx('Andersson, hired (plot)', 'Andersson, inhyrd (konspiration)'),
  other_plot: tx('Unknown assassin (plot)', 'Okänd lönnmördare (konspiration)'),
}

export const HYPOTHESIS_SHORT: Record<string, Text> = {
  andersson_alone: 'Andersson',
  pettersson_alone: 'Pettersson',
  engstrom_alone: 'Engström',
  other_local_owner: tx('Other owner', 'Annan ägare'),
  illegal_357_holder: tx('Illegal .357', 'Illegal .357'),
  someone_else_lone: tx('Someone else', 'Någon annan'),
  andersson_hired: tx('Andersson as a hired gunman', 'Andersson som inhyrd skytt'),
  other_plot: tx('An unknown assassin', 'En okänd lönnmördare'),
}

export const BRANCH_NAME: Record<string, Text> = {
  lone: tx('Lone gunman', 'Ensam gärningsman'),
  plot: tx('Plot', 'Konspiration'),
}

export const SUSPECT_NAME: Record<string, string> = {
  andersson: 'Christer Andersson',
  engstrom: 'Stig Engström',
  pettersson: 'Christer Pettersson',
}

/** Short titles for trees and compact lists. Items not listed use their title. */
/** One short line per item for the tree boxes. */
export const ITEM_SUMMARY: Record<string, Text> = {
  pool: tx('Starting point: he is one of all the men who could have crossed the Palmes’ path that evening.', 'Utgångsläge: han är en av alla män som kan ha korsat makarna Palmes väg den kvällen.'),
  e_presence: tx('Starting point: he is one of the men who were outdoors near the scene at the time.', 'Utgångsläge: han är en av de män som var ute nära mordplatsen vid tidpunkten.'),
  age: tx('Witnesses estimated the gunman’s age.', 'Vittnen bedömde gärningsmannens ålder.'),
  height: tx('Witnesses estimated the killer’s height.', 'Vittnena bedömde gärningsmannens längd.'),
  clothing: tx('Most witnesses saw a dark coat; Lisbeth Palme saw a padded jacket.', 'De flesta vittnen såg en mörk rock; Lisbeth Palme såg en täckjacka.'),
  weapon_type: tx('The bullets were fired from a .357 Magnum revolver.', 'Kulorna avfyrades med en .357 Magnum-revolver.'),
  a_untested_gun: tx('Andersson’s .357 was never test-fired.', 'Anderssons .357 provsköts aldrig.'),
  a_gun_unfound: tx('Andersson says he sold his .357 in 1992. It has never been found.', 'Andersson säger att han sålde sin .357 1992. Den har aldrig hittats.'),
  a_range_quit: tx('Andersson stopped going to the shooting range around the time of the murder.', 'Andersson slutade gå till skjutbanan runt tiden för mordet.'),
  a_board_absence: tx(
    'Andersson reportedly stopped attending his shooting club’s board meetings right after the murder, for the rest of 1986.',
    'Andersson slutade enligt uppgift gå på skytteklubbens styrelsemöten direkt efter mordet, resten av 1986.',
  ),
  a_suicide: tx('Andersson killed himself in 2008 during a police welfare check.', 'Andersson tog sitt liv 2008 under ett polisbesök för att kontrollera hur han mådde.'),
  no_alibi: tx('The killer had no alibi. None of the suspects has a confirmed one.', 'Gärningsmannen hade inget alibi. Ingen av de misstänkta har ett bekräftat.'),
  a_ammo: tx(
    'The bullets were a rare type, .357 Metal Piercing. Andersson’s club bought a box around 1983–84; lead tests show that box was from another melt.',
    'Kulorna var en ovanlig typ, .357 Metal Piercing. Anderssons klubb köpte en ask omkring 1983–84; blyanalyser visar att den asken kom från en annan smälta.',
  ),
}

/** One sentence per tree box: what the evidence means for this suspect. */
export const ITEM_ARGUMENT: Record<string, Record<string, Text>> = {
  no_alibi: {
    andersson: tx('Home with flu, unconfirmed; contradictions found.', 'Hemma med influensa, obekräftat; motsägelser funna.'),
    pettersson: tx('“Around town”, unconfirmed.', '”Runt stan”, obekräftat.'),
    engstrom: tx('Admits he was at the scene.', 'Medger att han var på platsen.'),
  },
  age: {
    andersson: tx(
      'Witnesses’ estimate of the gunman’s age, against how old he looked in 1982 plus the years since.',
      'Vittnenas bedömning av gärningsmannens ålder, mot hur gammal han såg ut 1982 plus åren sedan dess.',
    ),
    engstrom: tx('Witnesses’ estimate of the gunman’s age, against his age at the murder.', 'Vittnenas bedömning av gärningsmannens ålder, mot hans ålder vid mordet.'),
    pettersson: tx('Witnesses’ estimate of the gunman’s age, against his age at the murder.', 'Vittnenas bedömning av gärningsmannens ålder, mot hans ålder vid mordet.'),
  },
  height: {
    andersson: tx('Witnesses’ estimate of the killer’s height, against his own stated height.', 'Vittnenas bedömning av gärningsmannens längd, mot hans egen uppgivna längd.'),
    engstrom: tx('Witnesses’ estimate of the killer’s height, against his own stated height.', 'Vittnenas bedömning av gärningsmannens längd, mot hans egen uppgivna längd.'),
    pettersson: tx('His height is not known, so he counts as any other man.', 'Hans längd är okänd, så han räknas som vilken annan man som helst.'),
  },
  clothing: {
    andersson: tx('Most witnesses saw a dark coat. What he wore that night is not known yet.', 'De flesta vittnen såg en mörk rock. Vad han bar den kvällen är inte känt än.'),
    engstrom: tx('Most witnesses saw a dark coat. What he wore that night is not known yet.', 'De flesta vittnen såg en mörk rock. Vad han bar den kvällen är inte känt än.'),
    pettersson: tx('Most witnesses saw a dark coat. What he wore that night is not known yet.', 'De flesta vittnen såg en mörk rock. Vad han bar den kvällen är inte känt än.'),
  },
  weapon_type: {
    andersson: tx('The bullets were fired from a .357 Magnum revolver. He owned one.', 'Kulorna avfyrades med en .357 Magnum-revolver. Han ägde en.'),
    engstrom: tx('The bullets were fired from a .357 Magnum revolver. He had no licence for one.', 'Kulorna avfyrades med en .357 Magnum-revolver. Han hade ingen licens för en sådan.'),
    pettersson: tx(
      'The bullets came from a .357 Magnum. He had no licence, so only an illegal or borrowed one.',
      'Kulorna kom från en .357 Magnum. Han hade ingen licens, så bara en illegal eller lånad.',
    ),
  },
  a_untested_gun: {
    andersson: tx('His .357 was never test-fired.', 'Hans .357 provsköts aldrig.'),
    engstrom: tx('Andersson’s .357 was never test-fired. That points to Andersson, not to him.', 'Anderssons .357 provsköts aldrig. Det pekar mot Andersson, inte mot honom.'),
    pettersson: tx('Andersson’s .357 was never test-fired. That points to Andersson, not to him.', 'Anderssons .357 provsköts aldrig. Det pekar mot Andersson, inte mot honom.'),
  },
  a_gun_unfound: {
    andersson: tx(
      'He says he sold his .357 to a stranger in 1992. Had it reached criminals in Sweden, it would most likely have been seized and traced to him by now.',
      'Han säger att han sålde sin .357 till en okänd 1992. Hade den hamnat hos kriminella i Sverige hade den troligen tagits i beslag och spårats till honom vid det här laget.',
    ),
    engstrom: tx(
      'Andersson’s .357, which he says he sold in 1992, has never been found. That points to Andersson, not to him.',
      'Anderssons .357, som han säger att han sålde 1992, har aldrig hittats. Det pekar mot Andersson, inte mot honom.',
    ),
    pettersson: tx(
      'Andersson’s .357, which he says he sold in 1992, has never been found. That points to Andersson, not to him.',
      'Anderssons .357, som han säger att han sålde 1992, har aldrig hittats. Det pekar mot Andersson, inte mot honom.',
    ),
  },
  a_range_quit: {
    andersson: tx('He stopped going to the shooting range around the time of the murder.', 'Han slutade gå till skjutbanan runt tiden för mordet.'),
    engstrom: tx(
      'Andersson stopped going to the shooting range around the time of the murder. That points to Andersson, not to him.',
      'Andersson slutade gå till skjutbanan runt tiden för mordet. Det pekar mot Andersson, inte mot honom.',
    ),
    pettersson: tx(
      'Andersson stopped going to the shooting range around the time of the murder. That points to Andersson, not to him.',
      'Andersson slutade gå till skjutbanan runt tiden för mordet. Det pekar mot Andersson, inte mot honom.',
    ),
  },
  a_board_absence: {
    andersson: tx(
      'He reportedly never missed his shooting club’s board meetings, then skipped them from the murder to the end of 1986.',
      'Han missade enligt uppgift aldrig skytteklubbens styrelsemöten, men uteblev från mordet till slutet av 1986.',
    ),
    engstrom: tx(
      'Andersson reportedly stopped attending his shooting club’s board meetings right after the murder. That points to Andersson, not to him.',
      'Andersson slutade enligt uppgift gå på skytteklubbens styrelsemöten direkt efter mordet. Det pekar mot Andersson, inte mot honom.',
    ),
    pettersson: tx(
      'Andersson reportedly stopped attending his shooting club’s board meetings right after the murder. That points to Andersson, not to him.',
      'Andersson slutade enligt uppgift gå på skytteklubbens styrelsemöten direkt efter mordet. Det pekar mot Andersson, inte mot honom.',
    ),
  },
  a_ammo: {
    andersson: tx(
      'The bullets were rare .357 Metal Piercing. His club’s box, bought around 1983–84, was from another melt.',
      'Kulorna var ovanliga .357 Metal Piercing. Hans klubbs ask, köpt omkring 1983–84, kom från en annan smälta.',
    ),
  },
  a_suicide: {
    andersson: tx(
      'He killed himself in 2008 after someone called 112 fearing he was already dead. He had been a public suspect since 1999.',
      'Han tog sitt liv 2008 efter att någon ringt 112 i tron att han redan var död. Han hade varit offentligt misstänkt sedan 1999.',
    ),
  },
}

export const ITEM_SHORT: Record<string, Text> = {
  pool: tx('Pool', 'Urval'),
  no_alibi: tx('No alibi', 'Inget alibi'),
  plot_base_rate: tx('Plots among attacks like Palme’s', 'Konspirationer bland attacker som den mot Palme'),
  age: tx('Age', 'Ålder'),
  height: tx('Height', 'Längd'),
  clothing: tx('Clothing', 'Klädsel'),
  motive: tx('Motive', 'Motiv'),
  weapon_type: tx('Weapon type', 'Vapentyp'),
  a_untested_gun: tx('Untested gun', 'Oprovskjutet vapen'),
  a_gun_unfound: tx('Gun never found', 'Vapnet aldrig hittat'),
  a_range_quit: tx('Quit the range', 'Slutade skjuta'),
  a_board_absence: tx('Board meetings', 'Styrelsemöten'),
  a_glasses: tx('Glasses', 'Glasögon'),
  grand_man: tx('The man at the Grand', 'Mannen vid Grand'),
  a_ammo: tx('Ammunition', 'Ammunition'),
  a_suicide: tx('Suicide', 'Självmord'),
  a_lived_nearby: tx('Lived nearby', 'Bodde nära'),
  e_presence: tx('At the scene', 'På platsen'),
  e_gun: tx('Gun', 'Vapen'),
  p_presence: tx('In town', 'I stan'),
  p_gun: tx('Gun', 'Vapen'),
  x_cinema_same_evening: tx('Cinema decided that evening', 'Bion bestämd samma kväll'),
  x_no_group_known: tx('No group known', 'Ingen grupp känd'),
  x_walkie_talkies: tx('Walkie-talkies', 'Walkie-talkies'),
}

export const ITEM_SV: Record<string, ItemSv> = {
  plot_base_rate: {
    title: 'Hur ofta attacker som den mot Palme var konspirationer',
    description:
      'Hur ofta attacker som liknar den mot Palme planerades av fler än en person: attacker sedan 1900 mot välkända personer i västerländska demokratier, till fots på allmän plats, med lite eller inget skydd, med skjutvapen. Räknat ur vår lista över attacker mot välkända personer, där varje fall är klassat som en ensam gärningsmans eller en konspiration.',
    formula: 'Sannolikhet för konspiration = konspirationer bland attackerna som den mot Palme / alla attacker som den mot Palme.',
    comment: 'Omstridda fall är räknade efter den officiella eller mest accepterade läsningen; utredningen visar hur mycket andelen ändras om de räknas åt andra hållet.',
  },
  x_cinema_same_evening: {
    title: 'Paret Palme bestämde sig för bion samma kväll, utan livvakter',
    description: 'Paret Palme bestämde sig för biobesöket samma kväll och hade inga livvakter. En planerad konspiration hade behövt följa efter dem eller få veta det i tid.',
    formula: 'LR = P(en konspiration hinner ordna ett mord den kvällen | konspiration) / P(samma sak | ensam gärningsman).',
    comment: 'Talar mot en konspiration som planerats i förväg, inte mot en som redan bevakade honom.',
  },
  x_no_group_known: {
    title: 'Ingen grupp har visats ligga bakom',
    description: 'Ingen grupp har visats ligga bakom mordet. Utredningen lades ner 2020 utan åtal; åklagaren pekade ut Engström, som dog 2000.',
    formula: 'LR = P(ingen grupp känd efter så många år | konspiration) / P(samma sak | ensam gärningsman).',
    comment: 'I konspirationerna i basfrekvensen blev gruppen snart känd: Röda brigaderna tog på sig Moro; Rabins mördare greps på platsen.',
  },
  x_walkie_talkies: {
    title: 'Män med walkie-talkies rapporterades i närheten',
    description: 'Flera vittnen sa att de sett män med walkie-talkies längs makarna Palmes väg den kvällen (kontrollera mot polisens förhör).',
    formula: '',
    comment: 'Behöver de enskilda vittnesuppgifterna och hur många som bar kommunikationsradio av andra skäl den kvällen.',
  },
  pool: {
    title: 'Urval av möjliga ensamma gärningsmän (a priori)',
    description:
      'Alla som av en slump kunde ha korsat Palmes väg den kvällen: boende inom gångavstånd (hemma eller ute) plus besökare i stan. Paret Palme bestämde sig för bion samma kväll och hade inga livvakter. Avgränsat till män. Att sakna alibi och åldern ingår inte i urvalet: vart och ett räknas en gång, som eget bevis.',
    formula: 'urval = personer inom räckhåll × andel män. Varje man i urvalet får a priori-vikt 1.',
    comment: 'Detta sätter a priori. ”Inget alibi” och åldern räknas som egna bevis, inte här.',
  },
  no_alibi: {
    title: 'Inget alibi',
    description:
      'Gärningsmannen hade inget alibi. Ingen av de tre misstänkta har ett bekräftat alibi (Andersson: ensam hemma, sängliggande i influensa enligt hans berättelser 1994–95 och ”låg väl hemma och sov” enligt den från 2000, obekräftat; polisen skrev 1996 att uppgiften om sängläge motsades av annan utredning, och han avvisade själv broderns minne av att de satte upp en spegel den kvällen; Pettersson: ”runt stan”, obekräftat; Engström: medger att han var på platsen).',
    formula:
      'Räknas som eget bevis, inte i urvalet. Om Andersson eller Pettersson gjorde det hade han inget alibi (1). För alla andra, en given man: andel ensamboende (23.21 en fredag har en ensamboende man hemma inget alibi). Gör det personligt senare: LR = 1 / P(den här mannen saknar alibi om han är oskyldig).',
    comment: 'För en man som borde ha alibi (t.ex. gift) väger ett saknat alibi tyngre. Engströms alibifaktor ~1 (närvaron medgiven).',
  },
  age: {
    title: 'Åldern stämmer med vittnesbeskrivningen',
    description:
      'Vittnen på platsen angav gärningsmannens ålder (polisens förhör på wpu.nu), som ett tal eller ett spann. Var och en är en klockkurva kring vad de sa (ett spann: dess mitt), lika bred som hur fel ett vittne brukar ha, räknad en gång.',
    formula:
      'Per vittne: N(x; c, s), c = talet eller spannets mitt, s = σ för båda (spannet är vittnets egen osäkerhet, som σ redan rymmer), σ = age_witness_mean_error × √(π/2) (src/math). Vittnena delar en del av sitt fel (samma gata, samma man), så de multipliceras inte som oberoende: eget fel σ_o = deras spridning (age_witness_disagreement_sd), delat σ_s = √(σ² − σ_o²); tillsammans N(x; snittet av vad de sa, √(σ_s² + σ_o²/n)) (src/math combineShared). Rimlighet för en misstänkt som såg ut att vara x = det ÷ samma sak i snitt över Stockholms män efter ålder (SCB, 31 dec 1985). En given man har i snitt 1.',
    comment: 'Räknas bara här; urvalet är inte filtrerat på ålder.',
  },
  height: {
    title: 'Längden stämmer',
    description:
      'Sex vittnen på platsen angav gärningsmannens längd som ett tal eller spann (polisförhör, wpu.nu): från ”170-180 cm” till ”180-190cm”, i snitt omkring 180 cm. Anderssons och Engströms längder är kända från deras egna uppgifter; Petterssons inte.',
    formula:
      'Som för ålder. Per vittne: talet eller spannets mitt, med felet σ = height_witness_mean_error × √(π/2). Vittnena delar en del av sitt fel (samma gata, samma man): eget fel = deras spridning (height_witness_disagreement_sd), resten delat; tillsammans en klockkurva kring snittet av vad de sa, med SD σ_c. Mäns längd är en klockkurva N(m, s), så en given mans genomsnittliga passform är exakt σ_c/√(σ_c²+s²) × exp(−(μ−m)²/(2(σ_c²+s²))). Rimlighet = kurvan vid hans längd ÷ det genomsnittet. Okänd längd: 1, räknas som en given man.',
    comment:
      'Långa personer underskattas ofta av vittnen och korta överskattas, så en lång gärningsman kan ha beskrivits som kortare. Ta hänsyn till skor och löphållning. Kontrollera Leif GW Perssons påstående att teknisk bevisning matchade Anderssons längd.',
  },
  clothing: {
    title: 'Klädsel (rock eller jacka)',
    description:
      'De flesta vittnen beskrev en mörk knälång rock som fladdrade när han sprang; några nämnde en mössa. Lisbeth Palme, det närmaste vittnet, sa en blå vadderad jacka (kanske chock, en händelse på sekunder, gatubelysningens färger eller att hon såg någon annan – eller så hade hon rätt).',
    formula: 'c = sannolikheten för rock, bedömd enbart från vittnena (som om rockar och jackor vore lika vanliga); k = c/(1−c) är hur många gånger troligare vittnenas uppgifter är om han bar rock. q = andelen män ute den kvällen som bar vardera. w = sannolikheten att den misstänkte bar rock den kvällen, om han gjorde det. LR = (w·k + (1−w)) / (q_rock·k + q_jacka). Så länge vi inte vet vad han bar är w = q_rock, så LR = 1.',
    comment:
      'Februarinatt: rockar nästan överallt, så svagt. Vittnen som säger ”rock” multipliceras bara om de är oberoende (samma ögonblick, samma ljus, kan ha pratat med varandra), så i praktiken mycket mindre.',
  },
  motive: {
    title: 'Motiv / fientlighet mot Palme',
    description:
      'Den som dödar en politiker kan ha haft ett politiskt agg. Palmes genomsnittliga gillande 1985 +11 (−50..+50); −19 bland väljare klart till höger; −16 bland moderater; dec 1984: 26 % ”stort förtroende”.',
    formula:
      'Möjliga ersättningsmått: röstade mot S (~45 % S 1985, kontrollera) eller placerar sig klart till höger. Täljaren är inte ~1: Anna Lindhs mördare var psykiskt sjuk och styrdes av röster.',
    comment: 'Räknas inte för någon tills det finns basfrekvenser för angripares motiv. Anderssons fientlighet är bättre dokumenterad (tv-skottet, kusinen) än Engströms (uppgivet agg).',
  },
  weapon_type: {
    title: 'Vapentyp: .357 Magnum-revolver',
    description:
      'Två kulor hittades, Winchester-Western .357 Magnum. Räfflingen pekar på en revolver av Smith & Wesson-typ; inga hylsor hittades, vilket stämmer med en revolver. Polisen känner till typen, inte det specifika vapnet.',
    formula:
      'P(E | Andersson skyldig) ≈ 1; kalibern ~0 fel; liten felterm för märket. För Engström och Pettersson är det ett krav i deras hypotes: P(hade en .357) = illegala .357:or/män i Stockholm + chans att låna.',
    comment:
      'Att äga är inte att bära: licensinnehavare fick i regel bara transportera vapnen till skjutbanan. Väntat antal illegala .357:or bland männen på gatan = illegala .357:or per man × männen på gatan.',
  },
  a_untested_gun: {
    title: 'Hans .357 provsköts aldrig och försvann',
    description:
      'Registrerad ägare till en Smith & Wesson .357 Magnum. Struntade i två påminnelser om provskjutning (januari och maj 1990); utredningen noterade först i augusti 1993 att den inte var provskjuten; aldrig hittad; inte sedd efter mordet. Granskningskommissionen 1999 beskrev en man i innerstaden som gjort sig av med en aldrig återfunnen revolver av mordvapentypen. Påstående: hans var den enda oprovskjutna (ifrågasatt av Gunnar Wall). Han sa att han sålde den 1992 till en okänd man, men berättelsen ändrades mellan förhören (sommar eller höst; Kungsträdgården eller ett café nära Café Opera; priset; med 25 handladdade patroner), långt över en handlares pris, och polisen kallade den ”föga plausibel” (SOU 1999:88 s. 253–258). Han sa att den låg i ett bankfack vid mordet; ingen kontroll av det finns noterad. Han namngav aldrig köparen, fram till 2007.',
    formula:
      'Jämför hur ofta en ägare håller sin licensierade .357 borta från provskjutningen till slutet: om skyldig nästan alltid (1); om oskyldig sällan (q). De andra ägarna på samma lista mäter q: av de 482 andra licensierade .357:orna som kan ha avfyrat kulorna höll x = 0 sig undan, så q är Beta(x + 1, n − x + 1) med medelvärde (x + 1)/(n + 2) ≈ 1/484, och faktorn är 1/q. Med bara ett vapen på listan vore det fortfarande ett bevis att inte lämna in det, men q skulle behöva en annan källa. Om en annan lokal ägare gjorde det höll Andersson ändå sig undan oskyldigt (q), och gärningsmannens eget vapen tog sig förbi provet: bland de andra som höll sig undan (x/n) eller inlämnat och felaktigt avskrivet.',
    comment:
      'Driver nästan hela resultatet. Räknar att vapnet aldrig provsköts; att det aldrig hittats räknas för sig (Vapnet aldrig hittat), och ammunitionen likaså. Han bodde nära, så han kunde hämta det efter att ha sett Palme (om han såg Palme tillräckligt tidigt är en öppen faktor).',
  },
  a_gun_unfound: {
    title: 'Hans sålda .357 har aldrig hittats',
    description:
      'Han sa att han sålde sin Smith & Wesson .357 till en okänd man 1992 (SOU 1999:88 s. 253–258). Den har aldrig hittats. Ett vapen som tas i beslag spåras till sin registrerade ägare genom tillverkningsnumret, och polisen letade efter just det här vapnet.',
    formula:
      'Om skyldig: han gömde vapnet eller gjorde sig av med det, så det hittas nästan aldrig. Om oskyldig: vapnet gick till en köpare. Antingen lämnade det omlopp (utomlands, dumpat, kvar i en låda), eller så blev det kvar bland kriminellas vapen, där en del tas i beslag varje år; då har det klarat sig varje år sedan försäljningen. Beslagstakten är vapen som tas i beslag och kopplas till en skjutning, delat med de illegala vapnen i Sverige nu.',
    comment:
      'Räknas för sig från det oprovskjutna vapnet: det faktorn räknar att han höll vapnet borta från provet, inte vad som hände med det sedan. Andelen som lämnar omlopp saknar källa och avgör det mesta; beslagen och antalet illegala vapen är nutida siffror.',
  },
  a_range_quit: {
    title: 'Slutade gå till skjutbanan',
    description:
      'Sägs ha slutat delta i skytteklubben runt tiden för mordet. Polisens handlingar stöder inte det. Han står på Akademiska Pistolklubbens medlemslistor till och med 1986 (IVA 16636-19). I januari 1995 sa hans mor att han var med i en skytteklubb, och hans bror att han fortfarande var medlem, hade lånat en bil våren 1994 för att köpa ammunition till en tävling och senast sköt med revolvern tillsammans med honom på en skjutbana omkring 1990–91 (IVA 16642-00, IVA 16644-A). 2007 sa han att han lämnade klubben för omkring 15 år sedan, kring 1992, delvis på grund av synen (IVA 16636-N).',
    formula: 'Räknas inte. Om en källa visar att han verkligen slutade våren 1986: LR = 1 / range_quit_timing.',
    comment: 'Räknades ×40 (×20 pessimistiskt) fram till december 2026, då polisens handlingar visade att han slutade omkring sex år efter mordet.',
  },
  a_board_absence: {
    title: 'Slutade gå på skytteklubbens styrelsemöten vid mordet',
    description:
      'Han satt i Akademiska Pistolklubbens styrelse. Enligt uppgift var han på det sista styrelsemötet före mordet den 29 januari 1986, missade sedan alla möten resten av 1986, det första den 4 april 1986, och var på alla möten under alla sina andra år i styrelsen, 1982–1992. Klubben håller inget möte i februari, så det första mötet efter mordet var också hans första frånvaro. Båda källorna är andrahandsuppgifter: wpu.nu:s tidslinje anger ”IVA andrahandsuppgift” (en polishandling som inte är utlämnad), och ett inlägg på Flashback anger ingen handling. Ingen av de utlämnade polishandlingarna nämner styrelsemöten. Det gäller frånvaro från styrelsen, inte nödvändigtvis från skjutbanan. Se ärende #8.',
    formula:
      'Om uppgifterna stämmer: skyldig, han håller sig borta som väntat; inte skyldig, hans enda uppehåll under alla år i styrelsen råkar börja vid just det mötet, 1 på (möten per år × år i styrelsen). Om uppgifterna inte stämmer säger det ingenting (1 åt båda hållen).',
    comment: 'Platshållarvärden tills klubbens protokoll ger de verkliga siffrorna (ärende #8). Inte skyldig antar att han ändå skulle ta ett uppehåll, vilket är generöst mot honom.',
  },
  a_lived_nearby: {
    title: 'Bodde nära mordplatsen',
    description: 'Bodde på Hälsingegatan 19 i Vasastan, omkring 15 minuters promenad (1,5–2 km) från biografen Grand.',
    formula:
      'Avstånd till brottsplatsen: Groff & McEwen (2006), DC, 4 552 mord: gärningsmannens median 0,69 miles (~1,1 km); skjutvapenmord längre, äldre gärningsmän närmare. Santtila m.fl. (2008), Finland: <1 km. Arbetssiffra: 30–40 % av gärningsmännen i ett sådant fall bor inom ~1 km.',
    comment: 'Ingår nu mest i urvalets avgränsning; räkna inte igen.',
  },
  a_description: {
    title: 'Gången och resten av vittnenas beskrivning',
    description:
      'Han pekades ut av vapnet, inte av utseendet, så en matchande beskrivning är oberoende. Hans ålder, längd och klädsel räknas som egna bevis; resten av beskrivningen, till exempel gången, räknas inte. En del vittnen beskrev löpningen som klumpig, haltande eller rullande; andra sa smidig (svenska Wikipedia).',
    formula: '',
    comment: 'Räkna de faktiska vittnesuppgifterna först.',
  },
  grand_man: {
    title: 'Mannen som väntade utanför biografen Grand',
    description:
      'En ensam man gick fram och tillbaka utanför Grand från omkring 22.50 till 23.15 och var borta när paret Palme kom ut (Lars-Eric Eriksson, L14-00-B, 5 mars 1986: 35–40, omkring 180 cm, inga glasögon, vindjacka, stickad mössa). Mårten Palme såg en man på Sveavägen vid bokhandeln i ABF-huset strax efter 23.00, som troligen gick efter hans föräldrar söderut: omkring 40, 180 cm, kraftigt byggd, eventuellt glasögon med tunna guldfärgade bågar, en mörk keps av ”ovanlig” modell, en mörkblå jacka av ”vildmarkstyp” (fantombild nr 10, T2-00-F; bilden visar inga glasögon). Andra publicerade fantombilder kan visa samma man: nr 18, en man vid busshållplatsen på Sveavägen 41 från 20.45 till 21.15 som föreföll hålla Grand under uppsikt (Hubert Falk, L859-00-D); nr 9, en man inne på Grand framför bänkrad 8 som gick strax innan filmen slutade, omkring 23.00 (en biobesökare, L862-00-D); nr 21, en man som klev ur en bil och stod minst fem minuter i nordvästra hörnet av Tunnelgatan och Sveavägen med blicken norrut, från 23.10 till 23.15 (Jonny Wiklund, EAD622-00-F). Det kan vara en man som sågs flera gånger, eller olika män. En namnlös kvinna i foajén (SVT 2020) pekade senare ut Engström; Eriksson sa 1989 att Pettersson liknade honom; Jordås (2024) rapporterade 57 % likhet i FaceShape mellan fantombilden och Andersson, men slumpvis valda män får högre värden i det verktyget, så det mäter ingenting.',
    formula:
      'faktor = g × (1/f) + (1 − g). g = sannolikheten att Grandmannen var gärningsmannen = a × b. a = sannolikheten att gärningsmannen följde efter paret Palme från Grand (i stället för att vänta längre fram eller komma en annan väg; deras väg bestämdes på stället). Stöds av Ljubisa Najic i gatuköket vid Adolf Fredriks kyrkogata, som kl. 04.55 morgonen efter berättade för polisen (E23-00, 1 mars 1986) att en man gick tätt bakom paret Palme och föll in i Palmes gångtakt: omkring 180 cm, kraftigt byggd, en sliten knälång rock (cirka tre meter bakom dem, E23-00-A; 30–40 år, ljushårig, E23-00-C, 24 mars 1986). Stöds också av att gärningsmannen kom upp bakom Palme. Emot b: Najics man bar en knälång rock, medan Mårten Palmes man bar en jacka, så det är kanske inte samma man. Hans utpekande av Pettersson 1989 används inte här: det kom efter att Petterssons ansikte blivit offentligt. b = sannolikheten att mannen Mårten Palme såg var den som följde efter = 1/n, n = antalet ensamma män som kunde nå paret under promenaden, från att de kom ut från Grand efter filmen (från omkring 23.05; Mårten såg sin man strax efter 23) till att Palme sköts (23.21), en kvart: de som var på eller nära Sveavägen mellan Grand och Tunnelgatan under de minuterna, inte alla som var ute i området. Varken a eller n är satt än; n är en räkning av människor på en gatusträcka vid den tiden, utifrån vittnena där och gaturäkningar, inte en gissning om hela staden. f = andelen män som stämmer med Grandmannen (ansikte, glasögon, keps) lika väl som den misstänkte; inte ålder eller längd, som vittnena på platsen redan räknar.',
    comment:
      'Räknas inte. Ansikte: ×1, eftersom det saknas en jämförelse för hur många män som liknar fantombilden. Glasögon: alla tre misstänkta bar glasögon 1986, så det skiljer dem inte åt, och det måste räknas ihop med att vittnena på platsen inte nämnde glasögon (Glasögon), vilket blir ungefär ×1. Engström stämplade ut 23.19, efter att mannen hade gått, så om Grandmannen var gärningsmannen var han inte Engström. Om det visas att en misstänkt var Grandmannen är han åtminstone en av de ensamma männen ute nära platsen, som Engström (gaturvalet i stället för det vidare urvalet), och att han sågs på parets väg, som en gärningsman skulle, höjer det ytterligare. Hela lyftet vilar på att visa att han var Grandmannen: en likhet med en jämförelse mot vanliga män, eller ett utpekande gjort innan hans ansikte var offentligt.',
  },
  a_late_drawing: {
    title: 'Teckning som dök upp decennier senare',
    description: 'En teckning gjord i efterhand som inte dök upp förrän decennier senare, så den kan inte ha påverkats av pressbilder på honom.',
    formula: '',
    comment: 'Likheten bedöms i efterhand.',
  },
  a_profile: {
    title: 'Profil: fientlighet, skicklig skytt, tv-skottet',
    description:
      'Beskrivs som asocial och fientlig mot Palme (Gunnar Wall); uppgiftslämnare sa till polisen att ”det låste sig” när Palme kom på tal (SOU 1999:88). Hans kusin sa att Christer ogillade Palme och visade honom vapnet (IVA 16636-23-A). Hans mor beskrev en snäll enstöring som ogillade Socialdemokraterna men aldrig hotade någon (IVA 16642-00). Skicklig skytt: en av klubbens mer framgångsrika skyttar (IVA 16655). Långt före mordet gick ett skott från hans revolver genom tv:n in i väggen; han och brodern kallade det en olyckshändelse vid rengöring (IVA 16636-H, IVA 16644-A); uppgiftslämnare påstod senare att han sköt mot Palme i tv:n (hörsägen, SOU 1999:88 s. 257).',
    formula: 'Tv-skottet diskuterades vid ~2–3.',
    comment: 'Räkna ihop till en faktor för att undvika dubbelräkning; överlappar med motiv.',
  },
  a_cafe_svea: {
    title: 'Stamgäst på Café Svea mitt emot platsen',
    description:
      'Stamgäst på Svea Konditori på Sveavägen, snett emot mordplatsen: en eller två gånger i veckan, alltid ensam, 30–40 minuter, från omkring 1988 enligt personalen (IVA 17478, mars 1996). Sedd där på årsdagen av mordet, enligt uppgift två år (SOU 1999:88). Själv sa han att han bara gick dit ibland (IVA 16636-L). Ett forum hävdar att han var där eftermiddagen före mordet; polisens handlingar daterar hans besök från omkring 1988, två år senare.',
    formula: '',
    comment: 'Visar att Sveavägen var en del av hans vardag; slå senare ihop med ”bodde nära” till en möjlighetsfaktor.',
  },
  a_anniversary: {
    title: 'Dök upp på tioårsdagen',
    description: 'Dök upp på årsdagen 1996 (satt på Café Svea mitt emot platsen) när han redan var känd av polisen.',
    formula: '',
    comment: 'Märkligt, svårt att kvantifiera.',
  },
  a_confession: {
    title: 'Påstådd bekännelse (2019)',
    description:
      'Tips i augusti 2019 från kusinen Lennarts tidigare sambo: Christer hade erkänt för kusinen att han sköt Palme. Kusinen förnekade (okt 2019); den tidigare sambon stod fast (nov 2019); kusinen förnekade sedan en bekännelse men sa att han var övertygad om att Christer gjorde det (avskydde Palme, visade vapnet, flyttade efter mordet).',
    formula: '',
    comment: 'I andra hand, 33 år senare, efter att Andersson hade pekats ut offentligt. ~1.',
  },
  a_glasses: {
    title: 'Bar glasögon 1986',
    description:
      'Hans bror sa att han var närsynt (omkring −4 på båda ögonen) och bar glasögon 1986, fram till en ögonoperation kring 1991; skytteklubbens förre ordförande sa att han alltid haft glasögon (IVA 16644-A, IVA 16655). Inget vittne på platsen är känt för att ha beskrivit glasögon på gärningsmannen. Han kan ha tagit av dem eller haft kontaktlinser, vilket handlingarna inte nämner.',
    formula: 'Räknas inte.',
    comment:
      'Räknas inte för sig: räkna det bara ihop med Grandmannen (Mårten Palmes man hade eventuellt glasögon med tunna guldfärgade bågar), eftersom att vittnena på platsen inte nämnde glasögon och Grandmannens glasögon drar åt olika håll. Det gäller även Pettersson (guldfärgade stålbågade, KD10405-00-O) och Engström (stålbågade, E63-00-C). Ungefär var fjärde (15–35 %) man i åldern 30–45 bar glasögon utomhus; 22 % av svenska mönstrande var närsynta 1975.',
  },
  a_ammo: {
    title: 'Hans klubb köpte mordets ammunitionstyp',
    description:
      'Mordkulorna var Winchester-Western .357 Metal Piercing, en ovanlig typ. En tidigare medlem i hans klubb sa att klubben köpte en ask Winchester Super X Metal Piercing .357 omkring 1983–84 och att medlemmarna köpte sin ammunition genom klubben (IVA 20894-01, IVA 16655). Blyisotopanalyserna var negativa: den asken kom inte från samma blysmälta som mordkulorna (2011, IVA 20894-07), och mantelbiten från hans eget vådaskott stämde inte heller (SOU 1999:88 s. 256). 1995 sa han att han inte mindes att han använt det märket.',
    formula: 'Faktor = a · m ÷ s. a = sannolikheten att han hade Metal Piercing-patroner. m = vad som återstår sedan klubbaskens bly inte stämde. s = andelen .357-ägare med Metal Piercing, räknad som x av n: (x + 1) ÷ (n + 2), medelvärdet av en betafördelning. För Engström och Pettersson, utan känd tillgång, är det 1.',
    comment: 'Utöver vapentypen: av dem som hade en .357, vilka hade den här ovanliga ammunitionen. Det oprovskjutna vapnet räknar bara vapnet, inte ammunitionen, så det räknas inte två gånger. Isotopanalyserna talar bara svagt emot: en ask från en annan smälta säger lite om andra askar.',
  },
  a_suicide: {
    title: 'Självmord under ett polisbesök (2008)',
    description:
      'Kl. 02.37 den 12 augusti 2008 ringde någon 112, nästan säker på att han redan hade tagit sitt liv. Polisen kom kl. 03.17, knackade och ropade, och hörde ungefär tio minuter senare en kraftig duns; han hittades död kl. 04.06, skjuten med en älgstudsare (IVA 16636-17). Hans bror säger att han just hade fått ett brev från honom med önskemål om begravningen, inte fick tag på honom och larmade polisen (IVA 16644-D). Ett besök för att kontrollera hur han mådde, inte Palmeutredningen: krisen började innan polisen kom. Senast förhörd om Palme i februari 2007, i ett konfrontativt förhör.',
    formula: 'LR = P(självmord det året | skyldig) × P(medan polisen står vid dörren | skyldig) / samma om inte skyldig. Rimligt spann 2–8.',
    comment: 'Polisen utlöste inte krisen: den som ringde trodde att han redan var död. Det mesta av gärningsmäns förhöjda självmordsrisk beror på riskfaktorer som oskyldiga misstänkta också har.',
  },
  a_escape: {
    title: 'Flyktvägen',
    description: 'Gärningsmannen flydde in på Tunnelgatan och uppför Brunkebergstrapporna mot Malmskillnadsgatan; Lars J följde efter honom upp mot trapporna.',
    formula: '',
    comment: 'Trapporna var den självklara flyktvägen; LR 1.',
  },
  a_south_africa: {
    title: 'Påstådda kopplingar till Sydafrika / högerextremism',
    description: 'Påstådda kopplingar som undersöktes i en dokumentär 2017.',
    formula: '',
    comment: 'Användaren anser det långsökt; bara en liten sidogren (Andersson som inhyrd skytt).',
  },
  e_presence: {
    title: 'På platsen (medgivet)',
    description: 'Stämplade ut från Skandia 23.19, två minuter före skotten, och medger att han var på platsen.',
    formula: 'Hanteras som ett urval: han är en av männen ute på gatan → urval/gaturval jämfört med huvudurvalet.',
    comment: 'Han hade varit där vare sig han var skyldig eller inte, så närvaron väger lätt.',
  },
  e_gun: {
    title: 'Hade inget vapen (krav, inte bevis)',
    description:
      'Ingen licens. En nära bekant hade en stor vapensamling; en Smith & Wesson Highway Patrolman .357 ur den provsköts och kunde inte kopplas till mordkulorna (avskriven eller ofullständigt: kontrollera).',
    formula: '× P(hade en .357) = illegala .357:or/män + chans att låna; han skulle ha behövt bära det på jobbet.',
    comment: '',
  },
  e_contradictions: {
    title: 'Hans berättelse motsade andra vittnen',
    description: 'Hans berättelse stämde inte med de andra vittnenas.',
    formula: '',
    comment: 'Vittnen på kaotiska platser motsäger varandra hela tiden; ju fler vittnen, desto troligare att någon har fel. ~1.',
  },
  e_gun_training: {
    title: 'Vapen- eller militärutbildning',
    description: 'Hade skjuterfarenhet från militären.',
    formula: '',
    comment: 'Vanligt bland svenska män på den tiden; källa behövs för basfrekvens.',
  },
  e_grudge: {
    title: 'Palmekritiska kretsar / agg',
    description: 'Ska ha rört sig i Palmekritiska kretsar och burit på agg (finsk tidning som sammanfattar åklagarens fall).',
    formula: '',
    comment: 'Sämre dokumenterat än Anderssons.',
  },
  e_behaviour: {
    title: 'Gjorde sig till vittne',
    description: 'Gav intervjuer efteråt. Teorin 2020: han sköt, sprang uppför trapporna, kom tillbaka och spelade vittne. Kritiker: inget vittne på platsen mindes att han var där tidigt.',
    formula: '',
    comment: '',
  },
  e_svt_witnesses: {
    title: 'Två nyckelvittnen säger att det inte var han',
    description: 'Ljungqvist och Johansson säger att de är säkra på att det inte var Engström (SVT).',
    formula: '',
    comment: 'Minnen som är decennier gamla; måttlig vikt mot honom, inget veto. Kvot under 1 när den sätts.',
  },
  p_presence: {
    title: 'I stan den kvällen',
    description: 'Bodde i Rotebro (~2 mil norrut) men var enligt egen uppgift i centrala Stockholm den kvällen, så han ingår i urvalet som besökare.',
    formula: 'I urvalet, vikt 1.',
    comment: 'Inget oberoende placerar honom på platsen 23.21.',
  },
  p_gun: {
    title: 'Hade inget vapen (krav, inte bevis)',
    description: 'Ingen licens. Teorin är att han lånade en .357 av narkotikalangaren Sigge Cedergren; det vapnet hittades aldrig.',
    formula: '× P(hade en .357) = illegala .357:or/män + chans att låna.',
    comment: 'Använder den genomsnittliga lånechansen. Den specifika Cedergren-vägen räknas inte (se p_cedergren_gun).',
  },
  p_cedergren_gun: {
    title: 'Cedergrens uppgift att han lånade ut en .357',
    description: 'Hans narkotikalangare Sigge Cedergren hade flera revolvrar, bland dem .357 magnum, och en Smith & Wesson redovisades aldrig. 1991 och 1995, svårt sjuk, sa Cedergren att han lånat ut en .357 till Pettersson före mordet och aldrig fått tillbaka den. I åratal innan dess hade han förnekat att Pettersson haft något vapen.',
    formula: '',
    comment: 'För tunt för att räknas: ett enda vittne som ändrade sin berättelse efter många förhör, dog 1996 och kunde inte höras. Högsta domstolen (NJA 1998 s. 321) fann inget belägg för att han haft en magnum, och han hade också behövt ha den med sig av en slump den kvällen. Om den räknades skulle hans lånechans höjas över genomsnittet som används för alla.',
  },
  p_lineup: {
    title: 'Lisbeth Palmes utpekande vid konfrontationen 1988',
    description: 'Lisbeth Palme pekade ut honom vid en konfrontation 1988, efter att i förväg ha fått veta att den misstänkte var alkoholist, vilket fick honom att sticka ut.',
    formula: '',
    comment: 'Kan kvantifieras med forskning om felfrekvenser vid konfrontationer; förhandsbeskedet försvagar det mycket.',
  },
  p_later_witnesses: {
    title: 'Vittnen som placerar honom nära Grand/Sveavägen',
    description: 'Några vittnen sa att de sett någon som liknade honom nära Grand och längs Sveavägen tidigare under kvällen.',
    formula: '',
    comment: 'Kom efter att hans ansikte hade synts överallt i medierna.',
  },
  p_prior_killing: {
    title: 'Tidigare dömd för dråp',
    description: 'Hade en tidigare dom för dråp.',
    formula: 'LR = P(gärningsmannen hade dödat förut) / P(given man 30–44 hade dödat förut). Nämnare ~1 mord per 100 000/år (kontrollera) under 20–35 vuxna år ≈ 1 på 1 000 (gissning).',
    comment:
      'Täljare: andelen svenska gärningsmän i dödligt våld med en tidigare dom för dödligt våld (källa behövs). Bakgrund: Sturup & Lindqvist, 32 års uppföljning, 10 % återföll, i snitt efter 9,4 år. Även en stor faktor flyttar honom knappt, på grund av vapnet.',
  },
  p_verdict: {
    title: 'Dömd 1989, friad i hovrätten',
    description: 'Dömd 1989, friad i hovrätten samma år.',
    formula: '',
    comment: 'Bara bakgrund.',
  },
}
