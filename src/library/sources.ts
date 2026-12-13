import { tx } from '../i18n'
import type { Source } from './types'

/** Every source the model's numbers rest on. Add new ones here and refer to them by id. */
export const SOURCES: Source[] = [
  {
    id: 'police-2008-andersson-death',
    kind: 'record',
    title: 'PM ”Dödsfall / självmord”, IVA 16636-17, med primärrapport, anmälan och händelserapport (KC-Polis)',
    author: 'Rikskriminalpolisen, Palmeenheten',
    date: '2008-11-28',
    url: 'https://wpu.nu/images/4/41/Pol-2008-11-28_IVA16636-17_IVA_16636-17_PM_CA_Sj_lvmord.pdf',
    note: tx(
      'Police papers on Christer Andersson’s death on 12 August 2008: the 112 call at 02:37 from someone almost sure he had taken his life, police at the door at 03:17, a loud thud about 03:27–03:30, found dead at 04:06. The caller and the reason for the call are blacked out.',
      'Polisens handlingar om Christer Anderssons död den 12 augusti 2008: 112-samtalet kl. 02.37 från någon som var nästan säker på att han tagit sitt liv, polisen vid dörren kl. 03.17, en kraftig duns cirka kl. 03.27–03.30, hittad död kl. 04.06. Den som ringde och skälet till samtalet är maskerade.',
    ),
  },
  {
    id: 'sou-1989-44',
    kind: 'report',
    title: 'SOU 1989:44, Översyn av vapenlagstiftningen: slutbetänkande',
    author: 'Vapenlagsutredningen',
    date: '1989-06',
    url: 'https://lagen.nu/sou/1989:44',
    note: tx(
      'Government inquiry into the gun laws. Licensed and illegal guns in Sweden, thefts, and illegal guns in fatal violence in Stockholm. Page numbers are from the lagen.nu text.',
      'Statlig utredning om vapenlagstiftningen. Licensierade och illegala vapen i Sverige, stölder och illegala vapen vid dödligt våld i Stockholm. Sidnumren är från texten på lagen.nu.',
    ),
  },
  {
    id: 'sou-1999-88',
    kind: 'report',
    title: 'SOU 1999:88, Brottsutredningen efter mordet på statsminister Olof Palme',
    author: 'Granskningskommissionen',
    date: '1999',
    url: 'https://data.riksdagen.se/dokument/GNB388d1.text',
    note: tx(
      'The 1999 Review Commission. The test-firing of licensed revolvers, the witnesses’ description, and the 1988 police memo on stolen .357s.',
      'Granskningskommissionen 1999. Provskjutningen av licensierade revolvrar, vittnenas signalement och polisens PM från 1988 om stulna .357:or.',
    ),
  },
  {
    id: 'svt-2011-illegal-guns',
    kind: 'article',
    title: 'Illegala vapen i Sverige ökar',
    author: 'TT/SVT',
    date: '2011-07-27',
    url: 'https://www.svt.se/nyheter/utrikes/illegala-vapen-i-sverige-okar',
    note: tx('Leif G W Persson’s estimate of illegal guns in 2011. Later context, not 1986.', 'Leif G W Perssons uppskattning av illegala vapen 2011. Senare sammanhang, inte 1986.'),
  },
  {
    id: 'swedishprepper-2015',
    kind: 'article',
    title: 'Skräcken: 1,9 miljoner legala vapen i Sverige',
    author: 'Swedish Prepper',
    date: '2015-08-25',
    url: 'https://www.swedishprepper.com/2015/08/25/skracken-19-miljoner-legala-vapen-i-sverige/',
    note: tx(
      'About 1.9 million licensed guns in 2015, of which about 110,000 pistols and revolvers. A blog; the source of the figures is not given.',
      'Ungefär 1,9 miljoner licensierade vapen 2015, varav ungefär 110 000 pistoler och revolvrar. En blogg; källan till siffrorna anges inte.',
    ),
  },
  {
    id: 'svenskjakt-rps-1995',
    kind: 'article',
    title: 'Svensk Jakt, om RPS-rapporten Illegala vapen (1995)',
    author: 'Svensk Jakt',
    url: 'https://svenskjakt.se/wp-content/uploads/converted_files/19851/19851-cpdf-1.pdf',
    note: tx(
      'Reports that the police report Illegala vapen (RPS, 1995) found pistols and revolvers the most common guns in crime. The 1990s, not 1986.',
      'Återger att polisrapporten Illegala vapen (RPS, 1995) fann pistoler och revolvrar vara de vanligaste vapnen vid brott. 1990-talet, inte 1986.',
    ),
  },
  {
    id: 'prop-1990-91-130',
    kind: 'bill',
    title: 'Proposition 1990/91:130, om ändringar i vapenlagen',
    date: '1991',
    url: 'https://www.riksdagen.se/sv/dokument-och-lagar/dokument/proposition/om-ansdringar-i-vapenlagen-19731176-mm_GE03130/html/',
    note: tx('The bill that followed SOU 1989:44. The visible part has no figures.', 'Propositionen som följde på SOU 1989:44. Den synliga delen har inga siffror.'),
  },
]
