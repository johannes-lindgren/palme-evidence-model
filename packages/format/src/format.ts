type Lang = 'sv' | 'en'

/** The app's one precision: every number a reader sees is written to this many significant figures. */
export const SIGNIFICANT = 4

/** A number rounded to the app's significant figures (484.3 → 484, 17,964 → 17,960). */
export function significant(x: number): number {
  return x === 0 || !Number.isFinite(x) ? x : Number(x.toPrecision(SIGNIFICANT))
}

/** A number as plain digits for a formula: significant figures, no grouping, a decimal point ("484", "0.002066"). */
export function plainNumber(x: number): string {
  return String(significant(x))
}

export interface Format {
  /** Probability as a percentage, with more digits for small values. */
  pct: (p: number) => string
  /** Compact number, to the app's significant figures; below 0.01 or from 10,000 in scientific notation ("3.14 × 10⁻³"). */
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
  /** A number to the app's significant figures, trailing zeros dropped, large ones grouped ("4.412", "484", "17,960"). */
  const sig = (y: number) => {
    const r = significant(y)
    return Math.abs(r) >= 1000 ? group(r) : dec(String(r))
  }
  /** A factor's size. */
  const part = sig

  const pct = (p: number) => {
    if (p === 0) return percent('0')
    if (p < 0.0001) return percent(`<${dec('0.01')}`)
    return percent(dec((p * 100).toFixed(p < 0.01 ? 3 : 2)))
  }
  const num = (x: number) => {
    if (!Number.isFinite(x)) return '–'
    if (x === 0) return '0'
    // Checked after rounding, so 9,999.9 is "1 × 10⁴", not "10000".
    const r = significant(x)
    if (Math.abs(r) >= 0.01 && Math.abs(r) < 10000) return dec(String(r))
    const a = Math.abs(x)
    // Scientific notation as people write it: "3.14 × 10⁻³", not "3.14e-3".
    let e = Math.floor(Math.log10(a))
    let m = Number((x / Math.pow(10, e)).toFixed(SIGNIFICANT - 1))
    if (Math.abs(m) >= 10) [m, e] = [m / 10, e + 1]
    const sup = String(e).replace(/[-0-9]/g, (c) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(c)])
    return `${dec(String(m))} × 10${sup}`
  }
  const frac = (p: number) => {
    if (!Number.isFinite(p)) return '–'
    if (p === 0) return '0'
    if (p >= 0.1) return dec(String(significant(p)))
    return `1/${sig(1 / p)}`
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
    return sig(x)
  }
  const chance = (p: number) => {
    if (!Number.isFinite(p)) return '–'
    if (p <= 0) return percent('0')
    // 1 in N, N to the app's significant figures (1 in 484, 1 in 17,960).
    if (p < 0.01) return (lang === 'sv' ? '1 på ' : '1 in ') + sig(1 / p)
    if (p >= 1) return percent('100')
    if (p > 0.9999) return percent(`> ${dec('99.99')}`)
    // From 99.5%, so it is never rounded up to a certain-looking 100%.
    if (p >= 0.995) return percent(dec((p * 100).toFixed(2)))
    return percent(dec(String(Number((p * 100).toFixed(p < 0.1 ? 1 : 0)))))
  }
  const count = (x: number) => {
    if (!Number.isFinite(x)) return '–'
    if (Math.abs(x - Math.round(x)) < 1e-6) return group(x)
    // Significant figures, trailing zeros dropped, but at least one decimal (1.0, not 1, for 1.00001).
    const r = significant(x)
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
