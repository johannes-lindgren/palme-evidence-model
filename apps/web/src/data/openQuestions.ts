/**
 * Open questions: things we would like more input on.
 * The lists of uncertain numbers and of evidence not counted yet are built from the model itself
 * (see components/OpenQuestions.tsx), so they stay current as values get sources.
 * This file holds what the model can't know by itself: research questions, and who might know the answers.
 */
import { tx, type Text } from '../i18n'

export interface OpenQuestion {
  id: string
  question: Text
  /** Why the answer matters for the model. */
  why: Text
  /** Who might know, or how to find out. */
  whoKnows: Text
  /** Evidence items the answer would change. */
  items?: string[]
  /** Inputs the answer would set or check. */
  inputs?: string[]
  /** Library entries (sources, write-ups) to read first. */
  refs?: string[]
}

export const OPEN_QUESTIONS: OpenQuestion[] = [
  {
    id: 'andersson_glasses',
    question: tx(
      'Did any witness at the scene say the gunman wore glasses, or say that he did not?',
      'Sa något vittne på platsen att gärningsmannen bar glasögon, eller att han inte gjorde det?',
    ),
    why: tx(
      'Andersson was short-sighted and wore glasses in 1986, by his brother’s and his shooting club’s accounts. If witnesses who saw the face describe no glasses, that counts against him, unless he had contact lenses.',
      'Andersson var närsynt och bar glasögon 1986, enligt hans bror och hans skytteklubb. Om vittnen som såg ansiktet inte beskriver några glasögon talar det emot honom, om han inte hade kontaktlinser.',
    ),
    whoKnows: tx(
      'The witness interviews in the case file on wpu.nu, read for the word “glasögon”; his optician or medical records, for contact lenses.',
      'Vittnesförhören i förundersökningen på wpu.nu, genomlästa efter ordet ”glasögon”; hans optiker eller journaler, för kontaktlinser.',
    ),
    items: ['a_glasses'],
  },
  {
    id: 'grand_man_face',
    question: tx(
      'How well do the composite sketches of men around the Grand (nos. 18, 9, 10 and 21) match each suspect, compared with ordinary men?',
      'Hur väl stämmer fantombilderna av män kring Grand (nr 18, 9, 10 och 21) med var och en av de misstänkta, jämfört med vanliga män?',
    ),
    why: tx(
      'A resemblance only counts if it is unusual. Today the face counts ×1, because no one has measured how many men of that age look as much like the sketch. A single similarity score for one suspect says nothing without that baseline.',
      'En likhet räknas bara om den är ovanlig. I dag räknas ansiktet som ×1, eftersom ingen har mätt hur många män i den åldern som liknar fantombilden lika mycket. Ett enda likhetsvärde för en misstänkt säger ingenting utan den jämförelsen.',
    ),
    whoKnows: tx(
      'A face-comparison test: the same face-matching tool, or people who don’t know the case, rating each of sketches nos. 18, 9, 10 and 21 against photos of Andersson, Engström and Pettersson from the 1980s, mixed with photos of ordinary Swedish men aged 30–45 from the same years (for example from old passports, school catalogues or newspaper archives). Then the share of ordinary men who score at least as high as each suspect is the number the model needs. Rating the sketches against each other also shows whether they look like one man.',
      'Ett test av ansiktslikhet: samma verktyg för ansiktsjämförelse, eller personer som inte känner till fallet, bedömer var och en av fantombilderna nr 18, 9, 10 och 21 mot foton av Andersson, Engström och Pettersson från 1980-talet, blandade med foton av vanliga svenska män i åldern 30–45 från samma år (till exempel ur gamla pass, skolkataloger eller tidningsarkiv). Andelen vanliga män som får minst lika högt som varje misstänkt är det tal modellen behöver. Att jämföra bilderna med varandra visar också om de ser ut att föreställa samma man.',
    ),
    items: ['grand_man', 'a_glasses'],
  },
  {
    id: 'survey_andersson_age',
    question: tx(
      'How old did Andersson look? Ask many people to guess his age from photos.',
      'Hur gammal såg Andersson ut? Be många personer gissa hans ålder utifrån foton.',
    ),
    why: tx(
      'The witnesses judged how old the gunman looked, not how old he was. Today the model uses one person’s guess from his passport photo. The mean of many independent guesses is a far better number, and the spread of the guesses shows how sure it is.',
      'Vittnena bedömde hur gammal gärningsmannen såg ut, inte hur gammal han var. I dag använder modellen en persons gissning utifrån hans passfoto. Medelvärdet av många oberoende gissningar är ett mycket bättre tal, och spridningen visar hur säkert det är.',
    ),
    whoKnows: tx(
      'Anyone can answer: people on the street, or an online form (for example Google Forms). Suggested set-up: show each photo on its own, without his name, mixed with photos of other men whose age at the time is known. The known-age photos measure how far off people are and whether they guess too high or too low, which also checks the witness error used for the age evidence. Show the photos in a random order, ask only “How old is this man?”, and note the respondent’s own age and sex. Check the rights to use each photo first.',
      'Vem som helst kan svara: folk på gatan, eller ett webbformulär (till exempel Google Formulär). Förslag: visa varje foto för sig, utan namn, blandat med foton av andra män vars ålder då är känd. Fotona med känd ålder mäter hur fel folk har och om de gissar för högt eller för lågt, vilket också kontrollerar vittnesfelet som åldersbeviset använder. Visa fotona i slumpad ordning, fråga bara ”Hur gammal är den här mannen?” och anteckna den svarandes egen ålder och kön. Kontrollera först rätten att använda varje foto.',
    ),
    items: ['age'],
    inputs: ['andersson_looked_age_photo', 'age_witness_mean_error', 'age_witness_disagreement_sd'],
  },
  {
    id: 'andersson_112_call',
    question: tx(
      'Why was the 112 call made at 02:37 on 12 August 2008, and who made it?',
      'Varför ringdes 112-samtalet kl. 02.37 den 12 augusti 2008, och vem ringde?',
    ),
    why: tx(
      'The caller was almost sure Andersson had taken his life, before the police came. The reason is blacked out in the police papers. If he had already said goodbye or done something earlier that night, his death had little to do with the police at the door, and the suicide evidence should count for less. Part answer: his brother told police in November 2008 that on 11 or 12 August he got a letter from him with his burial wishes, couldn’t reach him and alerted the police (IVA 16644-D). So he had probably said goodbye before the police came, and the caller was probably his brother; the papers don’t say outright.',
      'Den som ringde var nästan säker på att Andersson hade tagit sitt liv, innan polisen kom. Skälet är maskerat i polisens handlingar. Om han redan hade tagit farväl eller gjort något tidigare under natten hade hans död lite att göra med polisen vid dörren, och självmordsbeviset bör väga mindre. Delsvar: hans bror berättade för polisen i november 2008 att han den 11 eller 12 augusti fick ett brev från honom med önskemål om begravningen, inte fick tag på honom och larmade polisen (IVA 16644-D). Han hade alltså troligen redan tagit farväl innan polisen kom, och den som ringde var troligen brodern; handlingarna säger det inte rakt ut.',
    ),
    whoKnows: tx(
      'The Police Authority (an unmasked copy of the papers, see below); the caller, if they can be found and want to talk; relatives and friends; the journalist’s contacts.',
      'Polismyndigheten (en omaskerad kopia av handlingarna, se nedan); den som ringde, om personen går att hitta och vill prata; anhöriga och vänner; journalistens kontakter.',
    ),
    items: ['a_suicide'],
    inputs: ['suicide_at_door_if_guilty', 'suicide_at_door_if_innocent'],
    refs: ['police-2008-andersson-death'],
  },
  {
    id: 'andersson_2008_07_01',
    question: tx(
      'What was the police-log entry of 1 July 2008 (a “lägenhetsundersökning”, a search of a flat, in KC-Polis)?',
      'Vad var anteckningen i polisens logg den 1 juli 2008 (en ”lägenhetsundersökning” i KC-Polis)?',
    ),
    why: tx(
      'Six weeks before his death the police looked into a flat. If it was his, and was about him, he may have had reason to expect the police, which changes how his death while police were at the door should be read.',
      'Sex veckor före hans död undersökte polisen en lägenhet. Om det var hans, och gällde honom, kan han ha haft skäl att vänta sig polisen, vilket ändrar hur hans död medan polisen stod vid dörren ska läsas.',
    ),
    whoKnows: tx(
      'The Police Authority, Stockholm region: ask the registry for the KC-Polis entry and any report behind it, as a public document.',
      'Polismyndigheten, region Stockholm: begär KC-Polis-anteckningen och eventuell rapport bakom den från registraturen, som allmän handling.',
    ),
    items: ['a_suicide'],
    refs: ['police-2008-andersson-death'],
  },
  {
    id: 'andersson_unmasked_memo',
    question: tx(
      'Can an unmasked copy of the police memo IVA 16636-17 be requested?',
      'Går det att begära ut en omaskerad kopia av polisens PM IVA 16636-17?',
    ),
    why: tx(
      'The blacked-out parts would answer the two questions above: who called, and why.',
      'De maskerade delarna skulle besvara de två frågorna ovan: vem som ringde, och varför.',
    ),
    whoKnows: tx(
      'The Police Authority’s registry, under the principle of public access. Ask for a new secrecy review: Andersson is dead, and secrecy for a dead person can weaken over time. A refusal can be appealed to the administrative court of appeal. A journalist may get further, and relatives can sometimes see more.',
      'Polismyndighetens registratur, enligt offentlighetsprincipen. Begär en ny sekretessprövning: Andersson är död, och sekretessen för en avliden kan försvagas med tiden. Ett avslag kan överklagas till kammarrätten. En journalist kan komma längre, och anhöriga kan ibland få se mer.',
    ),
    items: ['a_suicide'],
    refs: ['police-2008-andersson-death'],
  },
  {
    id: 'metal_piercing_share',
    question: tx(
      'How many .357 owners were there in Sweden in 1986, and how many of them had Metal Piercing rounds?',
      'Hur många ägare av .357 fanns det i Sverige 1986, och hur många av dem hade Metal Piercing-ammunition?',
    ),
    why: tx(
      'The Metal Piercing factor (now ×2.7) rests on a guessed share, 2000 of 10000. The rarer the rounds were among .357 owners, the more it counts that Andersson’s club had them.',
      'Faktorn för Metal Piercing (nu ×2,7) vilar på en gissad andel, 2000 av 10000. Ju ovanligare ammunitionen var bland ägare av .357, desto mer väger det att Anderssons klubb hade den.',
    ),
    whoKnows: tx(
      'The March 1986 national check of every S&W .357 licence holder, whose results fill four binders of police records and were never evaluated (SOU 1999:88, part 1, pp. 200–204); the National Police Board’s (Rikspolisstyrelsen) weapon register statistics; the 1992–94 survey of Metal Piercing buyers (87 clubs, about 350 private buyers).',
      'Den rikstäckande kontrollen i mars 1986 av alla licensinnehavare för S&W .357, vars resultat fyller fyra pärmar i polisens material och aldrig utvärderades (SOU 1999:88, del 1, s. 200–204); Rikspolisstyrelsens statistik ur vapenregistret; kartläggningen 1992–94 av köpare av Metal Piercing (87 klubbar, cirka 350 privata köpare).',
    ),
    items: ['a_ammo'],
    inputs: ['mp_share'],
  },
]

/** Who might know a better value for an uncertain input. Inputs not listed here show only what we have. */
export const INPUT_WHO_KNOWS: Record<string, Text> = {
  andersson_looked_age_photo: tx('An age survey with photos: see the first open question.', 'En åldersenkät med foton: se den första öppna frågan.'),
  age_witness_disagreement_sd: tx(
    'The witness statements in the case file, word for word, rather than summaries.',
    'Vittnesförhören i förundersökningen, ordagrant, i stället för sammanfattningar.',
  ),
  height_witness_mean_error: tx(
    'Research on eyewitness height estimates, ideally of strangers at night; a psychologist who studies witness statements.',
    'Forskning om vittnens längdbedömningar, helst av okända personer i mörker; en psykolog som forskar om vittnesmål.',
  ),
  height_witness_disagreement_sd: tx(
    'The witness statements in the case file, word for word; the rest of wpu.nu’s witness list, not all checked yet.',
    'Vittnesförhören i förundersökningen, ordagrant; resten av wpu.nus vittneslista, som inte är genomgången än.',
  ),
  height_mean_cm: tx(
    'Conscription records for men born 1940–55 (today the Swedish Defence Conscription and Assessment Agency), or SCB.',
    'Mönstringsuppgifter för män födda 1940–55 (i dag Totalförsvarets rekryteringsmyndighet), eller SCB.',
  ),
  height_sd_cm: tx('Same as the mean height: conscription records.', 'Som medellängden: mönstringsuppgifter.'),
  andersson_height_cm: tx('The case file, or his passport or driving-licence records.', 'Förundersökningen, eller hans pass- eller körkortsuppgifter.'),
  pettersson_height_cm: tx(
    'The court papers from 1989, prison or police records (a measured height from an arrest or the 1988 lineup), or the case file. Until then his height counts as a given male’s.',
    'Domstolshandlingarna från 1989, kriminalvårdens eller polisens uppgifter (en uppmätt längd från ett gripande eller konfrontationen 1988), eller förundersökningen. Tills dess räknas hans längd som en given mans.',
  ),
  coat_prob: tx(
    'The case file: a count of witnesses who described a long coat and those who described a jacket.',
    'Förundersökningen: en räkning av vittnen som beskrev en lång rock och de som beskrev en jacka.',
  ),
  q_coat: tx(
    'Street photos from Stockholm in the winter of 1986, or clothing sales figures from the time; a museum of everyday dress.',
    'Gatufoton från Stockholm vintern 1986, eller försäljningssiffror för kläder från tiden; ett museum för vardagskläder.',
  ),
  q_jacket: tx('As for the coat.', 'Som för rocken.'),
  andersson_wore_coat: tx(
    'The case file; photos of him from the time; what witnesses who knew him said about what he wore that winter.',
    'Förundersökningen; foton av honom från tiden; vad vittnen som kände honom sa om vad han bar den vintern.',
  ),
  engstrom_wore_coat: tx(
    'The case file, including the witnesses who saw him at the scene that night; photos of him from the time; what people who knew him said.',
    'Förundersökningen, även vittnena som såg honom på platsen den kvällen; foton av honom från tiden; vad personer som kände honom sa.',
  ),
  pettersson_wore_coat: tx(
    'The case file; the court papers from 1989; photos of him from the time; what witnesses who knew him said about what he wore that winter.',
    'Förundersökningen; domstolshandlingarna från 1989; foton av honom från tiden; vad vittnen som kände honom sa om vad han bar den vintern.',
  ),
  innocent_holdouts: tx(
    'The police memos listing the last 8 guns and how 7 of them were cleared (XÖ13903-00, X8408-05 to -07); Gunnar Wall, who questioned the “only one” claim.',
    'Polisens PM som listar de sista 8 vapnen och hur 7 av dem skrevs av (XÖ13903-00, X8408-05 till -07); Gunnar Wall, som ifrågasatte påståendet om ”bara en”.',
  ),
  test_clearance_error: tx('Firearms examiners at the National Forensic Centre (NFC).', 'Vapentekniker vid Nationellt forensiskt centrum (NFC).'),
  killer_hands_in_gun: tx('Investigators who ran the test-firing; criminologists.', 'Utredare som ledde provskjutningarna; kriminologer.'),
  local_share_of_county: tx('SCB population by district, 1986.', 'SCB:s folkmängd per stadsdel, 1986.'),
  illegal_handgun_share: tx('Police seizure statistics from the 1980s.', 'Polisens beslagsstatistik från 1980-talet.'),
  people_out_near_scene: tx(
    'Police door-to-door and witness lists from the night; restaurant and cinema figures for that evening.',
    'Polisens dörrknackning och vittneslistor från natten; restaurang- och biografsiffror för den kvällen.',
  ),
  suicide_at_door_if_guilty: tx(
    'Research on suicide during police contact; the answers to the questions about the 112 call.',
    'Forskning om självmord vid polisingripanden; svaren på frågorna om 112-samtalet.',
  ),
  suicide_at_door_if_innocent: tx(
    'Research on suicide during police contact; the answers to the questions about the 112 call.',
    'Forskning om självmord vid polisingripanden; svaren på frågorna om 112-samtalet.',
  ),
}
