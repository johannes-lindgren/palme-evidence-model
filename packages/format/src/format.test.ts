import { describe, expect, it } from 'vitest'
import { factor, frac, makeFormat, num, parseNumber } from './index'

describe('frac', () => {
  it('writes small probabilities as 1/N to four significant figures', () => {
    expect(frac(1 / 3600)).toBe('1/3,600')
    expect(frac(1.54e-5)).toBe('1/64,940')
  })
  it('writes larger probabilities as decimals', () => {
    expect(frac(1)).toBe('1')
    expect(frac(0.25)).toBe('0.25')
  })
})

describe('count', () => {
  const en = makeFormat('en')
  const sv = makeFormat('sv')
  it('writes whole counts exactly and others to four significant figures, as decimals', () => {
    expect(en.count(483)).toBe('483')
    expect(en.count(14000.000000000002)).toBe('14,000')
    expect(en.count(4.83)).toBe('4.83')
    expect(en.count(16.2)).toBe('16.2')
    expect(en.count(13987.3)).toBe('13,990')
    expect(en.count(1.0059 / 484)).toBe('0.002078')
    expect(en.count(0.5)).toBe('0.5')
    expect(sv.count(0.0021)).toBe('0,0021')
  })
  it('keeps a small addition visible, and a decimal where the count is not whole', () => {
    expect(en.count(1.0059)).toBe('1.006')
    expect(en.count(1 + 1.0059 / 484)).toBe('1.002')
    expect(en.count(1.00001)).toBe('1.0')
    expect(sv.count(1.0059)).toBe('1,006')
  })
})

describe('factor', () => {
  it('multiplies above 1 and divides below 1', () => {
    expect(factor(64500)).toBe('×64,500')
    expect(factor(1.41)).toBe('×1.41')
    expect(factor(1 / 19)).toBe('÷19')
  })
})

describe('chance', () => {
  const en = makeFormat('en')
  it('writes small chances as 1 in N and others as a percentage', () => {
    expect(en.chance(1 / 3600)).toBe('1 in 3,600')
    expect(en.chance(0.4343)).toBe('43%')
    expect(en.chance(0.0105)).toBe('1.1%')
    expect(en.chance(0.9999999)).toBe('> 99.99%')
    expect(en.chance(0)).toBe('0%')
    expect(makeFormat('sv').chance(1 / 3600)).toBe('1 på 3 600')
  })
  it('writes N to four significant figures, so it matches the sum beside it', () => {
    expect(en.chance(1 / 484)).toBe('1 in 484')
    expect(en.chance(1 / 18240)).toBe('1 in 18,240')
  })
})

describe('Swedish formats', () => {
  const sv = makeFormat('sv')
  it('uses a decimal comma, space-grouped thousands and a spaced percent sign', () => {
    expect(sv.pct(0.9618)).toBe('96,18 %')
    expect(sv.frac(1 / 3600)).toBe('1/3 600')
    expect(sv.factor(1.41)).toBe('×1,41')
    expect(sv.value(0.01)).toBe('0,01')
  })
  it('parses a decimal comma and grouped digits', () => {
    expect(parseNumber('0,01')).toBe(0.01)
    expect(parseNumber('550 000')).toBe(550000)
    expect(parseNumber('abc')).toBeNull()
    expect(parseNumber('')).toBeNull()
  })
})

describe('num', () => {
  it('writes small and large numbers in scientific notation', () => {
    expect(num(0.00314)).toBe('3.14 × 10⁻³')
    expect(num(1.96e-8)).toBe('1.96 × 10⁻⁸')
    expect(num(0.009999)).toBe('9.999 × 10⁻³')
    expect(num(123456)).toBe('1.235 × 10⁵')
    expect(num(0.25)).toBe('0.25')
    expect(num(1234)).toBe('1234')
    expect(makeFormat('sv').num(0.00314)).toBe('3,14 × 10⁻³')
  })
})

const en = makeFormat('en')
const sv = makeFormat('sv')

describe('pct', () => {
  it('writes 0 as 0%, tiny values as < 0.01%, small values with three decimals and the rest with two', () => {
    expect(en.pct(0)).toBe('0%')
    expect(en.pct(0.00005)).toBe('<0.01%')
    expect(en.pct(0.0001)).toBe('0.010%')
    expect(en.pct(0.005)).toBe('0.500%')
    expect(en.pct(0.01)).toBe('1.00%')
    expect(en.pct(1)).toBe('100.00%')
    expect(sv.pct(0)).toBe('0 %')
    expect(sv.pct(0.00005)).toBe('<0,01 %')
    expect(sv.pct(0.005)).toBe('0,500 %')
  })
})

describe('num, more', () => {
  it('writes – for no number, and keeps the sign', () => {
    expect(en.num(NaN)).toBe('–')
    expect(en.num(Infinity)).toBe('–')
    expect(en.num(0)).toBe('0')
    expect(en.num(-5)).toBe('-5')
    expect(en.num(-0.00314)).toBe('-3.14 × 10⁻³')
  })

  it('switches to scientific notation where the rounded number reaches 10,000, and not below 0.01 when it rounds up to it', () => {
    expect(en.num(9990)).toBe('9990')
    expect(en.num(9999.9)).toBe('1 × 10⁴')
    expect(en.num(10000)).toBe('1 × 10⁴')
    expect(en.num(0.0099999)).toBe('0.01')
    expect(en.num(9.996e-3)).toBe('9.996 × 10⁻³')
    expect(en.num(9.94e-3)).toBe('9.94 × 10⁻³')
  })

  it('carries a mantissa that rounds to 10 over to the next power', () => {
    expect(en.num(9.9999e7)).toBe('1 × 10⁸')
    expect(en.num(2.5e12)).toBe('2.5 × 10¹²')
  })
})

describe('frac, more', () => {
  it('writes – for no number, 0 as 0, and 0.1 as a decimal but just below it as 1/N', () => {
    expect(en.frac(NaN)).toBe('–')
    expect(en.frac(0)).toBe('0')
    expect(en.frac(0.1)).toBe('0.1')
    expect(en.frac(0.0999)).toBe('1/10.01')
    expect(en.frac(1 / 7)).toBe('0.1429')
    expect(sv.frac(1 / 7)).toBe('0,1429')
  })
})

describe('factor and likelier', () => {
  it('writes – for no factor, zero or a negative one', () => {
    for (const f of [en.factor, en.likelier]) for (const x of [0, -1, NaN, Infinity]) expect(f(x)).toBe('–')
  })

  it('writes four significant figures, trailing zeros dropped', () => {
    expect(en.factor(1)).toBe('×1')
    expect(en.factor(1.05)).toBe('×1.05')
    expect(en.factor(9.94)).toBe('×9.94')
    expect(en.factor(10)).toBe('×10')
    expect(en.factor(0.5)).toBe('÷2')
    expect(en.factor(1 / 1.05)).toBe('÷1.05')
    expect(en.factor(9.9999)).toBe('×10')
  })

  it('writes 1 in 484 turned round as 484, not rounded to 480', () => {
    expect(en.likelier(484)).toBe('484× likelier')
    expect(en.likelier(1 / (1 / 484))).toBe('484× likelier')
    expect(en.factor(484)).toBe('×484')
    expect(sv.likelier(484)).toBe('484 ggr troligare')
  })
  it('says likelier, less likely or as likely, in both languages', () => {
    expect(en.likelier(33)).toBe('33× likelier')
    expect(en.likelier(1.5)).toBe('1.5× likelier')
    expect(en.likelier(0.02)).toBe('50× less likely')
    expect(en.likelier(64500)).toBe('64,500× likelier')
    expect(en.likelier(1)).toBe('1× as likely')
    expect(sv.likelier(33)).toBe('33 ggr troligare')
    expect(sv.likelier(1.5)).toBe('1,5 ggr troligare')
    expect(sv.likelier(0.02)).toBe('50 ggr mindre troligt')
    expect(sv.likelier(64500)).toBe('64 500 ggr troligare')
    expect(sv.likelier(1)).toBe('1 gång så troligt')
  })
})

describe('value and times', () => {
  it('writes an input as typed, empty when there is none', () => {
    expect(en.value(NaN)).toBe('')
    expect(en.value(550000)).toBe('550000')
    expect(en.value(-2.5)).toBe('-2.5')
    expect(sv.value(-2.5)).toBe('-2,5')
  })

  it('writes how many times to four significant figures, large ones grouped', () => {
    expect(en.times(NaN)).toBe('–')
    expect(en.times(3.84)).toBe('3.84')
    expect(en.times(39123)).toBe('39,120')
    expect(sv.times(3.84)).toBe('3,84')
    expect(sv.times(39123)).toBe(sv.count(39120))
  })
})

describe('chance, more', () => {
  it('writes – for no number, and caps below 0 and above 1', () => {
    expect(en.chance(NaN)).toBe('–')
    expect(en.chance(-1)).toBe('0%')
    expect(en.chance(2)).toBe('100%')
    expect(en.chance(1)).toBe('100%')
  })

  it('switches from 1 in N to a percentage at 1%, with one decimal below 10%', () => {
    expect(en.chance(0.009)).toBe('1 in 111.1')
    expect(en.chance(0.01)).toBe('1%')
    expect(en.chance(0.05)).toBe('5%')
    expect(en.chance(0.1)).toBe('10%')
  })

  it('never rounds a chance below 100% up to "100%"', () => {
    expect(en.chance(0.994)).toBe('99%')
    expect(en.chance(0.995)).toBe('99.50%')
    expect(en.chance(0.996)).toBe('99.60%')
    expect(en.chance(0.99995)).toBe('> 99.99%')
    for (let p = 0.9; p < 1; p += 0.0001) expect(en.chance(p)).not.toBe('100%')
  })

  it('is the same in Swedish, with a decimal comma and a spaced percent sign', () => {
    expect(sv.chance(0.995)).toBe('99,50 %')
    expect(sv.chance(0.99995)).toBe('> 99,99 %')
    expect(sv.chance(0.05)).toBe('5 %')
    expect(sv.chance(0)).toBe('0 %')
  })
})

describe('parseNumber, more', () => {
  it('reads what the formats write back', () => {
    for (const f of [en, sv]) for (const x of [0.01, 550000, -2.5, 1234.5]) expect(parseNumber(f.value(x))).toBe(x)
    expect(parseNumber('1 234,5')).toBe(1234.5)
    expect(parseNumber(' 3 ')).toBe(3)
    expect(parseNumber('1e3')).toBe(1000)
  })

  it('refuses what is not one finite number', () => {
    expect(parseNumber('Infinity')).toBeNull()
    expect(parseNumber('1,2,3')).toBeNull()
    expect(parseNumber('1.5.6')).toBeNull()
    expect(parseNumber('   ')).toBeNull()
  })
})

describe('beyond the largest number', () => {
  it('writes ∞ for 1 in N when N is too large to hold, rather than failing', () => {
    expect(en.frac(Number.MIN_VALUE)).toBe('1/∞')
    expect(en.chance(Number.MIN_VALUE)).toBe('1 in ∞')
    expect(en.factor(Number.MIN_VALUE)).toBe('÷∞')
  })
})

describe('sig3, round and typed', () => {
  const en = makeFormat('en')
  const sv = makeFormat('sv')
  it('writes whole numbers exactly and others to three figures, in each language', () => {
    expect(en.sig3(8358139)).toBe('8,358,139')
    expect(en.sig3(1.2549)).toBe('1.25')
    expect(sv.sig3(1.2549)).toBe('1,25')
  })
  it('rounds to decimals with the language’s mark', () => {
    expect(en.round(40.46, 1)).toBe('40.5')
    expect(sv.round(40.46, 1)).toBe('40,5')
    expect(en.round(40, 2)).toBe('40')
  })
  it('groups large whole inputs only', () => {
    expect(en.typed(550000)).toBe('550,000')
    expect(en.typed(0.01)).toBe('0.01')
    expect(en.typed(NaN)).toBe('')
  })
})
