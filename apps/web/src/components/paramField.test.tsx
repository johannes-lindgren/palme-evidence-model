// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import type { Range } from '@repo/calc'
import { I18nContext, makeI18n, type Lang } from '../i18n'
import { handoverModel as model } from '../model/handover'
import { valuesOf } from '../model/bayes'
import type { Values } from '../model/types'
import { InlineNumber, NumberField, ParamInput } from './ParamField'

/** Typing in a number field: what you type stays as you type it, and every number on the way is passed on. */

afterEach(cleanup)

function Field({ start, range, lang = 'en', seen = [], inline }: { start: number; range?: Range; lang?: Lang; seen?: number[]; inline?: boolean }) {
  const [x, setX] = useState(start)
  const onChange = (next: number) => {
    seen.push(next)
    setX(next)
  }
  return (
    <I18nContext value={makeI18n(lang, () => {})}>
      {inline ? <InlineNumber label="Share" value={x} shown={String(x)} onChange={onChange} range={range} /> : <NumberField label="Share" value={x} onChange={onChange} range={range} />}
      <output>{x}</output>
    </I18nContext>
  )
}
const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Share' })
const value = () => Number(screen.getByRole('status').textContent)
const CHANCE: Range = { min: 0, max: 1 }

describe.each([['the field', false], ['the number in a text', true]] as const)('%s', (_, inline) => {
  it('0.05 typed over another value, through 0, 0. and 0.0: each step stays as typed', async () => {
    const seen: number[] = []
    render(<Field start={0.8} range={CHANCE} seen={seen} inline={inline} />)
    await userEvent.clear(field())
    expect(field().value).toBe('')
    // Nothing typed yet: the value is not touched.
    expect(value()).toBe(0.8)
    let typed = ''
    for (const key of '0.05') {
      await userEvent.type(field(), key)
      typed += key
      expect(field().value).toBe(typed)
    }
    expect(seen).toEqual([0, 0, 0, 0.05])
    expect(value()).toBe(0.05)
    await userEvent.tab()
    expect(field().value).toBe('0.05')
  })

  it('a Swedish decimal comma', async () => {
    render(<Field start={0.8} lang="sv" inline={inline} />)
    await userEvent.clear(field())
    await userEvent.type(field(), '0,05')
    expect(field().value).toBe('0,05')
    expect(value()).toBe(0.05)
  })

  it('left empty or with something that is not a number, it goes back to the value', async () => {
    const seen: number[] = []
    render(<Field start={0.8} seen={seen} inline={inline} />)
    await userEvent.clear(field())
    await userEvent.type(field(), 'abc')
    expect(field().getAttribute('aria-invalid')).toBe('true')
    await userEvent.tab()
    expect(field().value).toBe('0.8')
    expect(field().getAttribute('aria-invalid')).not.toBe('true')
    expect(seen).toEqual([])
  })

  it('a value outside its range is passed on and marked, until it is inside again', async () => {
    render(<Field start={0.5} range={CHANCE} inline={inline} />)
    await userEvent.clear(field())
    await userEvent.type(field(), '1.5')
    expect(value()).toBe(1.5)
    expect(field().getAttribute('aria-invalid')).toBe('true')
    await userEvent.tab()
    expect(field().getAttribute('aria-invalid')).toBe('true')
    await userEvent.clear(field())
    await userEvent.type(field(), '1')
    expect(field().getAttribute('aria-invalid')).not.toBe('true')
  })
})

describe('what a field says it can be', () => {
  it.each([
    [{ min: 0, max: 1 }, 2, 'en', 'From 0 to 1'],
    [{ min: 1 }, 0, 'en', 'At least 1'],
    [{ max: 10 }, 11, 'en', 'At most 10'],
    [{ min: 0.1, max: 1 }, 0, 'sv', 'Från 0,1 till 1'],
  ] as const)('%j at %d (%s): %s', (range, start, lang, text) => {
    render(<Field start={start} range={range} lang={lang} />)
    expect(screen.getByText(text)).toBeTruthy()
  })

  it('a count, x of n: x is never more than n', () => {
    const input = model.inputs.find((i) => i.id === 'mp_share')!
    const show = (x: number, n: number) => {
      const values: Values = { ...valuesOf(model), mp_share: x, mp_share_total: n }
      render(
        <I18nContext value={makeI18n('en', () => {})}>
          <ParamInput input={input} value={x} onChange={() => {}} values={values} onSet={() => {}} />
        </I18nContext>,
      )
      const invalid = screen.getAllByRole('textbox').map((f) => f.getAttribute('aria-invalid') === 'true')
      cleanup()
      return invalid
    }
    expect(show(0, 0)).toEqual([false, false])
    expect(show(5, 10)).toEqual([false, false])
    expect(show(11, 10)).toEqual([true, false])
    expect(show(-1, 10)).toEqual([true, false])
  })
})
