/**
 * Display texts that evidence.json doesn't carry: parameter labels, short titles,
 * hypothesis names, and Swedish versions of the JSON's English texts.
 * English text for items, parameter sources and profiles comes from evidence.json itself.
 */
import { tx, type Text } from '../i18n'
import { sampleSd } from '../math'
import { WITNESS_AGES } from './witnessAges'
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
  untested_licensed_357: {
    label: tx('Licensed .357s never test-fired', 'Licensierade .357:or som aldrig provsköts'),
    sourceSv: 'påståendet ”bara en” ifrågasätts av Gunnar Wall; testa 1–20',
  },
  illegal_357_stockholm: {
    label: tx('Illegal .357s in Stockholm', 'Illegala .357:or i Stockholm'),
    sourceSv: '1989 års vapenutredning: illegala vapen ”några tiotusental” mot ~2 100 000 licensierade (1–2 %) tillämpat på 650; pessimistiskt 50 (gissning)',
  },
  test_clearance_error: {
    label: tx('Probability a tested gun was wrongly cleared', 'Sannolikhet att ett provskjutet vapen avskrevs felaktigt'),
    sourceSv: 'chansen att ett avskrivet vapen avskrevs felaktigt; pessimistiskt 0,05',
  },
  local_share_of_county: { label: tx('Local share of the county', 'Lokal andel av länet'), sourceSv: '100 000 / 1,6 miljoner' },
  borrowed_357_chance: {
    label: tx('Probability a non-owner borrowed a .357', 'Sannolikhet att en icke-ägare lånade en .357'),
    sourceSv: 'per icke-ägare; pessimistiskt 0,01',
  },
  coat_prob: {
    label: tx('Probability that the killer wore a long coat rather than a padded jacket', 'Sannolikhet att gärningsmannen bar lång rock snarare än vadderad jacka'),
    sourceSv: 'sannolikheten att gärningsmannen bar lång rock snarare än vadderad jacka, 0,83–0,91; polisens räkning av rock- mot jackvittnen behövs',
  },
  q_coat: { label: tx('Share of men who owned a long dark coat', 'Andel män som ägde en lång mörk rock'), sourceSv: 'andel män som äger en mörk lång rock' },
  q_jacket: { label: tx('Share of men who owned a padded jacket', 'Andel män som ägde en vadderad jacka'), sourceSv: 'andel män som äger en vadderad jacka' },
  height_witness_cm: { label: tx('Height according to the witnesses', 'Längd enligt vittnena'), sourceSv: 'de flesta vittnen 180–185 (bloggsammanfattning)' },
  height_mean_cm: { label: tx('Mean height, men born 1940–55', 'Medellängd, män födda 1940–55'), sourceSv: 'män födda ~1940–1955; hittades inte' },
  height_sd_cm: { label: tx('How much men’s heights vary (SD)', 'Hur mycket mäns längd varierar (SD)'), sourceSv: 'mönstringsregistret visar SD 6,5–8,5; oklart om det är längd' },
  height_witness_error_cm: {
    label: tx('How far off witnesses’ height estimates usually are', 'Hur mycket vittnens längdbedömningar brukar slå fel'),
    sourceSv: 'forskning om vittnens längdbedömningar',
  },
}

/**
 * Parameters the formulas need that evidence.json has no global parameter for.
 * Each one cites where in the handover its value comes from, or says it has none.
 */
export const EXTRA_PARAMS: {
  id: string
  label: Text
  value: number
  unit?: string
  status: 'sourced' | 'rough' | 'guess' | 'check' | 'needed'
  source: Text
}[] = [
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
      'Claude’s rough guess, no source: people within about five minutes’ walk of Sveavägen/Tunnelgatan at 23:21 on a Friday who were not at home: outdoors, in bars and restaurants, leaving cinemas, at work. A few thousand.',
      'Claudes grova gissning, ingen källa: personer inom ungefär fem minuters gångavstånd från Sveavägen/Tunnelgatan kl. 23.21 en fredag som inte var hemma: utomhus, på barer och restauranger, på väg från biografer, på jobbet. Några tusen.',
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
      'SOU 1989:44, pp. 11, 72 and 195: “några tiotusental” (a few tens of thousands), the inquiry chair’s own estimate; the true number cannot be known. Read as 30,000 [interpretation, check].',
      'SOU 1989:44, s. 11, 72 och 195: ”några tiotusental”, utredningsordförandens egen uppskattning; det verkliga antalet går inte att veta. Tolkat som 30 000 [tolkning, kontrollera].',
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
    id: 'killer_hands_in_gun',
    label: tx('Probability the killer hands in the murder weapon for test-firing', 'Sannolikhet att gärningsmannen lämnar in mordvapnet för provskjutning'),
    value: 0.01,
    status: 'guess',
    source: tx(
      'Your judgement: a killer would rarely hand in a gun he knew he had used; 1 in 100.',
      'Din bedömning: en gärningsman skulle sällan lämna in ett vapen han visste att han hade använt; 1 på 100.',
    ),
  },
  {
    id: 'suicide_if_guilty',
    label: tx('Probability someone kills themselves when police come, if guilty of the murder', 'Sannolikhet att någon tar sitt liv när polisen kommer, om skyldig till mordet'),
    value: NaN,
    status: 'needed',
    source: tx(
      'Not set yet. Needed: how often people with something serious to hide kill themselves when police come.',
      'Inte satt ännu. Behövs: hur ofta personer med något allvarligt att dölja tar sitt liv när polisen kommer.',
    ),
  },
  {
    id: 'suicide_if_innocent',
    label: tx('Probability someone kills themselves when police come, if not guilty of the murder', 'Sannolikhet att någon tar sitt liv när polisen kommer, om inte skyldig till mordet'),
    value: NaN,
    status: 'needed',
    source: tx(
      'Not set yet. Needed: how often men in crisis kill themselves when police come, for any reason.',
      'Inte satt ännu. Behövs: hur ofta män i kris tar sitt liv när polisen kommer, oavsett anledning.',
    ),
  },
  {
    id: 'p_plot',
    label: tx('Probability it was a plot', 'Sannolikhet att det var en konspiration'),
    value: 0,
    status: 'needed',
    source: tx('Not in the handover (to-do 4). 0 until set.', 'Finns inte i överlämningen (att göra 4). 0 tills det sätts.'),
  },
  {
    id: 'p_andersson_in_plot',
    label: tx('Probability Andersson was the shooter, if it was a plot', 'Sannolikhet att Andersson var skytten, om det var en konspiration'),
    value: 0,
    status: 'needed',
    source: tx('Not in the handover; "small side branch".', 'Finns inte i överlämningen; ”liten sidogren”.'),
  },
  {
    id: 'range_quit_timing',
    label: tx('Probability an innocent male quits the range within a month or two of the murder', 'Sannolikhet att en oskyldig slutar på skjutbanan inom en månad eller två efter mordet'),
    value: 0.025,
    status: 'rough',
    source: tx('Handover §6 item 5: 2–3%; pessimistic 5%.', 'Överlämningen §6 punkt 5: 2–3 %; pessimistiskt 5 %.'),
  },
  {
    id: 'height_range_min',
    label: tx('Witness height range, from', 'Vittnenas längdspann, från'),
    value: 180,
    unit: 'cm',
    status: 'check',
    source: tx('Handover §9: most witnesses 180–185 (blog summary).', 'Överlämningen §9: de flesta vittnen 180–185 (bloggsammanfattning).'),
  },
  {
    id: 'height_range_max',
    label: tx('Witness height range, to', 'Vittnenas längdspann, till'),
    value: 185,
    unit: 'cm',
    status: 'check',
    source: tx('As above.', 'Som ovan.'),
  },
  {
    id: 'andersson_height_cm',
    label: tx('Andersson’s height', 'Anderssons längd'),
    value: 186,
    unit: 'cm',
    status: 'check',
    source: tx('Handover §6 (case-file summaries).', 'Överlämningen §6 (sammanfattningar av förundersökningen).'),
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
    source: tx('Not found; assumed in range (handover §8).', 'Hittades inte; antas inom spannet (överlämningen §8).'),
  },
  {
    id: 'andersson_owns_coat',
    label: tx('Andersson owned a dark coat', 'Andersson ägde en mörk rock'),
    value: 1,
    unit: '0/1',
    status: 'check',
    source: tx('Handover §6 item 7 (YouTube claim, weak).', 'Överlämningen §6 punkt 7 (påstående på YouTube, svagt).'),
  },
  {
    id: 'andersson_owns_jacket',
    label: tx('Andersson owned a padded jacket', 'Andersson ägde en vadderad jacka'),
    value: 1,
    unit: '0/1',
    status: 'check',
    source: tx('Handover §6 item 7 (YouTube claim, weak). Pessimistic: 0.', 'Överlämningen §6 punkt 7 (påstående på YouTube, svagt). Pessimistiskt: 0.'),
  },
  {
    id: 'engstrom_owns_coat',
    label: tx('Engström owned a dark coat', 'Engström ägde en mörk rock'),
    value: 1,
    unit: '0/1',
    status: 'check',
    source: tx('evidence.json: "1.7 if coat (check)".', 'evidence.json: ”1,7 om rock (kontrollera)”.'),
  },
  {
    id: 'engstrom_owns_jacket',
    label: tx('Engström owned a padded jacket', 'Engström ägde en vadderad jacka'),
    value: 0,
    unit: '0/1',
    status: 'check',
    source: tx('evidence.json: "check".', 'evidence.json: ”kontrollera”.'),
  },
  {
    id: 'pettersson_owns_coat',
    label: tx('Pettersson owned a long coat', 'Pettersson ägde en lång rock'),
    value: 0,
    unit: '0/1',
    status: 'check',
    source: tx('Handover §8: jackets only (site on Swedish political murders).', 'Överlämningen §8: bara jackor (sajt om svenska politiska mord).'),
  },
  {
    id: 'pettersson_owns_jacket',
    label: tx('Pettersson owned a padded jacket', 'Pettersson ägde en vadderad jacka'),
    value: 1,
    unit: '0/1',
    status: 'check',
    source: tx('As above.', 'Som ovan.'),
  },
  {
    id: 'age_witness_mean_error',
    label: tx('How far off a witness is about age, on average', 'Hur fel ett vittne har om ålder, i snitt'),
    value: 4.78,
    unit: 'years',
    status: 'sourced',
    source: tx(
      'Thorley et al. (2018, Psychology, Crime & Law 24:10), an archival study of 546 victims’ estimates of stranger offenders’ ages: off by 4.78 years on average. As a bell curve that is an SD of 4.78 × 1.25 = 6.0 (the same uncertainty, other unit). Every witness, “about 40” or “35–45”, is counted as one number (a range: its middle) with this uncertainty, once. The same for every witness until we know how close each one was.',
      'Thorley m.fl. (2018, Psychology, Crime & Law 24:10), en arkivstudie av 546 brottsoffers bedömningar av okända gärningsmäns ålder: i snitt 4,78 år fel. Som klockkurva är det en SD på 4,78 × 1,25 = 6,0 (samma osäkerhet, annan enhet). Varje vittne, ”cirka 40” eller ”35–45”, räknas som ett tal (ett spann: dess mitt) med den här osäkerheten, en gång. Samma för alla vittnen tills vi vet hur nära var och en var.',
    ),
  },
  {
    id: 'age_witness_disagreement_sd',
    label: tx('How much the witnesses disagree with each other about age (SD)', 'Hur mycket vittnena skiljer sig från varandra om ålder (SD)'),
    value: Math.round(sampleSd(WITNESS_AGES.map(witnessCentre)) * 100) / 100,
    unit: 'years',
    status: 'check',
    source: tx(
      'The SD of what the seven witnesses said (a range: its middle). This is the part of each witness’s error that is their own; the rest of the 6 years they share. Rounding to “about 40” hides some disagreement, so this may be too low, which makes the result more cautious, not less.',
      'SD för vad de sju vittnena sa (ett spann: dess mitt). Det är den del av varje vittnes fel som är deras egen; resten av de 6 åren delar de. Avrundning till ”cirka 40” döljer en del oenighet, så det här kan vara för lågt, vilket gör resultatet mer försiktigt, inte mindre.',
    ),
  },
  {
    id: 'andersson_looked_age_photo',
    label: tx('How old Andersson looked in his 1982 passport photo', 'Hur gammal Andersson såg ut på sitt passfoto från 1982'),
    value: 34,
    unit: 'years',
    status: 'guess',
    source: tx(
      'Judged by eye from his 1982 passport photo (wpu.nu); he was 29 or 30 then. The witnesses judged how old the gunman looked, so this, plus the 3.7 years from mid-1982 to the murder (about 37.7), is what is compared with them, not his real age (33 or 34). Later: have several people (with the journalist, on the street) or several AI age estimators judge the photo, and use their mean.',
      'Bedömt med ögat från hans passfoto från 1982 (wpu.nu); han var då 29 eller 30. Vittnena bedömde hur gammal gärningsmannen såg ut, så det här, plus de 3,7 åren från mitten av 1982 till mordet (omkring 37,7), är det som jämförs med dem, inte hans verkliga ålder (33 eller 34). Senare: låt flera personer (med journalisten, på gatan) eller flera AI-verktyg för åldersbedömning bedöma fotot, och använd deras medelvärde.',
    ),
  },
  {
    id: 'engstrom_age',
    label: tx('Engström’s age', 'Engströms ålder'),
    value: 52,
    unit: 'years',
    status: 'sourced',
    source: tx('Born 26 February 1934 (estate inventory), so 52 on 28 February 1986.', 'Född 26 februari 1934 (bouppteckning), alltså 52 den 28 februari 1986.'),
  },
  {
    id: 'pettersson_age',
    label: tx('Pettersson’s age', 'Petterssons ålder'),
    value: 38,
    unit: 'years',
    status: 'sourced',
    source: tx('Born 23 April 1947 (Stockholms tingsrätt, DB 334), so 38 on 28 February 1986.', 'Född 23 april 1947 (Stockholms tingsrätt, DB 334), alltså 38 den 28 februari 1986.'),
  },
]

export const HYPOTHESIS_NAME: Record<string, Text> = {
  andersson_alone: tx('Andersson alone', 'Andersson ensam'),
  pettersson_alone: tx('Pettersson alone', 'Pettersson ensam'),
  engstrom_alone: tx('Engström alone', 'Engström ensam'),
  other_local_owner: tx('Another licensed .357 owner', 'Annan licensierad .357-ägare'),
  illegal_357_holder: tx('Someone with an illegal .357', 'Någon med en illegal .357'),
  someone_else_lone: tx('Someone else, alone', 'Någon annan, ensam'),
  andersson_hired: tx('Andersson as a hired gunman', 'Andersson som inhyrd skytt'),
  other_plot: tx('Other plot', 'Annan konspiration'),
}

export const HYPOTHESIS_SHORT: Record<string, Text> = {
  andersson_alone: 'Andersson',
  pettersson_alone: 'Pettersson',
  engstrom_alone: 'Engström',
  other_local_owner: tx('Other owner', 'Annan ägare'),
  illegal_357_holder: tx('Illegal .357', 'Illegal .357'),
  someone_else_lone: tx('Someone else', 'Någon annan'),
  andersson_hired: tx('Andersson, hired', 'Andersson, inhyrd'),
  other_plot: tx('Other plot', 'Annan konspiration'),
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
  age: tx('Seven witnesses put the gunman at about 39.', 'Sju vittnen bedömde gärningsmannen till omkring 39 år.'),
  height: tx('Witnesses put the killer at about 180–185 cm.', 'Vittnena bedömde gärningsmannen till omkring 180–185 cm.'),
  clothing: tx('Most witnesses saw a dark coat; Lisbeth Palme saw a padded jacket.', 'De flesta vittnen såg en mörk rock; Lisbeth Palme såg en täckjacka.'),
  weapon_type: tx('The bullets were fired from a .357 Magnum revolver.', 'Kulorna avfyrades med en .357 Magnum-revolver.'),
  a_untested_gun: tx('Andersson’s .357 was never test-fired and has never been found.', 'Anderssons .357 provsköts aldrig och har aldrig hittats.'),
  a_range_quit: tx('Andersson stopped going to the shooting range around the time of the murder.', 'Andersson slutade gå till skjutbanan runt tiden för mordet.'),
  a_suicide: tx('Andersson killed himself in 2008 when police came to his door.', 'Andersson tog sitt liv 2008 när polisen kom till hans dörr.'),
}

/** One sentence per tree box: what the evidence means for this suspect. */
export const ITEM_ARGUMENT: Record<string, Record<string, Text>> = {
  no_alibi: {
    andersson: tx('Home with flu, unconfirmed; contradictions found.', 'Hemma med influensa, obekräftat; motsägelser funna.'),
    pettersson: tx('“Around town”, unconfirmed.', '”Runt stan”, obekräftat.'),
  },
  age: {
    andersson: tx(
      'Seven witnesses put the gunman at about 39. He looked about 34 in a 1982 passport photo, so about 38 at the murder.',
      'Sju vittnen bedömde gärningsmannen till omkring 39 år. Han såg ut att vara omkring 34 på ett passfoto från 1982, alltså omkring 38 vid mordet.',
    ),
    engstrom: tx('Seven witnesses put the gunman at about 39. He was 52.', 'Sju vittnen bedömde gärningsmannen till omkring 39 år. Han var 52.'),
    pettersson: tx('Seven witnesses put the gunman at about 39. He was 38.', 'Sju vittnen bedömde gärningsmannen till omkring 39 år. Han var 38.'),
  },
  height: {
    andersson: tx('Witnesses put the killer at about 180–185 cm. His height fits.', 'Vittnena bedömde gärningsmannen till omkring 180–185 cm. Hans längd stämmer.'),
    engstrom: tx('Witnesses put the killer at about 180–185 cm. He gave his height as 182 cm.', 'Vittnena bedömde gärningsmannen till omkring 180–185 cm. Han uppgav själv 182 cm.'),
    pettersson: tx(
      'Witnesses put the killer at about 180–185 cm. His height is not known, so it is assumed to fit.',
      'Vittnena bedömde gärningsmannen till omkring 180–185 cm. Hans längd är okänd och antas stämma.',
    ),
  },
  clothing: {
    andersson: tx('Most witnesses saw a dark coat. He owned one.', 'De flesta vittnen såg en mörk rock. Han ägde en.'),
    engstrom: tx('Most witnesses saw a dark coat. He wore one that night.', 'De flesta vittnen såg en mörk rock. Han bar en den kvällen.'),
    pettersson: tx('Most witnesses saw a dark coat. He owned a padded jacket, not a long coat.', 'De flesta vittnen såg en mörk rock. Han ägde en täckjacka, inte en lång rock.'),
  },
  weapon_type: {
    andersson: tx('The bullets were fired from a .357 Magnum revolver. He owned one.', 'Kulorna avfyrades med en .357 Magnum-revolver. Han ägde en.'),
    engstrom: tx('The bullets were fired from a .357 Magnum revolver. He had no licence for one.', 'Kulorna avfyrades med en .357 Magnum-revolver. Han hade ingen licens för en sådan.'),
    pettersson: tx(
      'The bullets were fired from a .357 Magnum revolver. Nothing ties him to one: he had no licence, so he could only have used one he had illegally (below) or borrowed. Most men had no .357 either, so this lowers him only compared with the men who had one, like Andersson.',
      'Kulorna avfyrades med en .357 Magnum-revolver. Inget knyter honom till en sådan: han hade ingen licens, så han kan bara ha använt en som han hade illegalt (nedan) eller lånade. De flesta män hade inte heller någon .357, så det sänker honom bara jämfört med männen som hade en, som Andersson.',
    ),
  },
  a_untested_gun: {
    andersson: tx('His .357 was never test-fired and has never been found.', 'Hans .357 provsköts aldrig och har aldrig hittats.'),
    engstrom: tx(
      'Andersson’s .357 was never test-fired and has never been found. That points to Andersson, not to him.',
      'Anderssons .357 provsköts aldrig och har aldrig hittats. Det pekar mot Andersson, inte mot honom.',
    ),
    pettersson: tx(
      'Andersson’s .357 was never test-fired and has never been found. That points to Andersson, not to him.',
      'Anderssons .357 provsköts aldrig och har aldrig hittats. Det pekar mot Andersson, inte mot honom.',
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
  a_suicide: {
    andersson: tx(
      'He killed himself in 2008 when police came to his door. He knew he was under investigation.',
      'Han tog sitt liv 2008 när polisen kom till hans dörr. Han visste att han var föremål för utredning.',
    ),
  },
}

export const ITEM_SHORT: Record<string, Text> = {
  pool: tx('Pool', 'Urval'),
  no_alibi: tx('No alibi', 'Inget alibi'),
  age: tx('Age', 'Ålder'),
  height: tx('Height', 'Längd'),
  clothing: tx('Clothing', 'Klädsel'),
  motive: tx('Motive', 'Motiv'),
  weapon_type: tx('Weapon type', 'Vapentyp'),
  a_untested_gun: tx('Untested gun', 'Oprovskjutet vapen'),
  a_range_quit: tx('Quit the range', 'Slutade skjuta'),
  a_suicide: tx('Suicide', 'Självmord'),
  a_lived_nearby: tx('Lived nearby', 'Bodde nära'),
  e_presence: tx('At the scene', 'På platsen'),
  e_gun: tx('Gun', 'Vapen'),
  p_presence: tx('In town', 'I stan'),
  p_gun: tx('Gun', 'Vapen'),
}

export const STATUS_SV: Record<string, string> = {
  'computed (provisional)': 'beräknad (preliminär)',
  'not computed yet, LR 1': 'inte beräknad än, LR 1',
}

export const ITEM_SV: Record<string, ItemSv> = {
  pool: {
    title: 'Urval av möjliga ensamma gärningsmän (a priori)',
    description:
      'Alla som av en slump kunde ha korsat Palmes väg den kvällen: boende inom gångavstånd (hemma eller ute) plus besökare i stan. Paret Palme bestämde sig för bion samma kväll och hade inga livvakter. Avgränsat till män och män utan alibi. Åldern ingår inte i urvalet: den räknas en gång, i åldersbeviset.',
    formula: 'urval = personer inom räckhåll × andel män × andel ensamboende ≈ 14 000. Varje man i urvalet får a priori-vikt 1.',
    comment: 'Detta sätter a priori. ”Inget alibi” är inbakat här och får inte räknas igen som eget bevis. Åldern räknas i åldersbeviset, inte här.',
  },
  no_alibi: {
    title: 'Inget alibi',
    description:
      'Gärningsmannen hade inget alibi. Ingen av de tre misstänkta har ett bekräftat alibi (Andersson: hemma med influensa, obekräftat, motsägelser funna; Pettersson: ”runt stan”, obekräftat; Engström: medger att han var på platsen).',
    formula:
      'Inbakat i urvalet via andel ensamboende (23.21 en fredag har en ensamboende man hemma inget alibi). Gör det personligt senare: LR = 1 / P(den här mannen saknar alibi om han är oskyldig).',
    comment: 'För en man som borde ha alibi (t.ex. gift) väger ett saknat alibi tyngre. Engströms alibifaktor ~1 (närvaron medgiven).',
  },
  age: {
    title: 'Åldern stämmer med vittnesbeskrivningen',
    description: 'Vittnena beskrev en man på ungefär 30–50 (svenska Wikipedia), omkring 30–40 (debattartikel i Göteborgs-Posten) eller 30–45 (andra sammanfattningar). Arbetsspann 30–44.',
    formula:
      'P(åldern stämmer | misstänkt inom spannet) = 1; P(åldern stämmer | given man) = andel män 30–44, så LR = 1 / andel män 30–44 för en misstänkt inom spannet. Utanför spannet: graderad passform (Engströms åldersfaktor). Engström (52) ligger utanför; Andersson (33) och Pettersson (38) inom (åldrar ska bekräftas).',
    comment: 'Räknas bara här; urvalet är inte filtrerat på ålder.',
  },
  height: {
    title: 'Längden stämmer',
    description:
      'De flesta vittnen bedömde gärningsmannen till 180–185 cm (bloggsammanfattning; kontrollera mot polisens sammanställning). Andersson 186 cm, Engström 182 cm, Pettersson okänd (antas inom spannet).',
    formula:
      'Enkel: LR = 1 / [Φ((185−μ)/σ) − Φ((180−μ)/σ)] ≈ 1/0,26 ≈ 3,8 med μ=179 (gissning), σ=6,5. Planerad: LR = N(182,5; h, σ_w) / N(182,5; μ, √(σ²+σ_w²)) så att 1 cm utanför kostar lite och 10 cm utanför mycket.',
    comment:
      'Andersson med 186 ligger 1 cm utanför; får full faktor tills vidare. Ta hänsyn till skor och löphållning. Kontrollera Leif GW Perssons påstående att teknisk bevisning matchade Anderssons längd.',
  },
  clothing: {
    title: 'Klädsel (rock eller jacka)',
    description:
      'De flesta vittnen beskrev en mörk knälång rock som fladdrade när han sprang; några nämnde en mössa. Lisbeth Palme, det närmaste vittnet, sa en blå vadderad jacka (kanske chock, en händelse på sekunder, gatubelysningens färger eller att hon såg någon annan – eller så hade hon rätt).',
    formula: 'c = sannolikheten för rock. LR =c·[äger rock]/q_rock + (1−c)·[äger jacka]/q_jacka. Med c=0,85: äger båda 2,0, bara rock 1,7, bara jacka 0,3.',
    comment:
      'Februarinatt: rockar nästan överallt, så svagt. Vittnen som säger ”rock” multipliceras bara om de är oberoende (samma ögonblick, samma ljus, kan ha pratat med varandra), så i praktiken mycket mindre.',
  },
  motive: {
    title: 'Motiv / fientlighet mot Palme',
    description:
      'Den som dödar en politiker kan ha haft ett politiskt agg. Palmes genomsnittliga gillande 1985 +11 (−50..+50); −19 bland väljare klart till höger; −16 bland moderater; dec 1984: 26 % ”stort förtroende”.',
    formula:
      'Möjliga ersättningsmått: röstade mot S (~45 % S 1985, kontrollera → LR ~1,8) eller placerar sig klart till höger. Täljaren är inte ~1: Anna Lindhs mördare var psykiskt sjuk och styrdes av röster.',
    comment: 'Satt till 1 för alla tills det finns basfrekvenser för angripares motiv. Anderssons fientlighet är bättre dokumenterad (tv-skottet, kusinen) än Engströms (uppgivet agg).',
  },
  weapon_type: {
    title: 'Vapentyp: .357 Magnum-revolver',
    description:
      'Två kulor hittades, Winchester-Western .357 Magnum. Räfflingen pekar på en revolver av Smith & Wesson-typ; inga hylsor hittades, vilket stämmer med en revolver. Polisen känner till typen, inte det specifika vapnet.',
    formula:
      'P(E | Andersson skyldig) ≈ 1; kalibern ~0 fel; liten felterm för märket. För Engström och Pettersson är det ett krav i deras hypotes: P(hade en .357) = illegala .357:or/män i Stockholm + chans att låna ≈ 1 på 55 000 (+ lånat).',
    comment:
      'Att äga är inte att bära: licensinnehavare fick i regel bara transportera vapnen till skjutbanan. Väntat antal illegala .357:or bland de ~2 000 männen på gatan ≈ 0,04 (omkring 1 på 27 att någon av dem hade en). ~2 ägare av någon .357 bland dem.',
  },
  a_untested_gun: {
    title: 'Hans .357 provsköts aldrig och försvann',
    description:
      'Registrerad ägare till en Smith & Wesson .357 Magnum. Struntade i minst två påminnelser om provskjutning; utredningen noterade först i augusti 1993 att den inte var provskjuten; aldrig hittad; inte sedd efter mordet. Granskningskommissionen 1999 beskrev en man i innerstaden som gjort sig av med en aldrig återfunnen revolver av mordvapentypen. Påstående: hans var den enda oprovskjutna av ~650 (ifrågasatt av Gunnar Wall).',
    formula:
      'Om oskyldig: P(hans vapen bland de k oprovskjutna av N) ≈ k/N. Om skyldig ≈ 1. Andra lokala ägare behöver en felaktig avskrivning (testfel) eller vara bland de andra oprovskjutna. Lokala ägare ≈ 650 × 6 % × 28 % ≈ 10.',
    comment:
      'Driver nästan hela resultatet. Samlar vapen + ammunition + försvunnet vapen + aldrig sett igen. Han bodde nära, så han kunde hämta det efter att ha sett Palme (om han såg Palme tillräckligt tidigt är en öppen faktor).',
  },
  a_range_quit: {
    title: 'Slutade gå till skjutbanan',
    description: 'Han slutade delta i skytteklubbens verksamhet runt tiden för mordet.',
    formula: 'Om han ändå skulle ha slutat någon gång inom ~5 år: P(tidpunkten inom en månad eller två | oskyldig) ≈ 2–3 %; pessimistiskt 5 % → LR ≈ 20 (pessimistiskt).',
    comment: 'Överlappar med det försvunna vapnet; finns inte i det första skriptet.',
  },
  a_lived_nearby: {
    title: 'Bodde nära mordplatsen',
    description: 'Bodde på Hälsingegatan 19 i Vasastan, omkring 15 minuters promenad (1,5–2 km) från biografen Grand.',
    formula:
      'Avstånd till brottsplatsen: Groff & McEwen (2006), DC, 4 552 mord: gärningsmannens median 0,69 miles (~1,1 km); skjutvapenmord längre, äldre gärningsmän närmare. Santtila m.fl. (2008), Finland: <1 km. Arbetssiffra: 30–40 % av gärningsmännen i ett sådant fall bor inom ~1 km.',
    comment: 'Ingår nu mest i urvalets avgränsning; räkna inte igen.',
  },
  a_description: {
    title: 'Stämmer med beskrivningen, inklusive gången',
    description:
      'Han pekades ut av vapnet, inte av utseendet, så en matchande beskrivning är oberoende. En del vittnen beskrev löpningen som klumpig, haltande eller rullande; andra sa smidig (svenska Wikipedia).',
    formula: '',
    comment: 'Räkna de faktiska vittnesuppgifterna först.',
  },
  a_grand_man: {
    title: 'Man som väntade utanför biografen Grand',
    description: 'En man som stämde med beskrivningen sågs vänta utanför Grand; en skiss liknar honom. Passar ett scenario där någon såg Palme gå in runt 21.00 och väntade.',
    formula: 'Dela upp i P(den väntande mannen = gärningsmannen) och P(den väntande mannen = Andersson).',
    comment: 'Vittnesminnen kan ha påverkats av mediebevakningen.',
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
      'Beskrivs som asocial och fientlig mot Palme (Gunnar Wall); sa till sin kusin att han avskydde Palme och visade honom vapnet. Skicklig skytt. Runt 1980 sköt han in i sin egen tv, enligt uppgift medan Palme syntes i rutan; anmäld, licensen indragen; förnekade att det var med flit.',
    formula: 'Tv-skottet diskuterades vid ~2–3.',
    comment: 'Räkna ihop till en faktor för att undvika dubbelräkning; överlappar med motiv.',
  },
  a_cafe_svea: {
    title: 'Stamgäst på Café Svea mitt emot platsen',
    description:
      'Stamgäst på Café Svea på Sveavägen, snett emot mordplatsen; polisen förhörde ägarna. Ett forum hävdar att han var där eftermiddagen före mordet (kontrollera). Satt där på tioårsdagen 1996.',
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
      'Tips i augusti 2019 från kusinen Lennarts tidigare sambo: Christer hade visat kusinen vapnet och skrutit om att ha skjutit Palme. Kusinen förnekade (okt 2019); den tidigare sambon stod fast (nov 2019); kusinen förnekade sedan en bekännelse men sa att han var övertygad om att Christer gjorde det (avskydde Palme, visade vapnet, flyttade efter mordet).',
    formula: '',
    comment: 'I andra hand, 33 år senare, efter att Andersson hade pekats ut offentligt. ~1.',
  },
  a_suicide: {
    title: 'Självmord när polisen kom (2008)',
    description:
      'Hans bror bad polisen titta till honom eftersom han inte gick att nå; ett skott hördes när de kom. Ett hembesök av omtanke, inte Palmeutredningen, men det visste han kanske inte. Förhörd 2007 av en utredare som sa att han starkt misstänkte honom.',
    formula: 'LR = P(självmord när polisen kommer | skyldig) / P(självmord när polisen kommer | inte skyldig). Diskuterat spann 2–5.',
    comment: 'Behövs: självmordsfrekvens vid hembesök hos män i kris jämfört med polisbesök hos personer som har något allvarligt att dölja.',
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
    formula: 'Hanteras som ett urval: han är en av de ~2 000 männen ute på gatan → urval/gaturval jämfört med huvudurvalet.',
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
    comment: 'Ge Cedergren-teorin en egen parameter senare.',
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

/** What the result rests on (handover §11). */
export const ASSUMPTIONS: Text[] = [
  tx('The weapon was a .357 revolver.', 'Vapnet var en .357-revolver.'),
  tx(
    'The number of untested guns. This drives almost everything, and the "only one" claim is disputed.',
    'Antalet oprovskjutna vapen. Det driver nästan allt, och påståendet ”bara en” är ifrågasatt.',
  ),
  tx('No large hidden pool of untraceable .357s.', 'Ingen stor dold mängd ospårbara .357:or.'),
  tx('Lone gunman only; the plot branch is set to 0 until there is a source.', 'Bara ensam gärningsman; konspirationsgrenen är satt till 0 tills det finns en källa.'),
  tx('The pool definition.', 'Hur urvalet är avgränsat.'),
]
