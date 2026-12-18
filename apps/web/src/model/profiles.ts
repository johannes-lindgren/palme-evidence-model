import { tx, type Text } from '../i18n'

/** A photo under public/photos/. */
export interface Photo {
  /** Path under public/, e.g. "photos/engstrom.jpg". */
  src: string
  caption: Text
  /** Full credit line: the photographer if known, otherwise where the image was found. */
  credit: Text
  sourceUrl: string
  /** CSS object-position, to frame the person when the picture holds more than him. */
  position?: string
}

/** How far a source's claim can be trusted; see docs/sources.md. */
export type Rating = 'high' | 'medium' | 'low' | 'veryLow'

/** A source, shown as a numbered footnote. */
export interface Source {
  title: Text
  url?: string
  rating: Rating
}

/** One profile fact with its sources. Null when no source gives it. */
export type Fact = { value: Text; sources: Source[] } | null

/** The profile: born, died, age, height, weight, where he lived. */
export interface Profile {
  born: Fact
  died: Fact
  age: Fact
  height: Fact
  weight: Fact
  home: Fact
}

const WPU = 'https://wpu.nu/images'

// Every fact below is traced to its original source in docs/sources.md.

const A_BORN: Source = {
  title: tx(
    'Police memo on a phoned-in tip, 29 August 2019 (IVA 16636-22): “Christer är född 1952”. The full birth date is in Sveriges dödbok, which we have not reached.',
    'Polis-PM om ett inringt tips, 29 augusti 2019 (IVA 16636-22): ”Christer är född 1952”. Det fullständiga födelsedatumet finns i Sveriges dödbok, som vi inte har nått.',
  ),
  url: `${WPU}/a/a3/Pol-2019-08-29_IVA16636-22_tips-f%C3%B6rh%C3%B6r-CAs-kusin-Lennart-och-dennes-sambo-ang-CA-erk%C3%A4nnade.pdf`,
  rating: 'low',
}
const A_DEATH: Source = {
  title: tx(
    'Police memo “Dödsfall / självmord”, 28 November 2008 (IVA 16636-17), with the death report.',
    'Polisens PM ”Dödsfall / självmord”, 28 november 2008 (IVA 16636-17), med dödsfallsanmälan.',
  ),
  url: `${WPU}/4/41/Pol-2008-11-28_IVA16636-17_IVA_16636-17_PM_CA_Sj_lvmord.pdf`,
  rating: 'high',
}
const A_1995: Source = {
  title: tx('Police interview with Christer Andersson, 17 January 1995 (IVA 16636-D). His own statement.', 'Polisförhör med Christer Andersson, 17 januari 1995 (IVA 16636-D). Hans egen uppgift.'),
  url: `${WPU}/6/64/Pol-1994-01-11_1200_IVA-16636-D_Christer_Andersson_F%C3%B6rh%C3%B6r_om_revolver.pdf`,
  rating: 'medium',
}
const A_2007: Source = {
  title: tx('Police interview with Christer Andersson, 7 February 2007 (IVA 16636-N). His own statement.', 'Polisförhör med Christer Andersson, 7 februari 2007 (IVA 16636-N). Hans egen uppgift.'),
  url: `${WPU}/a/a9/Pol-2007-02-07_1215-IVA-16636-N_F%C3%B6rh%C3%B6r_med_Christer_Andersson.pdf`,
  rating: 'medium',
}
const A_1994: Source = {
  title: tx(
    'Police interview with Christer Andersson, January 1994 (IVA 16636-C): “normal kroppsbyggnad”, 185 cm. His own statement.',
    'Polisförhör med Christer Andersson, januari 1994 (IVA 16636-C): ”normal kroppsbyggnad”, 185 cm. Hans egen uppgift.',
  ),
  url: 'https://wpu.nu/wiki/Special:FilePath/Pol-1994-01-11_1200_IVA-16636-C_Christer_Andersson_F%C3%B6rh%C3%B6r_om_mordkv%C3%A4llen.pdf',
  rating: 'medium',
}
const A_BROTHER: Source = {
  title: tx(
    'Police interview with his brother, 26 January 1995 (IVA 16644-A): “Från Hälsingegatan flyttade han till … Västerhaninge”.',
    'Polisförhör med hans bror, 26 januari 1995 (IVA 16644-A): ”Från Hälsingegatan flyttade han till … Västerhaninge”.',
  ),
  url: 'https://wpu.nu/wiki/Special:FilePath/IVA_16644_A-C_F%C3%B6rh%C3%B6r_KA.pdf',
  rating: 'medium',
}
const E_ESTATE: Source = {
  title: tx(
    'Estate inventory (bouppteckning), 19 September 2000, in the police financial report E63-42: “född den 26 februari 1934, avliden de[n] 26 juni 2000”.',
    'Bouppteckning, 19 september 2000, i polisens finansiella utredning E63-42: ”född den 26 februari 1934, avliden de[n] 26 juni 2000”.',
  ),
  url: `${WPU}/e/e7/Pol-2020-02-20_E63-42_finansiell-utredning-ver-2-samt-bouppteckning.pdf`,
  rating: 'high',
}
const E_MARCH: Source = {
  title: tx('Police telephone interview with Stig Engström, 10 March 1986 (E63-00-A). His own statement.', 'Polisens telefonförhör med Stig Engström, 10 mars 1986 (E63-00-A). Hans egen uppgift.'),
  url: `${WPU}/c/c3/Pol-1986-03-10_09.52_E63-00-A_Stig_Engstr%C3%B6m.pdf`,
  rating: 'medium',
}
const E_APRIL: Source = {
  title: tx('Police interview with Stig Engström, 25 April 1986 (E63-C). His own words: “jag bor i Täby”.', 'Polisförhör med Stig Engström, 25 april 1986 (E63-C). Hans egna ord: ”jag bor i Täby”.'),
  url: `${WPU}/e/e5/Pol-1986-04-25_0900_E63-C_F%C3%B6rh%C3%B6r_med_Stig_Engstr%C3%B6m.pdf`,
  rating: 'medium',
}

const P_JUDGMENT: Source = {
  title: tx(
    'Stockholms tingsrätt, judgment of 27 July 1989 (DB 334), header with his personal identity number and address.',
    'Stockholms tingsrätt, dom 27 juli 1989 (DB 334), huvud med personnummer och adress.',
  ),
  url: `${WPU}/2/26/Pol-1989-07-27_KH12582-00_%C3%A5klTingsr%C3%A4ttens_dom_mot_CP.pdf`,
  rating: 'high',
}
const P_DEATH: Source = {
  title: tx(
    'Karolinska hospital spokeswoman Inger Rosell, on record to the Associated Press, 29 September 2004.',
    'Karolinska sjukhusets presstalesperson Inger Rosell, till Associated Press, 29 september 2004.',
  ),
  url: 'https://www.nbcnews.com/news/amp/wbna6132839',
  rating: 'medium',
}
const P_HEIGHT: Source = {
  title: tx('Police interview with the witness Göte Forsgren, 7 March 1989 (KD11339-00-A). His estimate.', 'Polisförhör med vittnet Göte Forsgren, 7 mars 1989 (KD11339-00-A). Hans uppskattning.'),
  url: `${WPU}/e/e6/Pol-1989-03-07_KD11339-00-A_F%C3%B6rh%C3%B6r_med_G%C3%B6te_Forsgren_om_CP.pdf`,
  rating: 'low',
}
const P_1986: Source = {
  title: tx(
    'Police memo on a visit to him at his home, 26 May 1986 (KD10405-A). He said he took the commuter train home to Rotebro on the night of the murder.',
    'Polis-PM om ett besök hos honom i hans bostad, 26 maj 1986 (KD10405-A). Han sa att han tog pendeln hem till Rotebro mordnatten.',
  ),
  url: `${WPU}/8/8f/Pol-1986-05-20_KF10405-A_PM_%C3%B6ver_bes%C3%B6k_hos_Christer_Pettersson_.pdf`,
  rating: 'medium',
}
const P_1987: Source = {
  title: tx('Police phone interview with him, 23 April 1987 (KD10405-00-B), header with his address.', 'Polisens telefonförhör med honom, 23 april 1987 (KD10405-00-B), huvud med hans adress.'),
  url: `${WPU}/6/6a/Pol-1987-04-23_1310_KD10405-00-B_Telf%C3%B6rh%C3%B6r_med_Christer_Pettersson.pdf`,
  rating: 'medium',
}

export const profiles: Record<string, Profile> = {
  andersson: {
    born: { value: '1952', sources: [A_BORN] },
    died: { value: tx('12 August 2008', '12 augusti 2008'), sources: [A_DEATH] },
    // Only the birth year is known, so he was 33 or 34 on 28 February 1986.
    age: { value: tx('33 or 34', '33 eller 34'), sources: [A_BORN] },
    height: { value: '185 cm', sources: [A_1994, A_1995] },
    weight: null,
    home: { value: 'Hälsingegatan, Vasastan, Stockholm', sources: [A_BROTHER, A_2007] },
  },
  engstrom: {
    born: { value: tx('26 February 1934', '26 februari 1934'), sources: [E_ESTATE] },
    died: { value: tx('26 June 2000', '26 juni 2000'), sources: [E_ESTATE] },
    age: { value: '52', sources: [E_MARCH] },
    height: { value: '182 cm', sources: [E_MARCH] },
    weight: { value: tx('Just over 80 kg', 'Drygt 80 kg'), sources: [E_MARCH] },
    home: { value: 'Täby', sources: [E_APRIL] },
  },
  pettersson: {
    born: { value: tx('23 April 1947', '23 april 1947'), sources: [P_JUDGMENT] },
    died: { value: tx('29 September 2004', '29 september 2004'), sources: [P_DEATH] },
    // Worked out from the birth date, so it shares its source.
    age: { value: '38', sources: [P_JUDGMENT] },
    height: { value: tx('About 185 cm (a witness’s estimate)', 'Omkring 185 cm (ett vittnes uppskattning)'), sources: [P_HEIGHT] },
    weight: null,
    home: { value: 'Kung Hans väg 35 A, Rotebro, Sollentuna', sources: [P_1986, P_1987, P_JUDGMENT] },
  },
}

/** Andersson: his 1982 passport photo, the closest to the murder found (wpu.nu's file history: "Passfoto från 1982"). */
export const photos: Record<string, Photo> = {
  andersson: {
    src: 'photos/andersson-1982.png',
    caption: tx('Christer Andersson, passport photo, 1982', 'Christer Andersson, passfoto, 1982'),
    credit: tx('Passport photo from 1982, via wpu.nu.', 'Passfoto från 1982, via wpu.nu.'),
    sourceUrl: 'https://wpu.nu/wiki/Fil:Avatar_Christer_Andersson.png',
  },
  engstrom: {
    src: 'photos/engstrom.jpg',
    caption: tx('Stig Engström outside Skandia, 7 April 1986', 'Stig Engström utanför Skandia, 7 april 1986'),
    credit: tx('Photo: Göran Ärnbäck, Expressen, 7 April 1986.', 'Foto: Göran Ärnbäck, Expressen, 7 april 1986.'),
    sourceUrl: 'https://app.tt.se/bildobjekt/image/sdlonbP9tcgpOY',
    position: '50% 0%',
  },
  pettersson: {
    src: 'photos/pettersson.jpg',
    caption: tx('Christer Pettersson', 'Christer Pettersson'),
    credit: tx('Image from an SVT article (2018), which does not name the photographer.', 'Bild ur en artikel från SVT (2018), som inte anger fotografen.'),
    sourceUrl: 'https://www.svt.se/special/christer-petterssons-bortglomda-agodelar/',
    position: '50% 20%',
  },
}

/**
 * Every profile source once, with an id for the sources page and its footnotes, and the suspects whose profile cites
 * it. In the order the profiles cite them.
 */
export const PROFILE_SOURCES: { id: string; source: Source; suspects: string[] }[] = (() => {
  const list: { id: string; source: Source; suspects: string[] }[] = []
  for (const [suspect, p] of Object.entries(profiles))
    for (const fact of [p.born, p.died, p.age, p.height, p.weight, p.home])
      for (const s of fact?.sources ?? []) {
        const known = list.find((x) => x.source === s)
        if (!known) list.push({ id: `profile-${list.length + 1}`, source: s, suspects: [suspect] })
        else if (!known.suspects.includes(suspect)) known.suspects.push(suspect)
      }
  return list
})()

/** A profile source's id (see PROFILE_SOURCES). */
export const profileSourceId = (s: Source): string => PROFILE_SOURCES.find((x) => x.source === s)!.id
