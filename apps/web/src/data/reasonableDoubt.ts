/**
 * "Beyond reasonable doubt" has no number in law: neither Swedish nor US courts give one.
 * These are the numbers people outside the courts have given it, each with where it is said.
 */
import { tx, type Text } from '../i18n'

export interface DoubtThreshold {
  id: string
  name: Text
  /** The certainty it asks for, 0–1. */
  p: number
  /** What the number is, in a few words. */
  note: Text
  /** Where it is said: the original text, or the survey. */
  url: string
}

const JUDICATURE = 'https://judicature.duke.edu/articles/legal-standards-by-the-numbers/'
const SIMON_MAHAN =
  'https://core-prod.cambridgecore.org/core/services/aop-cambridge-core/content/view/E4624857DBF7560E0F4D50D40B2FF458/S0023921600015279a.pdf/quantifying-burdens-of-proof-a-view-from-the-bench-the-jury-and-the-classroom.pdf'
export const BLACKSTONE_RATIO = 'https://en.wikipedia.org/wiki/Blackstone%27s_ratio'

/** A saying "better n guilty go free than one innocent suffer", read as a rule: convict when at least n ÷ (n + 1) sure. */
const ratio = (n: number) => n / (n + 1)

export const DOUBT_THRESHOLDS: DoubtThreshold[] = [
  { id: 'jurors', name: tx('Jurors', 'Jurymedlemmar'), p: 0.79, note: tx('survey, Simon & Mahan 1971', 'enkät, Simon & Mahan 1971'), url: SIMON_MAHAN },
  { id: 'hale', name: tx('Hale', 'Hale'), p: ratio(5), note: tx('5 guilty go free per innocent', '5 skyldiga går fria per oskyldig'), url: BLACKSTONE_RATIO },
  { id: 'judges', name: tx('Judges', 'Domare'), p: 0.9, note: tx('three US surveys, 89–90%', 'tre amerikanska enkäter, 89–90 %'), url: JUDICATURE },
  {
    id: 'blackstone',
    name: tx('Blackstone', 'Blackstone'),
    p: ratio(10),
    note: tx('10 guilty go free per innocent', '10 skyldiga går fria per oskyldig'),
    url: 'https://avalon.law.yale.edu/18th_century/blackstone_bk4ch27.asp',
  },
  {
    id: 'fortescue',
    name: tx('Fortescue', 'Fortescue'),
    p: ratio(20),
    note: tx('20 per innocent', '20 per oskyldig'),
    url: 'https://archive.org/stream/delaudibusleguma00fortuoft/delaudibusleguma00fortuoft_djvu.txt',
  },
  {
    id: 'franklin',
    name: tx('Franklin', 'Franklin'),
    p: ratio(100),
    note: tx('100 per innocent', '100 per oskyldig'),
    url: 'https://founders.archives.gov/documents/Franklin/01-43-02-0335',
  },
  { id: 'maimonides', name: tx('Maimonides', 'Maimonides'), p: ratio(1000), note: tx('1,000 per innocent', '1 000 per oskyldig'), url: BLACKSTONE_RATIO },
]

/** The sources, for the footnote. */
export const DOUBT_SOURCES: { label: Text; url: string }[] = [
  { label: tx('Hansberry et al., Judicature 2016 (also reports McCauliff 1982)', 'Hansberry m.fl., Judicature 2016 (redovisar även McCauliff 1982)'), url: JUDICATURE },
  { label: tx('Simon & Mahan 1971', 'Simon & Mahan 1971'), url: SIMON_MAHAN },
  { label: tx("Blackstone's ratio (overview; source for Hale and Maimonides)", 'Blackstones kvot (översikt; källa för Hale och Maimonides)'), url: BLACKSTONE_RATIO },
  { label: tx('Blackstone, Commentaries IV.27 (1769)', 'Blackstone, Commentaries IV.27 (1769)'), url: 'https://avalon.law.yale.edu/18th_century/blackstone_bk4ch27.asp' },
  { label: tx('Fortescue, De Laudibus Legum Angliae ch. 27 (c. 1470)', 'Fortescue, De Laudibus Legum Angliae kap. 27 (ca 1470)'), url: 'https://archive.org/stream/delaudibusleguma00fortuoft/delaudibusleguma00fortuoft_djvu.txt' },
  { label: tx('Franklin to Benjamin Vaughan, 14 March 1785', 'Franklin till Benjamin Vaughan, 14 mars 1785'), url: 'https://founders.archives.gov/documents/Franklin/01-43-02-0335' },
  { label: tx('NJA 2009 s. 447', 'NJA 2009 s. 447'), url: 'https://lagen.nu/dom/nja/2009s447' },
  { label: tx('Victor v. Nebraska (1994)', 'Victor v. Nebraska (1994)'), url: 'https://supreme.justia.com/cases/federal/us/511/1/' },
]
