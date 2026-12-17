import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Fork, landings } from './Fork'
import { NestRoot, TreeNode } from './index'

/**
 * Where a fork's arrows end. The box they go into may have an operation's chip on its top edge, half above it. An arrow
 * over the chip lands on the chip; any other goes on beside it to the box's top edge. None stops in the air beside the
 * chip, at the chip's height, and none runs in behind the chip.
 */

/** Half an arrowhead's width. */
const HEAD = 7
// A chip 40px wide, centred at 100.
const chip = { left: 80, right: 120 }

describe('where a fork’s arrows end', () => {
  it('an arrow over the chip lands on it; the others go on to the box', () => {
    expect(landings([20, 100, 180], chip)).toEqual({ lands: [false, true, false], shift: 0, grow: [0, 0] })
    expect(landings([50, 150], chip)).toEqual({ lands: [false, false], shift: 0, grow: [0, 0] })
  })

  it('every arrow goes to the box when it has no chip', () => {
    expect(landings([20, 100], undefined)).toEqual({ lands: [false, false], shift: 0, grow: [0, 0] })
  })

  it('a wide chip takes every arrow that is over it', () => {
    expect(landings([10, 60, 140, 190], { left: 40, right: 160 })).toEqual({ lands: [false, true, true, false], shift: 0, grow: [0, 0] })
  })

  it('moves the chip aside by a few pixels rather than let its side cut an arrowhead', () => {
    // The tip 3px inside the chip's left side: half the head would hang over it. The chip moves left, under the whole head.
    const inside = landings([83], chip)
    expect(inside.lands).toEqual([true])
    expect(inside.shift).toBe(-4)
    // The tip 3px outside the chip's left side: half the head would be behind it. The chip moves right, clear of the head.
    const outside = landings([77], chip)
    expect(outside.lands).toEqual([false])
    expect(outside.shift).toBe(6)
    // After the move the head is wholly on the chip, or clear of it by 2px.
    expect(83 - 7).toBeGreaterThanOrEqual(chip.left + inside.shift)
    expect(77 + 7 + 2).toBeLessThanOrEqual(chip.left + outside.shift)
  })

  it('never moves the chip further than an arrowhead’s width', () => {
    for (let x = 0; x <= 200; x++) expect(Math.abs(landings([x], chip).shift), String(x)).toBeLessThanOrEqual(9)
  })

  it('with one arrow, whatever its place, no arrowhead is cut', () => {
    for (let x = 0; x <= 200; x += 0.5) {
      const { lands, shift } = landings([x], chip)
      const [left, right] = [chip.left + shift, chip.right + shift]
      if (lands[0]) expect(x - 7 >= left && x + 7 <= right, `on the chip at ${x}`).toBe(true)
      else expect(x + 9 <= left || x - 9 >= right, `beside the chip at ${x}`).toBe(true)
    }
  })

  it('when no move frees every arrow, the chip grows out under the heads its sides would cut', () => {
    // 3px inside each side: each asks the chip to move its own way. It grows 6px at each side instead, and stays put.
    expect(landings([83, 117], chip)).toEqual({ lands: [true, true], shift: 0, grow: [6, 6] })
    // 3px outside each side: both land on it, grown 12px at each side.
    expect(landings([77, 123], chip)).toEqual({ lands: [true, true], shift: 0, grow: [12, 12] })
    // 1px inside the left side, 2px inside the right one: it grows 8px and 7px, so its middle moves half a pixel left.
    expect(landings([81, 118], chip)).toEqual({ lands: [true, true], shift: -0.5, grow: [8, 7] })
    // By whole pixels.
    expect(landings([80.6, 119.3], chip).grow).toEqual([9, 9])
  })

  it('wherever the arrows are, no arrowhead is cut by the chip’s side', () => {
    // Arrows at least a branch's narrowest width apart, around chips of every width.
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let n = 0; n < 2000; n++) {
      const width = 20 + random() * 300
      const c = { left: 200 - width / 2, right: 200 + width / 2 }
      const arrows = [20 + random() * 60]
      while (arrows.length < 5) arrows.push(arrows.at(-1)! + 60 + random() * 120)
      const { lands, shift, grow } = landings(arrows, c)
      // The chip as drawn: its middle moved by shift, its width grown at both sides.
      const [mid, half] = [(c.left + c.right) / 2 + shift, (c.right - c.left + grow[0] + grow[1]) / 2]
      const drawn = { left: mid - half, right: mid + half }
      arrows.forEach((x, k) => {
        if (lands[k]) expect(x - HEAD >= drawn.left - 1e-9 && x + HEAD <= drawn.right + 1e-9, `${x} on ${JSON.stringify(drawn)}`).toBe(true)
        else expect(x + HEAD <= drawn.left + 1e-9 || x - HEAD >= drawn.right - 1e-9, `${x} beside ${JSON.stringify(drawn)}`).toBe(true)
      })
    }
  })
})

describe('a fork drawn before it is measured', () => {
  const block = (name: string) => ({ node: <span>{name}</span>, out: name })
  const ends = (s: string) => [...s.matchAll(/data-fork-arrow="(\w+)"/g)].map((m) => m[1])
  const card = <TreeNode corner="÷" title="Divided" />

  it('one arrow alone is over the chip, which is centred: it lands on the chip', () => {
    expect(ends(renderToStaticMarkup(<Fork branches={[block('a')]} join={card} />))).toEqual(['chip'])
  })

  it('several arrows go to the box until they are measured', () => {
    expect(ends(renderToStaticMarkup(<Fork branches={[block('a'), block('b')]} join={card} />))).toEqual(['box', 'box'])
  })

  it('every arrow goes to the box when it has no chip on its edge', () => {
    expect(ends(renderToStaticMarkup(<Fork branches={[block('a')]} join={<TreeNode value title="A value" />} />))).toEqual(['box'])
    expect(ends(renderToStaticMarkup(<Fork branches={[block('a'), block('b')]} join={<TreeNode value title="A value" />} />))).toEqual(['box', 'box'])
  })

  it('a join that is only a chip takes one arrow from all its branches', () => {
    const s = renderToStaticMarkup(<Fork branches={[block('a'), block('b')]} join={<TreeNode corner="Σ" />} />)
    expect(ends(s)).toEqual([])
    expect((s.match(/M0,0 L14,0 L7,9 z/g) ?? []).length).toBe(1)
  })
})

describe('the edge of the backdrop', () => {
  const block = (name: string, node: ReactNode = <span>{name}</span>) => ({ node, out: name })
  const nested = <Fork branches={[block('a'), block('b', <Fork branches={[block('c'), block('d')]} join={<TreeNode title="Inner" value />} />)]} join={<TreeNode title="Outer" value />} />

  it('only the outermost fork on a backdrop reaches its edge and fades out there; a fork inside it does not scroll on its own', () => {
    const s = renderToStaticMarkup(<NestRoot>{nested}</NestRoot>)
    expect(s.match(/data-fork="/g)).toHaveLength(2)
    expect(s.match(/data-fork-edge="true"/g)).toHaveLength(1)
    expect(s.indexOf('data-fork-edge')).toBeLessThan(s.indexOf('Inner'))
  })

  it('a backdrop inside a fork (a box opened in a dialog from a box in the tree) has an edge of its own', () => {
    // React passes context on through a portal: the dialog's tree sits inside the page's fork as far as React knows.
    const s = renderToStaticMarkup(<NestRoot><Fork branches={[block('a'), block('b', <NestRoot>{nested}</NestRoot>)]} join={<TreeNode title="Page" value />} /></NestRoot>)
    expect(s.match(/data-fork-edge="true"/g)).toHaveLength(2)
  })

  it('a fork that is not on a backdrop stays inside what holds it', () => {
    expect(renderToStaticMarkup(nested)).not.toContain('data-fork-edge')
  })
})
