import { createContext, useContext } from 'react'
import type { Status } from './model/types'
import type { Rating } from './model/profiles'
import { makeFormat, type Format } from './format'

export type Lang = 'sv' | 'en'
export const LANGS: Lang[] = ['sv', 'en']
export const DEFAULT_LANG: Lang = 'sv'

/**
 * User-facing text. A plain string is the same in every language
 * (notation such as "P(H)", names); otherwise one string per language.
 */
export type Text = string | Record<Lang, string>

/** Bilingual text: English first, Swedish second. */
export const tx = (en: string, sv: string): Record<Lang, string> => ({ en, sv })

export function translate(text: Text | undefined, lang: Lang): string {
  if (text === undefined) return ''
  return typeof text === 'string' ? text : text[lang]
}

const en = {
  appTitle: 'Palme: Bayesian suspect model',
  overview: 'Overview',
  tree: 'Tree',
  calcError: 'Calculation error',
  whoShot: 'Who shot Olof Palme?',
  intro:
    'Each person starts with a probability based on how many men could have been there. Each piece of evidence then has a factor: how many times more likely that evidence is if it was this person than if it was someone else. Change the numbers in a box to see the factors move; click a title for the math and sources.',
  showMath: 'Show the math',
  hideMath: 'Hide the math',
  preset: 'Preset',
  custom: 'Custom',
  saveAs: 'Save as…',
  delete: 'Delete',
  saveDialogTitle: 'Save inputs as a preset',
  name: 'Name',
  cancel: 'Cancel',
  save: 'Save',
  savedNote: 'Saved in this browser.',
  include: 'Include',
  language: 'Language',
  close: 'Close',
  library: 'Sources',
  libraryTitle: 'Sources and write-ups',
  writeUps: 'Write-ups',
  writeUp: 'Write-up',
  back: 'Back',
  updated: 'Updated',
  openSource: 'Open the source',
  usedBy: 'Used by',
  citedIn: 'Cited in',
  readMore: 'Read more',
  sourceKind: { report: 'Report', article: 'Article', record: 'Police record', bill: 'Government bill', website: 'Website' } as Record<string, string>,
  sharedEvidence: 'Shared evidence',
  suspects: 'Suspects',
  parameters: 'Parameters',
  workedExample: 'Worked example',
  result: 'Result',
  who: 'Who',
  atStart: 'Before the evidence',
  afterEvidence: 'After the evidence',
  total: 'total',
  probBefore: (name: string) => `Probability it was ${name}, before the evidence`,
  chanceItWas: (name: string) => `Probability it was ${name}`,
  chanceItWasNot: (name: string) => `Probability it was not ${name}`,
  chanceItWasAll: (name: string) => `Probability it was ${name}, alone or in a plot`,
  expandNode: 'Show what it is made of',
  collapseNode: 'Hide what it is made of',
  ifHim: (x: string) => `If he was the killer: ${x}`,
  ifSomeoneElse: (x: string) => `If someone else was the killer: ${x}`,
  restNote: 'Someone else: everyone else who could have done it, weighted by the probability that each one did it, at this point.',
  relativeNote: 'Compared with a given male.',
  ageChartTitle: 'How old the witnesses said the gunman was',
  ageChartNote: (sd: string, together: string) =>
    `Thin curves: each witness, a bell around what they said, as wide as how far off a witness typically is (SD ${sd}); a range counts as its middle. Each has area 1. Thick curve: all of them together (SD ${together}), also area 1; not much narrower, because what they share does not average out. Bars: what each witness said. Dashed lines: the suspects’ ages (Andersson: how old he looked, from his 1982 photo).`,
  agePeak: (x: string) => `Peak ${x}`,
  ageWitnessDots: 'What they said',
  ageOffBy: 'Off by (SD)',
  witness: 'Witness',
  ageSaid: 'Said',
  ageSaw: 'Saw',
  ageCounted: 'Counted as',
  people: (n: string) => (n === '1' ? '1 person' : `${n} people`),
  years: (n: string) => `${n} years`,
  guns: (n: string) => (n === '1' ? '1 gun' : `${n} guns`),
  handguns: (n: string) => (n === '1' ? '1 handgun' : `${n} handguns`),
  revolvers357: (n: string) => (n === '1' ? '1 .357' : `${n} .357s`),
  attacks: (n: string) => (n === '1' ? '1 attack' : `${n} attacks`),
  factsTitle: 'Shared calculations',
  openQuestionsTitle: 'Open questions',
  openQ: {
    intro:
      'Where we would like more input: questions to research, numbers that are guesses or need checking, and evidence that has no numbers yet. The lists of numbers and evidence update themselves as values get sources. Answers, sources and suggestions are welcome in the',
    research: 'Questions to research',
    why: 'Why it matters',
    whoKnows: 'Who might know',
    numbers: 'Numbers it would set',
    evidence: 'Evidence it would change',
    whatWeHave: 'What we have now',
    usedIn: 'Used in',
    about: 'About',
    everyone: 'everyone',
    notCounted: 'Evidence not counted yet',
    notCountedNote: 'These have no effect on the result until someone can put numbers on them: how much more likely each is if the person did it than if someone else did.',
    numbersByStatus: { needed: 'Numbers with no source yet', check: 'Numbers that need checking', guess: 'Numbers that are guesses' } as Record<string, string>,
  },
  aboutTitle: 'About this page',
  aboutText:
    'The aim is to give people who were wrongly pointed out as the murderer some vindication, and to make an honest, transparent estimate. It is not meant as speculation, but to put numbers where there has been wild speculation. Evidence that cannot be put into numbers yet is listed under each suspect, under “Other evidence”, and is left out of the calculation until numbers can back it up. Every number and calculation is published openly, as open source, so that anyone can check, challenge and improve it. Nothing here is meant to misrepresent anyone; it is all done in good faith. Suggest improvements in the',
  aboutIssues: 'issues on GitHub',
  factsNote: 'These calculations are used below, in the probability calculation for each suspect.',
  comment: 'Comment',
  overlaps: 'Overlaps',
  sources: 'Sources',
  numberSources: 'Where each number comes from',
  formula: 'Formula',
  mathAndSources: 'Math and sources',
  numbersYouCanChange: 'Numbers you can change',
  info: 'Information',
  noInfo: 'No information yet.',
  pGuilty: 'Probability if guilty',
  pNotGuilty: 'Probability otherwise',
  factorHead: 'Factor',
  countedIn: (where: string) => `Already counted in ${where}.`,
  thePrior: 'the probability before the evidence',
  counted: 'Counted',
  notCounted: 'Not counted yet',
  notCountedNote: 'Not counted yet. It has no effect until there are numbers for it.',
  evidence: 'Evidence',
  otherEvidence: 'Other evidence',
  value: 'Value',
  unit: 'Unit',
  howSure: 'How sure',
  source: 'Source',
  noValue: 'no value',
  yes: 'Yes',
  no: 'No',
  rating: (r: string) => `Rating: ${r}.`,
  ratings: { high: 'high', medium: 'medium', low: 'low', veryLow: 'very low' } as Record<Rating, string>,
  profile: { born: 'Born', died: 'Died', age: 'Age in 1986', height: 'Height', weight: 'Weight', home: 'Home', missing: 'No source found' },
  status: { sourced: 'sourced', standin: 'stand-in source', rough: 'rough estimate', guess: 'guess', check: 'needs checking', needed: 'no source yet' } as Record<Status, string>,
  /** How one piece of evidence moves one person's probability, in plain words. */
  how: {
    expected: (name: string) => `If ${name} did it, this is what you’d expect.`,
    ifDid: (name: string, c: string) => `If ${name} did it, the probability of this is ${c}.`,
    otherwise: (c: string) => `Otherwise it is ${c}.`,
    otherwiseExpected: 'Otherwise it is what you’d expect too.',
    more: (n: string, name: string) => `So this is ${n} times more likely if it was ${name} than if it was someone else.`,
    less: (n: string, name: string) => `So this is ${n} times less likely if it was ${name} than if it was someone else.`,
    same: (name: string) => `This fits ${name} as well as the others, so it doesn’t change the probability that it was ${name}.`,
    rulesOut: (name: string) => `If ${name} did it, this couldn’t have happened, so it rules ${name} out.`,
    better: (n: string, name: string) => `This fits ${name} ${n} times better than the others.`,
    worse: (n: string, name: string) => `This fits ${name} ${n} times worse than the others.`,
  },
}

export type Ui = typeof en

const sv: Ui = {
  appTitle: 'Palme: bayesiansk modell över misstänkta',
  overview: 'Översikt',
  tree: 'Träd',
  calcError: 'Beräkningsfel',
  whoShot: 'Vem sköt Olof Palme?',
  intro:
    'Varje person börjar med en sannolikhet utifrån hur många män som kunde ha varit där. Varje bevis har sedan en faktor: hur många gånger mer sannolikt beviset är om det var den personen än om det var någon annan. Ändra siffrorna i en ruta så ser du faktorerna ändras; klicka på en rubrik för matematik och källor.',
  showMath: 'Visa matematiken',
  hideMath: 'Dölj matematiken',
  preset: 'Förval',
  custom: 'Eget',
  saveAs: 'Spara som…',
  delete: 'Ta bort',
  saveDialogTitle: 'Spara indata som förval',
  name: 'Namn',
  cancel: 'Avbryt',
  save: 'Spara',
  savedNote: 'Sparat i den här webbläsaren.',
  include: 'Ta med',
  language: 'Språk',
  close: 'Stäng',
  library: 'Källor',
  libraryTitle: 'Källor och genomgångar',
  writeUps: 'Genomgångar',
  writeUp: 'Genomgång',
  back: 'Tillbaka',
  updated: 'Uppdaterad',
  openSource: 'Öppna källan',
  usedBy: 'Används av',
  citedIn: 'Citeras i',
  readMore: 'Läs mer',
  sourceKind: { report: 'Utredning', article: 'Artikel', record: 'Polisens handling', bill: 'Proposition', website: 'Webbplats' },
  sharedEvidence: 'Gemensamma bevis',
  suspects: 'Misstänkta',
  parameters: 'Parametrar',
  workedExample: 'Räkneexempel',
  result: 'Resultat',
  who: 'Vem',
  atStart: 'Före bevisen',
  afterEvidence: 'Efter bevisen',
  total: 'totalt',
  probBefore: (name: string) => `Sannolikhet att det var ${name}, före bevisen`,
  chanceItWas: (name: string) => `Sannolikhet att det var ${name}`,
  chanceItWasNot: (name: string) => `Sannolikhet att det inte var ${name}`,
  chanceItWasAll: (name: string) => `Sannolikhet att det var ${name}, ensam eller i en konspiration`,
  expandNode: 'Visa vad den består av',
  collapseNode: 'Dölj vad den består av',
  ifHim: (x: string) => `Om han var gärningsmannen: ${x}`,
  ifSomeoneElse: (x: string) => `Om någon annan var gärningsmannen: ${x}`,
  restNote: 'Någon annan: alla andra som kan ha gjort det, viktade efter sannolikheten att var och en gjorde det, vid det här laget.',
  relativeNote: 'Jämfört med en given man.',
  ageChartTitle: 'Hur gammal vittnena sa att gärningsmannen var',
  ageChartNote: (sd: string, together: string) =>
    `Tunna kurvor: varje vittne, en klocka kring vad de sa, lika bred som hur fel ett vittne brukar ha (SD ${sd}); ett spann räknas som sin mitt. Var och en har arean 1. Tjock kurva: alla tillsammans (SD ${together}), också arean 1; inte mycket smalare, eftersom det de delar inte jämnas ut. Staplar: vad varje vittne sa. Streckade linjer: de misstänktas åldrar (Andersson: hur gammal han såg ut, från fotot från 1982).`,
  agePeak: (x: string) => `Topp ${x}`,
  ageWitnessDots: 'Vad de sa',
  ageOffBy: 'Fel (SD)',
  witness: 'Vittne',
  ageSaid: 'Sa',
  ageSaw: 'Såg',
  ageCounted: 'Räknas som',
  people: (n: string) => (n === '1' ? '1 person' : `${n} personer`),
  years: (n: string) => `${n} år`,
  guns: (n: string) => `${n} vapen`,
  handguns: (n: string) => `${n} handeldvapen`,
  revolvers357: (n: string) => (n === '1' ? '1 .357' : `${n} .357:or`),
  attacks: (n: string) => (n === '1' ? '1 attack' : `${n} attacker`),
  openQuestionsTitle: 'Öppna frågor',
  openQ: {
    intro:
      'Där vi vill ha mer underlag: frågor att utreda, siffror som är gissningar eller behöver kontrolleras, och bevis som ännu saknar siffror. Listorna över siffror och bevis uppdateras av sig själva när värden får källor. Svar, källor och förslag tas gärna emot i',
    research: 'Frågor att utreda',
    why: 'Varför det spelar roll',
    whoKnows: 'Vem som kan veta',
    numbers: 'Siffror det skulle ge',
    evidence: 'Bevis det skulle ändra',
    whatWeHave: 'Vad vi har nu',
    usedIn: 'Används i',
    about: 'Gäller',
    everyone: 'alla',
    notCounted: 'Bevis som inte räknas än',
    notCountedNote: 'De här påverkar inte resultatet förrän någon kan sätta siffror på dem: hur mycket mer sannolikt vart och ett är om personen gjorde det än om någon annan gjorde det.',
    numbersByStatus: { needed: 'Siffror som saknar källa', check: 'Siffror som behöver kontrolleras', guess: 'Siffror som är gissningar' },
  },
  factsTitle: 'Gemensamma beräkningar',
  factsNote: 'De här beräkningarna används nedan, i sannolikhetsberäkningen för varje misstänkt.',
  comment: 'Kommentar',
  overlaps: 'Överlapp',
  sources: 'Källor',
  numberSources: 'Var varje siffra kommer ifrån',
  formula: 'Formel',
  mathAndSources: 'Matematik och källor',
  numbersYouCanChange: 'Siffror du kan ändra',
  info: 'Information',
  noInfo: 'Ingen information ännu.',
  pGuilty: 'Sannolikhet om skyldig',
  pNotGuilty: 'Sannolikhet annars',
  factorHead: 'Faktor',
  countedIn: (where: string) => `Räknas redan i ${where}.`,
  thePrior: 'sannolikheten före bevisen',
  counted: 'Räknas',
  notCounted: 'Räknas inte än',
  notCountedNote: 'Räknas inte än. Det har ingen effekt tills det finns siffror.',
  evidence: 'Bevis',
  otherEvidence: 'Övriga bevis',
  aboutTitle: 'Om sidan',
  aboutText:
    'Syftet är att ge upprättelse åt dem som felaktigt pekats ut som mördaren, och att göra en ärlig och öppen uppskattning. Det är inte tänkt som spekulation, utan som siffror där det har spekulerats vilt. Bevis som ännu inte kan uttryckas i siffror listas under varje misstänkt, under ”Övriga bevis”, och räknas inte in förrän siffror kan backa upp dem. Alla siffror och beräkningar publiceras öppet, som öppen källkod, så att vem som helst kan granska, ifrågasätta och förbättra dem. Inget här är tänkt att ge en felaktig bild av någon; allt är gjort i god tro. Föreslå förbättringar i',
  aboutIssues: 'ärendena (issues) på GitHub',
  value: 'Värde',
  unit: 'Enhet',
  howSure: 'Hur säkert',
  source: 'Källa',
  noValue: 'inget värde',
  yes: 'Ja',
  no: 'Nej',
  rating: (r: string) => `Tillförlitlighet: ${r}.`,
  ratings: { high: 'hög', medium: 'medel', low: 'låg', veryLow: 'mycket låg' },
  profile: { born: 'Född', died: 'Död', age: 'Ålder 1986', height: 'Längd', weight: 'Vikt', home: 'Bostad', missing: 'Ingen källa hittad' },
  status: { sourced: 'källbelagd', standin: 'ersättningskälla', rough: 'grov uppskattning', guess: 'gissning', check: 'behöver kontrolleras', needed: 'källa saknas' },
  how: {
    expected: (name: string) => `Om ${name} gjorde det är detta vad man kan vänta sig.`,
    ifDid: (name: string, c: string) => `Om ${name} gjorde det är sannolikheten för detta ${c}.`,
    otherwise: (c: string) => `Annars är den ${c}.`,
    otherwiseExpected: 'Annars är det också vad man kan vänta sig.',
    more: (n: string, name: string) => `Detta är alltså ${n} gånger mer sannolikt om det var ${name} än om det var någon annan.`,
    less: (n: string, name: string) => `Detta är alltså ${n} gånger mindre sannolikt om det var ${name} än om det var någon annan.`,
    same: (name: string) => `Detta passar ${name} lika bra som de andra, så det ändrar inte sannolikheten att det var ${name}.`,
    rulesOut: (name: string) => `Om ${name} gjorde det kunde detta inte ha hänt, så det utesluter ${name}.`,
    better: (n: string, name: string) => `Detta passar ${name} ${n} gånger bättre än de andra.`,
    worse: (n: string, name: string) => `Detta passar ${name} ${n} gånger sämre än de andra.`,
  },
}

export const UI: Record<Lang, Ui> = { en, sv }

export interface I18n {
  lang: Lang
  setLang: (l: Lang) => void
  /** Text in the current language. */
  t: (text: Text | undefined) => string
  ui: Ui
  f: Format
}

export function makeI18n(lang: Lang, setLang: (l: Lang) => void): I18n {
  return { lang, setLang, t: (x) => translate(x, lang), ui: UI[lang], f: makeFormat(lang) }
}

export const I18nContext = createContext<I18n>(makeI18n(DEFAULT_LANG, () => {}))

export const useI18n = () => useContext(I18nContext)
