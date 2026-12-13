/** The attribute that marks where a tree (or a named step) is defined on the page, for links to it. */
export const DEF_ATTR = 'data-calc-def'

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
  const box = (el.firstElementChild ?? el) as HTMLElement
  box.animate?.([{ boxShadow: '0 0 0 3px rgba(25, 118, 210, 0.9)' }, { boxShadow: '0 0 0 3px rgba(25, 118, 210, 0)' }], { duration: 1800, delay: 300, easing: 'ease-in' })
  return true
}
