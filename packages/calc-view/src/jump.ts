/** The attribute that marks where a tree (or a named step) is defined on the page, for links to it. */
export const DEF_ATTR = 'data-calc-def'

/** Flashes a box, so the eye finds it after a jump. */
const flash = (box: Element) =>
  (box as HTMLElement).animate?.([{ boxShadow: '0 0 0 3px rgba(25, 118, 210, 0.9)' }, { boxShadow: '0 0 0 3px rgba(25, 118, 210, 0)' }], { duration: 1800, delay: 300, easing: 'ease-in' })

/** Scrolls a box into the middle of the view (also sideways, in a wide fork) and flashes it. */
export function showBox(box: Element): void {
  box.scrollIntoView?.({ behavior: 'smooth', block: 'center', inline: 'center' })
  flash(box)
}

/**
 * Scrolls to where a tree or named step is defined and flashes it. The first one on the page is the
 * definition (the shared calculations come before the suspects' trees that draw them again).
 * Returns false when it is not on the page.
 */
export function jumpToDefinition(id: string): boolean {
  if (typeof document === 'undefined') return false
  const el = document.querySelector(`[${DEF_ATTR}="${CSS.escape(id)}"]`)
  if (!el) return false
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  flash(el.firstElementChild ?? el)
  return true
}
