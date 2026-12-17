import { marker } from './marker'

/** The attribute that marks where a tree (or a named step) is defined on the page, for links to it. */
export const DEF_ATTR = 'data-calc-def'

/** How a box is filled, inside its own edge and over its own background, with the marker's yellow. */
const filled = (alpha: number) => `inset 0 0 0 100vmax ${marker(alpha)}`

/**
 * Marks a box, so the eye finds it after a jump: it is filled with the marker's yellow, which stays while the page
 * scrolls to it and then fades out. Inside the box, as a changed value is marked: a ring around it was cut off by the
 * edge of a wide fork, and read as the box having focus.
 */
const flash = (box: Element) =>
  (box as HTMLElement).animate?.([{ boxShadow: filled(0.5) }, { boxShadow: filled(0.5), offset: 0.45 }, { boxShadow: filled(0) }], { duration: 2200, easing: 'ease-out' })

/**
 * The box a definition is: with its inputs drawn above it, the box they go into (the last one drawn), not all of
 * them; with its inputs folded, the box under the arrow into it, not the arrow.
 */
function boxOf(def: Element): Element {
  const first = def.firstElementChild ?? def
  if (first.hasAttribute('data-node')) return first
  if (!first.hasAttribute('data-fork')) return [...first.children].find((c) => c.hasAttribute('data-node')) ?? first
  const joins = first.querySelectorAll('[data-fork-join]')
  return joins[joins.length - 1]?.firstElementChild ?? first
}

/** Scrolls a box into the middle of the view (also sideways, in a wide fork) and marks it. */
export function showBox(box: Element): void {
  box.scrollIntoView?.({ behavior: 'smooth', block: 'center', inline: 'center' })
  flash(box)
}

/**
 * Scrolls to where a tree or named step is defined and marks its box. The first one on the page is the
 * definition (the shared calculations come before the suspects' trees that draw them again).
 * Returns false when it is not on the page.
 */
export function jumpToDefinition(id: string): boolean {
  if (typeof document === 'undefined') return false
  const el = document.querySelector(`[${DEF_ATTR}="${CSS.escape(id)}"]`)
  if (!el) return false
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  flash(boxOf(el))
  return true
}
