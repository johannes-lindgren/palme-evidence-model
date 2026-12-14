import { describe, expect, it } from 'vitest'
import { texNumber } from './tex'

describe('texNumber', () => {
  it('keeps a thousands comma and a decimal comma together', () => {
    expect(texNumber('14,000')).toBe('14{,}000')
    expect(texNumber('0,25')).toBe('0{,}25')
  })

  it('turns any space between digit groups into a thin space', () => {
    expect(texNumber('14 000')).toBe('14\\,000')
    expect(texNumber('14 000')).toBe('14\\,000')
    expect(texNumber('14 000')).toBe('14\\,000')
    expect(texNumber('1 234 567,5')).toBe('1\\,234\\,567{,}5')
  })

  it('writes a typographic minus as a plain one, and leaves plain numbers alone', () => {
    expect(texNumber('−2')).toBe('-2')
    expect(texNumber('0.25')).toBe('0.25')
    expect(texNumber('')).toBe('')
  })
})
