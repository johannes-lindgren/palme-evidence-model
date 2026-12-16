import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { marker } from './marker'

const HIGHLIGHT = marker(0.65)

/**
 * A value that rolls in when it changes: the new text slides up from below and is briefly highlighted, as with a
 * marker, so a change made elsewhere (a parameter, a switch) shows where it lands. Nothing moves on the first
 * render, or with reduced motion.
 */
export function Rolling({ children }: { children: ReactNode }) {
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
    el.animate([{ backgroundColor: HIGHLIGHT }, { backgroundColor: HIGHLIGHT, offset: 0.35 }, { backgroundColor: marker(0) }], { duration: 1600, easing: 'ease-out' })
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
