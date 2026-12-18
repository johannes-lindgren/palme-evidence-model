// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { NodeTree, type ViewNode } from './view-node'
import { OnOffToggle } from './OnOffToggle'

/** The shared box's buttons, clicked in a real (simulated) DOM: each is where it should be and does its one job. */

afterEach(cleanup)

function Box() {
  const [on, setOn] = useState(true)
  const root: ViewNode = {
    key: 'top',
    card: { title: 'Top box', leading: <OnOffToggle on={on} onChange={setOn} labels={{ on: 'Count it', off: 'Dismiss it' }} /> },
    inputs: [{ key: 'in', card: { title: 'Input box', value: true }, inputs: [], folds: false, startOpen: true }],
    folds: true,
    startOpen: true,
    formula: <span>The formula</span>,
    toggleLabel: (open) => (open ? 'Hide the inputs' : 'Show the inputs'),
    displayLabel: (f) => (f ? 'Show as boxes' : 'Show the formula'),
  }
  return (
    <>
      <NodeTree root={root} />
      <span>{on ? 'counted' : 'not counted'}</span>
    </>
  )
}

const card = () => document.querySelector('[data-node="top"]')!

describe('the buttons of a box', () => {
  it('are in the box: the power button on the left, the formula button on the right; the inputs button on the arrow into it', () => {
    render(<Box />)
    for (const name of ['Dismiss it', 'Show the formula']) expect(card().contains(screen.getByRole('button', { name }))).toBe(true)
    expect(screen.getByRole('button', { name: 'Dismiss it' }).closest('.node-actions')?.classList.contains('node-switches')).toBe(false)
    expect(screen.getByRole('button', { name: 'Show the formula' }).closest('.node-switches')).not.toBeNull()
    const inputs = screen.getByRole('button', { name: 'Hide the inputs' })
    expect(card().contains(inputs)).toBe(false)
    expect(inputs.closest('[data-fork-arrow]')).not.toBeNull()
  })

  it('power: switches the evidence off and on again', async () => {
    render(<Box />)
    expect(screen.getByText('counted')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss it' }))
    expect(screen.getByText('not counted')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Count it' }).getAttribute('aria-pressed')).toBe('false')
    await userEvent.click(screen.getByRole('button', { name: 'Count it' }))
    expect(screen.getByText('counted')).toBeTruthy()
  })

  it('inputs: the chevron pointing down hides the boxes above; pointing up, at the tail of the short arrow left, it shows them again', async () => {
    render(<Box />)
    const chevron = (name: string) => screen.getByRole('button', { name }).querySelector('[data-chevron]')?.getAttribute('data-chevron')
    expect(screen.queryByText('Input box')).not.toBeNull()
    expect(chevron('Hide the inputs')).toBe('down')
    await userEvent.click(screen.getByRole('button', { name: 'Hide the inputs' }))
    // They slide shut first.
    await waitFor(() => expect(screen.queryByText('Input box')).toBeNull())
    expect(chevron('Show the inputs')).toBe('up')
    // The card is still there, under the short arrow with the button.
    expect(card()).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Show the inputs' }).closest('[data-inputs-arrow]')).not.toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Show the inputs' }))
    expect(screen.queryByText('Input box')).not.toBeNull()
  })

  it('formula: shows the formula and hides it again', async () => {
    render(<Box />)
    expect(screen.queryByText('The formula')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Show the formula' }))
    expect(screen.queryByText('The formula')).not.toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Show as boxes' }))
    // It slides shut, then is gone.
    await new Promise((r) => setTimeout(r, 400))
    expect(screen.queryByText('The formula')).toBeNull()
  })
})
