import { describe, expect, it } from 'vitest'
import { fillText, makeFormat, placeholders } from './index'

const en = makeFormat('en')
const sv = makeFormat('sv')

describe('fillText', () => {
  const values: Record<string, number> = { owners_total: 482, men: 8358139, q: 1 / 484, sd: 1.2533 }
  const lookup = (id: string) => values[id]

  it('fills a placeholder as a count by default, in each language', () => {
    expect(fillText('None of the {{owners_total}} others.', lookup, en)).toBe('None of the 482 others.')
    expect(fillText('{{men}} men', lookup, en)).toBe('8,358,139 men')
    expect(fillText('{{men}} män', lookup, sv).replace(/\s/g, ' ')).toBe('8 358 139 män')
  })

  it('fills a node value with a named format from the format package', () => {
    expect(fillText('so {{q:chance}}', lookup, en)).toBe('so 1 in 484')
    expect(fillText('alltså {{q:chance}}', lookup, sv)).toBe('alltså 1 på 484')
    expect(fillText('about {{sd:sig3}}', lookup, en)).toBe('about 1.25')
    expect(fillText('ungefär {{sd:sig3}}', lookup, sv)).toBe('ungefär 1,25')
  })

  it('follows a change of value', () => {
    const v = { n: 482 }
    const text = 'None of the {{n}} others.'
    expect(fillText(text, (id) => v[id as 'n'], en)).toBe('None of the 482 others.')
    v.n = 500
    expect(fillText(text, (id) => v[id as 'n'], en)).toBe('None of the 500 others.')
  })

  it('throws on an unknown id or format, never printing a blank', () => {
    expect(() => fillText('{{nobody}}', lookup, en)).toThrow('No value for {{nobody}}')
    expect(() => fillText('{{q:odds}}', lookup, en)).toThrow('No format "odds"')
  })

  it('leaves single braces (maths) and other text as they are, and lists placeholders', () => {
    expect(fillText('$x_{i}$ and \\sqrt{x}', lookup, en)).toBe('$x_{i}$ and \\sqrt{x}')
    expect(fillText('Born in 1934 {not a placeholder}', lookup, en)).toBe('Born in 1934 {not a placeholder}')
    expect(placeholders('{{a}} and {{b_total:chance}}')).toEqual([{ id: 'a', format: undefined }, { id: 'b_total', format: 'chance' }])
  })
})
