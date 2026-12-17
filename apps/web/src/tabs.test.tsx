// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Root from './Root'

/**
 * The suspects' tabs are far down the start page. Switching between them changes what is under the tab bar and
 * nothing else: the page is not scrolled, so the reader stays at the same place in the next suspect's tab.
 */

// The whole app is mounted, which takes a while on a slow machine.
vi.setConfig({ testTimeout: 60_000 })

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
})

describe('switching between the suspects’ tabs', () => {
  it('has a tab bar that scrolls away with the page: nothing around it sticks to the top of the screen', () => {
    window.history.replaceState(null, '', '/?lang=en')
    render(<Root />)
    const stuck: string[] = []
    for (let e: HTMLElement | null = screen.getByRole('tab', { name: 'Andersson' }); e; e = e.parentElement) {
      const p = getComputedStyle(e).position
      if (p === 'sticky' || p === 'fixed') stuck.push(`${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}: ${p}`)
    }
    expect(stuck).toEqual([])
  })

  it('shows the other suspect and does not scroll the page', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    // The app as it is started (theme and language around it), in English.
    window.history.replaceState(null, '', '/?lang=en')
    render(<Root />)
    const tab = (name: string) => screen.getByRole('tab', { name })
    expect(tab('Andersson').getAttribute('aria-selected')).toBe('true')
    expect(document.querySelector('[data-node="result"]')!.textContent).toContain('Andersson')
    scrollTo.mockClear()

    await userEvent.click(tab('Engström'))
    expect(tab('Engström').getAttribute('aria-selected')).toBe('true')
    expect(document.querySelector('[data-node="result"]')!.textContent).toContain('Engström')
    // The link to his tab is the address, so it can be shared.
    expect(window.location.hash).toBe('#engstrom')
    expect(scrollTo).not.toHaveBeenCalled()
    expect(scrollIntoView).not.toHaveBeenCalled()

    await userEvent.click(tab('Andersson'))
    expect(window.location.hash).toBe('')
    expect(scrollTo).not.toHaveBeenCalled()
    expect(scrollIntoView).not.toHaveBeenCalled()
  })
})
