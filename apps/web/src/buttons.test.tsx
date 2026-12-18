// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Root from './Root'

/**
 * Every button in a suspect's tree does what it says when it is pressed: the chevron on an arrow shows or hides the
 * boxes above, Σ shows or hides the formula, the switch leaves the box out or puts it back, and the pencil opens the
 * box. Pressed again (or closed), everything is as it was. Whether anything lies over a button is checked in a real
 * browser (e2e), where there is a layout.
 */

vi.setConfig({ testTimeout: 120_000 })

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
})

/** The tree of the suspect's tab: the backdrop his probability is drawn in. */
const tree = () => document.querySelector<HTMLElement>('[data-node="posterior:andersson_alone"]')!.closest<HTMLElement>('[data-calc-backdrop]')!
const where = (b: HTMLElement) => `${b.getAttribute('aria-label')} on ${b.closest('[data-node], [data-inputs-of]')?.getAttribute('data-node') ?? b.getAttribute('data-inputs-of')}`

describe('every button in a suspect’s tree', () => {
  it('is there: every box worked out from numbers has a pencil to change them', () => {
    Element.prototype.scrollIntoView = vi.fn()
    window.history.replaceState(null, '', '/?lang=en')
    render(<Root />)
    const missing = [...tree().querySelectorAll<HTMLElement>('[data-calc-node="operation"]')]
      .filter((c) => ![...c.querySelectorAll('button[aria-label="Edit this box"], button[aria-label="Edit"]')].some((b) => b.closest('[data-calc-node]') === c))
      .map((c) => c.getAttribute('data-node'))
    expect(missing).toEqual([])
  })

  it('does what it says when pressed, and pressed again undoes it', async () => {
    Element.prototype.scrollIntoView = vi.fn()
    // Inputs slide shut before they go, and then the chevron is drawn anew; on a slow machine that could land in the
    // middle of a click and the click was lost. With reduced motion they go at once, and each click is let settle.
    window.matchMedia = ((query: string) => ({
      matches: query.includes('prefers-reduced-motion: reduce'),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia
    const settle = () => new Promise((r) => setTimeout(r, 0))
    window.history.replaceState(null, '', '/?lang=en')
    render(<Root />)
    const user = userEvent.setup()
    const broken: string[] = []
    const kinds = { inputs: 0, formula: 0, evidence: 0, pencil: 0 }

    // The on/off buttons: each changes its own state, and back. A button is found again by its box each time: the
    // drawing may put a new one in its place (the chevron moves when the boxes above it open).
    for (const kind of ['inputs', 'formula', 'evidence'] as const) {
      const selectors = [...tree().querySelectorAll<HTMLElement>(`button[data-button="${kind}"]`)].map((b) =>
        kind === 'inputs' ? `button[data-button="inputs"][data-inputs-of="${b.getAttribute('data-inputs-of')}"]` : `[data-node="${b.closest('[data-node]')!.getAttribute('data-node')}"] button[data-button="${kind}"]`,
      )
      for (const sel of selectors) {
        const now = () => tree().querySelector<HTMLElement>(sel)
        const b = now()!
        const before = b.getAttribute('aria-pressed')
        const id = where(b)
        await user.click(b)
        await settle()
        if (now()?.getAttribute('aria-pressed') === before) broken.push(`${id}: pressing it changed nothing`)
        await user.click(now()!)
        await settle()
        if (now()?.getAttribute('aria-pressed') !== before) broken.push(`${id}: pressing it again did not undo it`)
        kinds[kind]++
      }
    }

    // The pencils: each opens its box in a dialog, and it closes again.
    const pencils = [...tree().querySelectorAll<HTMLElement>('button[aria-label="Edit this box"], button[aria-label="Edit"]')]
    for (const b of pencils) {
      const id = where(b)
      await user.click(b)
      const dialog = screen.queryByRole('dialog')
      if (!dialog) {
        broken.push(`${id}: pressing it opened nothing`)
        continue
      }
      await user.click(within(dialog).getAllByRole('button', { name: 'Close' }).at(-1)!)
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      kinds.pencil++
    }

    expect(broken).toEqual([])
    // Every kind was there to press.
    for (const [kind, n] of Object.entries(kinds)) expect(n, kind).toBeGreaterThan(0)
  })
})
