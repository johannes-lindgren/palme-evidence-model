// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { evaluateTrees, type CalcTree } from '@repo/calc'
import { chainNode, type ViewContext } from './CalcView'
import { RefLink } from './RefLink'
import { NodeTree, OpenedCard, useCardNode, useOpenedCard, type ViewNode } from './view-node'

/**
 * A card opened on its own, as its pencil does: the card itself by the one drawing, with its formula, its inputs one
 * click away, and the parameters that go straight into it (those of the boxes above it are listed after them: see
 * param-groups.test.ts).
 */

afterEach(cleanup)

const values = { reach: 100000, men: 0.5, guns: 40 }
const trees: CalcTree<string>[] = [
  { id: 'people', title: 'People', steps: [{ op: 'start', title: 'Within reach', value: { input: 'reach' }, unit: 'people' }, { op: 'times', title: 'Men', by: { input: 'men' } }] },
  { id: 'share', title: 'Guns per person', steps: [{ op: 'start', title: 'Guns', value: { input: 'guns' }, unit: 'guns' }, { op: 'divide', title: 'Per person', by: { ref: 'people' }, unit: 'probability' }] },
]
const results = evaluateTrees(trees, values)

/** A box's pencil, as an app would draw it: it reads the card it is on, and opens that card. */
function Pencil() {
  const node = useCardNode()
  const opened = useOpenedCard()
  const [open, setOpen] = useState(false)
  // Opened on its own already: nothing more to open.
  if (!node || opened?.key === node.key) return null
  return (
    <>
      <button onClick={() => setOpen(true)}>Open {node.key}</button>
      {open && (
        <div role="dialog" aria-label={node.key}>
          <OpenedCard node={node} onClose={() => setOpen(false)} />
          <span data-straight-in>{(node.params ?? []).join(',')}</span>
        </div>
      )}
    </>
  )
}

const ctx: ViewContext<string> = {
  label: (s) => s,
  format: (x, unit) => `${Math.round(x * 1000) / 1000} ${unit}`,
  inputs: (ids) => <span>inputs:{ids.join(',')}</span>,
  boxControls: () => ({ edit: <Pencil /> }),
  toggleLabel: (open) => (open ? 'Hide the inputs' : 'Show the inputs'),
  displayLabel: (f) => (f ? 'Hide the formula' : 'Show the formula'),
}

const tree = () => render(<NodeTree root={chainNode(results.share, ctx, 'share')} />)
const dialog = () => screen.getByRole('dialog')

describe('the parameters that go straight into a box', () => {
  it('are those written in the box, not those of the boxes above it', () => {
    const root = chainNode(results.share, ctx, 'share')
    expect(root.params).toEqual(['guns'])
    // Its parameter is drawn as a box of its own above it, which holds that parameter alone.
    expect(root.inputs.map((x) => [x.key, x.params])).toEqual([
      ['share/input:guns', ['guns']],
      ['share/people', ['reach', 'men']],
    ])
  })

  it('are none for a box worked out from other boxes alone', () => {
    const sum = evaluateTrees(
      [
        ...trees,
        { id: 'both', title: 'Both', steps: [{ op: 'sum', title: 'Both', branches: [{ title: 'A', steps: [{ op: 'start', title: 'A', value: { input: 'reach' }, unit: 'people' }] }, { title: 'B', steps: [{ op: 'start', title: 'B', value: { input: 'guns' }, unit: 'people' }] }] }] },
      ],
      values,
    )
    const root = chainNode(sum.both, ctx, 'both')
    expect(root.params).toEqual([])
    expect(root.inputs.map((x) => x.params)).toEqual([['reach'], ['guns']])
  })
})

describe('a card opened on its own', () => {
  it('is the card whose pencil was pressed, with the parameters that go straight into it', async () => {
    tree()
    await userEvent.click(screen.getByRole('button', { name: 'Open share' }))
    const d = dialog()
    expect(d.querySelector('[data-opened-card="share"] [data-node="share"]')).not.toBeNull()
    expect(within(d).getByText('Guns per person')).toBeTruthy()
    expect(d.querySelector('[data-straight-in]')!.textContent).toBe('guns')
  })

  it('shows its formula at first, its inputs folded, and its value under it', async () => {
    tree()
    await userEvent.click(screen.getByRole('button', { name: 'Open share' }))
    const d = dialog()
    const card = d.querySelector('[data-node="share"]')!
    expect(within(d).getByRole('button', { name: 'Hide the formula' }).getAttribute('aria-pressed')).toBe('true')
    expect(card.querySelector('.katex')).not.toBeNull()
    // Its inputs are one click away: folded, never left out.
    expect(d.querySelector('[data-node="share/people"]')).toBeNull()
    expect(within(d).getByRole('button', { name: 'Show the inputs' })).toBeTruthy()
    expect(d.textContent).toContain('0.001 probability')
  })

  it('has no pencil of its own, but its inputs have theirs', async () => {
    tree()
    await userEvent.click(screen.getByRole('button', { name: 'Open share' }))
    const d = dialog()
    expect(within(d).queryByRole('button', { name: 'Open share' })).toBeNull()
    await userEvent.click(within(d).getByRole('button', { name: 'Show the inputs' }))
    expect(d.querySelector('[data-node="share/people"]')).not.toBeNull()
    // The input's pencil opens the input, with the parameters that go straight into it.
    await userEvent.click(within(d).getByRole('button', { name: 'Open share/people' }))
    const inner = screen.getByRole('dialog', { name: 'share/people' })
    expect(inner.querySelector('[data-opened-card="share/people"]')).not.toBeNull()
    expect(inner.querySelector('[data-straight-in]')!.textContent).toBe('reach,men')
  })

  it('keeps which boxes are open apart from the page it was opened from', async () => {
    tree()
    const shown = () => document.querySelectorAll('[data-node="share/people"]').length
    // On the page its input shows; opened on its own, the card starts with its inputs folded.
    expect(shown()).toBe(1)
    await userEvent.click(screen.getByRole('button', { name: 'Open share' }))
    expect(shown()).toBe(1)
    expect(dialog().querySelector('[data-node="share/people"]')).toBeNull()
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Show the inputs' }))
    expect(dialog().querySelector('[data-node="share/people"]')).not.toBeNull()
    expect(shown()).toBe(2)
    // Folding and switching in the opened card leaves the page's card as it is: its input shown, its formula off.
    // (Here the dialog is drawn inside the page's card, so the page's own buttons are those outside the dialog.)
    const onPage = (name: string) => screen.getAllByRole('button', { name }).find((b) => !dialog().contains(b))!
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Hide the formula' }))
    await userEvent.click(within(dialog()).getAllByRole('button', { name: 'Hide the inputs' })[0])
    await waitFor(() => expect(dialog().querySelector('[data-node="share/people"]')).toBeNull())
    expect(shown()).toBe(1)
    expect(onPage('Hide the inputs').getAttribute('aria-pressed')).toBe('true')
    expect(onPage('Show the formula').getAttribute('aria-pressed')).toBe('false')
  })

  it('is closed by a link out of it, to where a value is defined', async () => {
    let went: string | undefined
    function Opened() {
      const [open, setOpen] = useState(true)
      const node: ViewNode = { key: 'k', card: { title: 'A box', body: <RefLink id="people" ctx={{ ...ctx, onRef: (id) => (went = id), refLabel: 'to people' }} /> }, inputs: [], folds: false, startOpen: true }
      return open ? <OpenedCard node={node} onClose={() => setOpen(false)} /> : <span>closed</span>
    }
    render(<Opened />)
    await userEvent.click(screen.getByRole('button', { name: 'to people' }))
    expect(went).toBe('people')
    expect(screen.getByText('closed')).toBeTruthy()
  })

  it('draws its controls in a row under its title, as every box does: the title has the whole width, right under the chip', () => {
    const node: ViewNode = { key: 'n', card: { title: 'Narrow in its fork', stacked: true, leading: <button>ctl</button> }, inputs: [], folds: false, startOpen: true }
    render(<OpenedCard node={node} />)
    const row = screen.getByRole('button', { name: 'ctl' }).closest('.node-row')
    expect(row).not.toBeNull()
    expect(row!.compareDocumentPosition(screen.getByText('Narrow in its fork')) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
  })
})

describe('a key pressed on a box’s control', () => {
  const seen: string[] = []
  const card = (
    <div onKeyDown={(e) => seen.push(e.key)}>
      <NodeTree root={{ key: 'c', card: { title: 'Card', leading: <button>ctl</button> }, inputs: [], folds: false, startOpen: true }} />
    </div>
  )

  it('stays in the box, but Escape goes on to what the box is in (a dialog closes)', () => {
    seen.length = 0
    render(card)
    fireEvent.keyDown(screen.getByRole('button', { name: 'ctl' }), { key: 'Enter' })
    expect(seen).toEqual([])
    fireEvent.keyDown(screen.getByRole('button', { name: 'ctl' }), { key: 'Escape' })
    expect(seen).toEqual(['Escape'])
  })
})
