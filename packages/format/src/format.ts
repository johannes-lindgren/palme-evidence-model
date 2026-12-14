type Lang = 'sv' | 'en'

function sig2(x: number): number {
  if (x === 0 || !Number.isFinite(x)) return x
  const p = Math.pow(10, Math.floor(Math.log10(Math.abs(x))) - 1)
  return Math.round(x / p) * p
}

export interface Format {
  /** Probability as a percentage, with more digits for small values. */
  pct: (p: number) => string
  /** Compact number, three digits; below 0.01 or from 10,000 in scientific notation ("3.14 × 10⁻³"). */
  num: (x: number) => string
  /** Probability as a fraction for small values ("1/3,600") and a decimal otherwise ("0.25", "1"). */
  frac: (p: number) => string
  /** A multiplying factor: "×65,000", "×1.4", "÷19". */
  factor: (x: number) => string
  /** A factor as a value, in words: "33× likelier", "50× less likely" (Swedish "33 ggr troligare"). */
  likelier: (x: number) => string
  /** An input value as typed: "0.01" / "0,01", "550000". */
  value: (x: number) => string
  /** A chance in plain words: "1 in 3,600" when small, otherwise a percentage ("43%", "> 99.99%"). */
  chance: (p: number) => string
  /** How many times: "3.8", "39,000". */
  times: (x: number) => string
  /**
   * A count of things (people, guns), always as a decimal: whole counts exactly ("483", "14,000"), others to four
   * significant figures, trailing zeros dropped ("1.006", "0.002079", "16.2"), so a small addition still shows.
   */
  count: (x: number) => string
  /** Whole numbers exactly ("8,358,139"), others to three significant figures ("1.25"); the language's separators. */
  sig3: (x: number) => string
  /** Rounded to a number of decimals, trailing zeros dropped ("40.5", "40"); the language's decimal mark. */
  round: (x: number, decimals: number) => string
  /** An input as typed, large whole numbers grouped so they read ("550,000"; "0.01" as typed). */
  typed: (x: number) => string
}

/** Number formats for one language. Swedish uses a decimal comma, space-grouped thousands and "96,18 %". */
export function makeFormat(lang: Lang): Format {
  const dec = (s: string) => (lang === 'sv' ? s.replace('.', ',') : s)
  const group = (x: number) => Math.round(x).toLocaleString(lang === 'sv' ? 'sv-SE' : 'en')
  const percent = (s: string) => (lang === 'sv' ? `${s} %` : `${s}%`)
  /** A factor's size: two decimals near 1, one below 10 (9.95 and up rounds to "10", not "10.0"), then two significant figures. */
  const part = (y: number) => (y < 9.95 ? dec(y.toFixed(y < 1.1 ? 2 : 1)) : group(sig2(y)))

  const pct = (p: number) => {
    if (p === 0) return percent('0')
    if (p < 0.0001) return percent(`<${dec('0.01')}`)
    return percent(dec((p * 100).toFixed(p < 0.01 ? 3 : 2)))
  }
  const num = (x: number) => {
    if (!Number.isFinite(x)) return '–'
    if (x === 0) return '0'
    // Checked after rounding, so 9,999.9 is "1 × 10⁴", not "10000".
    const r = Number(x.toPrecision(3))
    if (Math.abs(r) >= 0.01 && Math.abs(r) < 10000) return dec(String(r))
    const a = Math.abs(x)
    // Scientific notation as people write it: "3.14 × 10⁻³", not "3.14e-3".
    let e = Math.floor(Math.log10(a))
    let m = Number((x / Math.pow(10, e)).toFixed(2))
    if (Math.abs(m) >= 10) [m, e] = [m / 10, e + 1]
    const sup = String(e).replace(/[-0-9]/g, (c) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(c)])
    return `${dec(String(m))} × 10${sup}`
  }
  const frac = (p: number) => {
    if (!Number.isFinite(p)) return '–'
    if (p === 0) return '0'
    if (p >= 0.1) return dec(String(Number(p.toFixed(2))))
    return `1/${group(sig2(1 / p))}`
  }
  const factor = (x: number) => {
    if (!Number.isFinite(x) || x <= 0) return '–'
    return x >= 1 ? `×${part(x)}` : `÷${part(1 / x)}`
  }
  const likelier = (x: number) => {
    if (!Number.isFinite(x) || x <= 0) return '–'
    // Exactly 1 (e.g. evidence switched off): neither likelier nor less likely.
    if (x === 1) return lang === 'sv' ? '1 gång så troligt' : '1× as likely'
    if (lang === 'sv') return x >= 1 ? `${part(x)} ggr troligare` : `${part(1 / x)} ggr mindre troligt`
    return x >= 1 ? `${part(x)}× likelier` : `${part(1 / x)}× less likely`
  }
  const value = (x: number) => (Number.isFinite(x) ? dec(String(x)) : '')
  const times = (x: number) => {
    if (!Number.isFinite(x)) return '–'
    // Below 9.95, so 9.99 is "10", not "10.0".
    return x < 9.95 ? dec(x.toFixed(1)) : group(sig2(x))
  }
  const chance = (p: number) => {
    if (!Number.isFinite(p)) return '–'
    if (p <= 0) return percent('0')
    // Under 1,000 to the whole number (1 in 484, as a sum written next to it gives), from there two figures (1 in 18,000).
    if (p < 0.01) return (lang === 'sv' ? '1 på ' : '1 in ') + group(1 / p < 999.5 ? Math.round(1 / p) : sig2(1 / p))
    if (p >= 1) return percent('100')
    if (p > 0.9999) return percent(`> ${dec('99.99')}`)
    // From 99.5%, so it is never rounded up to a certain-looking 100%.
    if (p >= 0.995) return percent(dec((p * 100).toFixed(2)))
    return percent(dec(String(Number((p * 100).toFixed(p < 0.1 ? 1 : 0)))))
  }
  const count = (x: number) => {
    if (!Number.isFinite(x)) return '–'
    if (Math.abs(x - Math.round(x)) < 1e-6) return group(x)
    // Four significant figures, trailing zeros dropped, but at least one decimal (1.0, not 1, for 1.00001).
    const r = Number(x.toPrecision(4))
    if (Math.abs(r) >= 1000) return group(r)
    const s = String(r)
    return dec(s.includes('.') ? s : `${s}.0`)
  }
  const locale = lang === 'sv' ? 'sv-SE' : 'en-GB'
  const sig3 = (x: number) => (Number.isInteger(x) ? x : Number(x.toPrecision(3))).toLocaleString(locale)
  const round = (x: number, decimals: number) => dec(String(Math.round(x * 10 ** decimals) / 10 ** decimals))
  const typed = (x: number) => (!Number.isFinite(x) ? '' : Number.isInteger(x) && Math.abs(x) >= 10000 ? x.toLocaleString(locale) : value(x))
  return { pct, num, frac, factor, likelier, value, chance, times, count, sig3, round, typed }
}

/** Parse a typed number; accepts a decimal comma and spaces between digit groups. */
export function parseNumber(s: string): number | null {
  const clean = s.replace(/[\s ]/g, '').replace(',', '.')
  if (clean === '') return null
  const x = Number(clean)
  return Number.isFinite(x) ? x : null
}

// English defaults, for tests and code outside React.
export const { pct, num, frac, factor } = makeFormat('en')
