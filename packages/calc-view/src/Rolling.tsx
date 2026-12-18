import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { marker } from './marker'

const HIGHLIGHT = marker(0.65)

/** Filled to its own edge with the marker's yellow, over its background and under its text, as a box a link goes to is. */
const filled = (alpha: number, own: string) => `inset 0 0 0 100vmax ${marker(alpha)}${own && own !== 'none' ? `, ${own}` : ''}`

/**
 * A value that rolls in when it changes: the new text slides up from below and is briefly highlighted, as with a
 * marker, so a change made elsewhere (a parameter, a switch) shows where it lands. Nothing moves on the first
 * render, or with reduced motion. `fill`: what is highlighted, when not just the text: a value badge is filled
 * edge to edge (Johannes, 18 Dec 2026: a yellow square inside the badge, with white round it, looked wrong).
 */
export function Rolling({ children, fill }: { children: ReactNode; fill?: RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLSpanElement>(null)
  const last = useRef(children)
  const key = typeof children === 'string' || typeof children === 'number' ? String(children) : undefined
  useLayoutEffect(() => {
    const was = last.current
    last.current = children
    const el = ref.current
    if (!el || key === undefined || was === children || typeof el.animate !== 'function') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    el.animate([{ transform: 'translateY(70%)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' })
    const box = fill?.current
    if (box && typeof box.animate === 'function') {
      // Its own shadow (a focus ring while typing) stays under the yellow.
      const own = getComputedStyle(box).boxShadow
      box.animate([{ boxShadow: filled(0.65, own) }, { boxShadow: filled(0.65, own), offset: 0.35 }, { boxShadow: filled(0, own) }], { duration: 1600, easing: 'ease-out' })
    } else el.animate([{ backgroundColor: HIGHLIGHT }, { backgroundColor: HIGHLIGHT, offset: 0.35 }, { backgroundColor: marker(0) }], { duration: 1600, easing: 'ease-out' })
    // Only when the shown text changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return (
    // Room above and below that takes no space: letters that hang below the line are not cut off.
    <span style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'bottom', padding: '0.2em 0', margin: '-0.2em 0' }}>
      <span ref={ref} style={{ display: 'inline-block' }}>
        {children}
      </span>
    </span>
  )
}
