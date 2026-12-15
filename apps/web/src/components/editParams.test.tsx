// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { paramsOf, resolve } from '@repo/calc'
import { I18nContext, makeI18n } from '../i18n'
import { handoverModel as model } from '../model/handover'
import { modelResults, valuesOf } from '../model/bayes'
import { EditParams, ParamsEditContext } from './evidenceSwitch'
import type { Values } from '../model/types'

/**
 * A box's pencil opens the parameters that box depends on, found by walking its calculation, and only those; an
 * edit in it changes the value everywhere.
 */

afterEach(cleanup)

const values = valuesOf(model)
const results = modelResults(model, values)
const label = (l: unknown) => (typeof l === 'string' ? l : (l as { en: string }).en)
const nameOf = (id: string) => label(model.inputs.find((i) => i.id === id)!.label)

function Pencil({ ids, seen }: { ids: string[]; seen: (v: Values) => void }) {
  const [v, setV] = useState<Values>(values)
  return (
    <I18nContext value={makeI18n('en', () => {})}>
      <ParamsEditContext
        value={{
          inputs: model.inputs,
          values: v,
          onChange: (id, x) => {
            const next = { ...v, [id]: x } as Values
            setV(next)
            seen(next)
          },
        }}
      >
        <EditParams ids={ids} title="People who could have done it" />
      </ParamsEditContext>
    </I18nContext>
  )
}

describe('the pencil of a box', () => {
  it('opens exactly the parameters reachable from the box: the people count reads reach, men and living alone', async () => {
    const ids = paramsOf(resolve(results.people, label), 'people')
    expect(ids.sort()).toEqual(['people_within_reach', 'share_living_alone', 'share_men'].sort())
    render(<Pencil ids={ids} seen={() => {}} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Edit its parameters' }))
    const dialog = screen.getByRole('dialog')
    const rows = within(dialog).getAllByRole('textbox').map((x) => x.getAttribute('aria-label'))
    expect(rows.sort()).toEqual(ids.map(nameOf).sort())
  })

  it('through other calculations: a box that uses the people count lists its parameters too', () => {
    const own = paramsOf(resolve(results.people, label), 'people')
    const uses = Object.values(results)
      .map((r) => resolve(r, label))
      .find((res) => res.root !== 'people' && res.boxes.people)!
    const all = paramsOf(uses, uses.root)
    for (const id of own) expect(all).toContain(id)
    expect(all.length).toBeGreaterThan(own.length)
  })

  it('changes the value when one is typed in', async () => {
    let last: Values | undefined
    render(<Pencil ids={['people_within_reach']} seen={(v) => (last = v)} />)
    await userEvent.click(screen.getByRole('button', { name: 'Edit its parameters' }))
    const field = within(screen.getByRole('dialog')).getByRole('textbox', { name: nameOf('people_within_reach') })
    await userEvent.type(field, '200000', { initialSelectionStart: 0, initialSelectionEnd: (field as HTMLInputElement).value.length })
    expect(last?.people_within_reach).toBe(200000)
  })

  it('is not drawn for a box with no parameters', () => {
    render(<Pencil ids={[]} seen={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Edit its parameters' })).toBeNull()
  })
})
