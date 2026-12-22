// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Root from './Root'

/** The button under "About this work" takes the reader down to the results section, in both languages. */

vi.setConfig({ testTimeout: 120_000 })

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
})

it.each([
  ['en', 'Skip to the results'],
  ['sv', 'Hoppa till resultaten'],
])('in %s, the skip button scrolls to the results section', async (lang, label) => {
  window.history.replaceState(null, '', `/?lang=${lang}`)
  const scrolled: (string | null)[] = []
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolled.push(this.id)
  }
  render(<Root />)
  const button = await screen.findByRole('link', { name: label })
  // It sits in the first section, and the results are a section of their own further down.
  expect(document.getElementById('start-about')!.contains(button)).toBe(true)
  expect(document.getElementById('start-results')).not.toBeNull()
  await userEvent.click(button)
  expect(scrolled).toEqual(['start-results'])
})
