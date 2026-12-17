import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

/**
 * The app in a real browser. Every view that shows a suspect's probability must show the same number, and an edit
 * anywhere (a parameter, an evidence switch) must reach every one of them. These tests do not know the model's
 * numbers beyond today's headline: they check that the views agree and follow each change.
 */

const SUSPECTS = ['Andersson', 'Engström', 'Pettersson']

/** A probability as written in either language ("99.58%", "99,58 %", "1 in 37,760,000", "1 på 37 760 000") as a number. */
function prob(s: string): number {
  const t = s.replace(/[\s  ]/g, '')
  const oneIn = t.match(/^1(?:in|på)([\d.,]+)$/)
  // A comma before three digits groups thousands (English); any other comma is the decimal sign (Swedish).
  const num = (x: string) => Number(/,\d{3}(?!\d)/.test(x) ? x.replace(/,/g, '') : x.replace(',', '.'))
  if (oneIn) return 1 / num(oneIn[1])
  const pct = t.match(/^>?([\d.,]+)%$/)
  if (pct) return num(pct[1]) / 100
  throw new Error(`Not a probability: "${s}"`)
}

/** The headline chart: each suspect's probability, the text right after his name. */
const headline = (page: Page) =>
  page.evaluate((names) => {
    const texts = [...document.querySelectorAll('svg text')].map((t) => t.textContent ?? '')
    return Object.fromEntries(names.map((n) => [n, texts[texts.lastIndexOf(n) + 1]]))
  }, SUSPECTS)

/** The conviction table: each suspect's probability, written under his name in the row's heading. */
const table = (page: Page) =>
  page.evaluate((names) => {
    const heads = [...document.querySelectorAll('table tr > th')].map((c) => (c as HTMLElement).innerText.replace(/\s+/g, ' ').trim())
    return Object.fromEntries(names.map((n) => [n, heads.find((h) => h.startsWith(n + ' '))?.slice(n.length + 1) ?? '']))
  }, SUSPECTS)

/** The open tab's tree: the probability in its last box. */
const treeResult = async (page: Page) => (await page.locator('[data-node="result"]').innerText()).split('\n').map((l) => l.trim()).find((l) => /%|^1 (in|på) /.test(l)) ?? ''

/** Every view's number for every suspect, as numbers: the chart, the table and each suspect's own tab. */
async function everywhere(page: Page) {
  const h = await headline(page)
  const t = await table(page)
  const tree: Record<string, string> = {}
  for (const s of SUSPECTS) {
    await page.getByRole('tab', { name: s, exact: true }).click()
    await expect(page.locator('[data-node="result"]')).toContainText(s)
    tree[s] = await treeResult(page)
  }
  await page.getByRole('tab', { name: SUSPECTS[0], exact: true }).click()
  return Object.fromEntries(SUSPECTS.map((s) => [s, { chart: h[s], table: t[s], tree: tree[s] }]))
}

/**
 * The "People within reach" field under the open tab's tree: in the pool's card in the evidence list, whose numbers
 * open with its math (the cards in the list are short).
 */
async function reachField(page: Page) {
  const card = page.locator('[data-evidence="pool"]')
  const field = card.getByRole('textbox', { name: 'People within reach', exact: true })
  if (!(await field.isVisible())) await card.getByRole('button', { name: 'Numbers, math and sources' }).click()
  await expect(field).toBeVisible()
  return field
}

/** The same number written with any kind of space (the chart and the table may use different ones). */
const same = (s: string) => s.replace(/[\s\u00a0\u202f]+/g, ' ')

/** All views agree on every suspect; the probabilities, as numbers. */
async function agreed(page: Page): Promise<Record<string, number>> {
  const all = await everywhere(page)
  for (const s of SUSPECTS) {
    expect(same(all[s].chart), `${s}: chart and table`).toBe(same(all[s].table))
    expect(same(all[s].chart), `${s}: chart and his tree`).toBe(same(all[s].tree))
  }
  return Object.fromEntries(SUSPECTS.map((s) => [s, prob(all[s].tree)]))
}

/** Console errors and uncaught exceptions, collected for the whole test. */
function errors(page: Page) {
  const found: string[] = []
  page.on('console', (m) => m.type() === 'error' && found.push(m.text()))
  page.on('pageerror', (e) => found.push(e.message))
  return found
}

/** The pencil of the open tab's Parameters card: the last on the page (the demo above the tabs has one of its own). */
const treeParams = (page: Page) => page.locator('[data-node="parameters"]').last().getByRole('button', { name: 'Edit', exact: true })

const ready = async (page: Page, url = '/?lang=en') => {
  await page.goto(url)
  await expect(page.locator('[data-node="result"]')).toBeVisible()
}

test('every view shows the same probability for every suspect, and today’s headline', async ({ page }) => {
  const errs = errors(page)
  await ready(page)
  const p = await agreed(page)
  expect(p.Andersson).toBeCloseTo(0.9998, 4)
  expect(p.Andersson + p.Engström + p.Pettersson).toBeLessThanOrEqual(1)
  expect(errs).toEqual([])
})

test('a number you can type in has a pencil on its badge: pressing the pencil puts the cursor in its field', async ({ page }) => {
  await ready(page)
  for (const b of await page.locator('[data-button="inputs"][aria-pressed="false"]').all()) await b.click({ timeout: 2000 }).catch(() => undefined)
  // In the tree (the legend's sample is the same badge and field, but inert, with no name).
  const badge = page.locator('[data-value-badge][data-editable]').filter({ has: page.locator('input[aria-label]') }).first()
  const sample = page.locator('[data-calc-legend] [data-value-badge][data-editable]').first()
  await expect(sample.locator('[data-inline-field] input')).toHaveCount(1)
  await expect(badge.locator('[data-inline-field] input')).toHaveCount(1)
  await badge.scrollIntoViewIfNeeded()
  const outline = () => badge.evaluate((e) => [getComputedStyle(e).borderTopColor, getComputedStyle(e).boxShadow].join(' '))
  await page.mouse.move(0, 0)
  const rest = await outline()
  // A darker outline on hover, as a text field has.
  await badge.hover()
  const hover = await outline()
  expect(hover).not.toBe(rest)
  await badge.locator('[data-badge-pencil]').click()
  await expect(badge.locator('input')).toBeFocused()
  // While typing, a thicker outline in the field colour.
  await page.mouse.move(0, 0)
  expect(await outline()).not.toBe(rest)
  expect(await badge.evaluate((e) => getComputedStyle(e).boxShadow)).not.toBe('none')
  // A value that is worked out has neither.
  const worked = page.locator('[data-value-badge]:not([data-editable])').filter({ hasNot: page.locator('input') })
  expect(await worked.count()).toBeGreaterThan(5)
  expect(await page.locator('[data-value-badge]:not([data-editable]) [data-badge-pencil]').count()).toBe(0)
})

test('a parameter edited in the tree reaches every view, the shared calculations and a reload', async ({ page }) => {
  const errs = errors(page)
  await ready(page)
  const before = await agreed(page)
  // What the shared calculations page shows (its count of people among it).
  const sharedPeople = async () => {
    await page.getByRole('button', { name: 'Shared calculations' }).click()
    const box = page.locator('[data-node="people"]').first()
    await expect(box).toBeVisible()
    // The whole page's text and the values in its fields: every number the page shows.
    const text = await page.evaluate(() => document.body.innerText + [...document.querySelectorAll('input')].map((i) => i.value).join(' '))
    await page.getByRole('button', { name: /Palme/ }).first().click()
    await expect(page.locator('[data-node="result"]')).toBeVisible()
    return text
  }
  const peopleBefore = await sharedPeople()

  // Ten times as many people within reach: the starting probabilities that count people move, and with them every result.
  // (Andersson is one of the men with a handgun, and the licensed ones within reach do not grow with it, so it takes a big change.)
  const reach = await reachField(page)
  await reach.fill('1000000')
  await reach.press('Enter')
  await expect.poll(async () => (await agreed(page)).Andersson).not.toBe(before.Andersson)
  const after = await agreed(page)
  expect(after.Andersson).not.toBe(before.Andersson)
  expect(after.Engström).not.toBe(before.Engström)
  // The same count on the shared calculations page, worked out again from the same edit.
  const peopleAfter = await sharedPeople()
  expect(peopleAfter).not.toBe(peopleBefore)
  expect(peopleAfter).toContain('1,000,000')

  // The edit is a custom scenario, kept in this browser: after a reload the page starts on the built-in scenario,
  // and picking the custom one shows the edit again, in every view.
  await page.goto('/?lang=en')
  await expect(page.locator('[data-node="result"]')).toBeVisible()
  await expect(await reachField(page)).not.toHaveValue(/^1,?000,?000$/)
  await page.getByRole('combobox').first().click()
  await page.getByRole('option', { name: /Custom 1/ }).click()
  await expect(await reachField(page)).toHaveValue(/^1,?000,?000$/)
  expect(await agreed(page)).toEqual(after)
  expect(errs).toEqual([])
})

test('an evidence switch reaches every view, and every switch for that evidence; switched back, nothing has changed', async ({ page }) => {
  const errs = errors(page)
  await ready(page)
  const before = await agreed(page)

  const gun = page.locator('[data-node="evidence:andersson_alone/gun"] [data-button="evidence"]')
  await expect(gun).toHaveAttribute('aria-pressed', 'true')
  await gun.click()
  await expect(gun).toHaveAttribute('aria-pressed', 'false')
  // Every view follows the switch, the headline chart and the table too.
  const off = await agreed(page)
  expect(off.Andersson).toBeLessThan(before.Andersson)

  // The pieces of gun evidence show as off wherever they are drawn: in the evidence list and the shared calculations.
  await page.getByRole('tab', { name: /^Counted/ }).click()
  const listed = page.locator('[data-button="evidence"]')
  expect(await listed.evaluateAll((bs) => bs.filter((b) => b.getAttribute('aria-pressed') === 'false').length)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Shared calculations' }).click()
  await expect(page.locator('[data-node="result"]')).toHaveCount(0)
  const pressed = await page.locator('[data-button="evidence"]').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-pressed')))
  expect(pressed).toContain('false')

  // Back on, from the model page: every view as it was.
  await page.getByRole('button', { name: /Palme/ }).first().click()
  await page.locator('[data-node="evidence:andersson_alone/gun"] [data-button="evidence"]').click()
  expect(await agreed(page)).toEqual(before)
  expect(errs).toEqual([])
})

test('the headline follows every kind of switch: a piece of evidence, and a box that is not evidence', async ({ page }) => {
  await ready(page)
  const before = await agreed(page)
  for (const node of ['evidence:andersson_alone/gun', 'evidence:andersson_alone']) {
    const button = page.locator(`[data-node="${node}"] [data-button="evidence"]`).first()
    await button.click()
    const off = await agreed(page)
    expect(off.Andersson, node).toBeLessThan(before.Andersson)
    await button.click()
    expect(await agreed(page), node).toEqual(before)
  }
})

test('Swedish shows the same numbers as English, with every text filled in', async ({ page }) => {
  const errs = errors(page)
  await ready(page, '/?lang=en')
  const en = await agreed(page)
  await ready(page, '/?lang=sv')
  await expect(page.getByRole('button', { name: 'Gemensamma beräkningar' })).toBeVisible()
  const sv = await agreed(page)
  expect(sv).toEqual(en)
  for (const lang of ['sv', 'en']) {
    for (const view of ['', '&view=calculations', '&view=how']) {
      await page.goto(`/?lang=${lang}${view}`)
      await page.waitForLoadState('networkidle')
      const text = await page.locator('body').innerText()
      expect(text.length, `${lang}${view}`).toBeGreaterThan(500)
      // No placeholder left unfilled, no missing text, no number that failed.
      expect(text, `${lang}${view}`).not.toMatch(/\{\{|\}\}|undefined|\[object |NaN|Infinity/)
    }
  }
  expect(errs).toEqual([])
})

test('a link to a suspect’s tab opens his tree, with the same number as the chart', async ({ page }) => {
  await ready(page, '/?lang=en#engstrom')
  await expect(page.locator('[data-node="result"]')).toContainText('Engström')
  const h = await headline(page)
  expect(await treeResult(page)).toBe(h.Engström)
})

/** Every card's buttons: how far they sit from the card's top and from its side (right for the switches, left for the power button). */
const insets = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-calc-node] .node-actions:not(.node-row)')].flatMap((b) => {
      // A group's corner is its outermost holder's: a button further in is not in the corner.
      if (b.parentElement!.closest('.node-actions:not(.node-row)')) return []
      const card = b.closest('[data-calc-node]')!
      const r = b.getBoundingClientRect()
      const c = card.getBoundingClientRect()
      if (r.width === 0) return []
      const right = b.classList.contains('node-switches')
      return [{ node: card.getAttribute('data-node'), row: !!b.closest('.node-row'), chip: !!card.querySelector(':scope > [data-op-chip]'), top: Math.round(r.top - c.top), side: Math.round(right ? c.right - r.right : r.left - c.left) }]
    }),
  )

for (const [name, width] of [['wide', 1400], ['phone', 390]] as const) {
  test(`every button in the tree can be pressed: nothing lies over it (${name})`, async ({ page }) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width, height: 1000 })
    await ready(page)
    // The first row of boxes open too, as in the test below.
    for (const b of await page.locator('[data-button="inputs"][aria-pressed="false"]').all()) await b.click({ timeout: 2000 }).catch(() => undefined)
    // Each button brought into view, then what a tap on its middle would hit: the button itself, or nothing counts.
    const covered = await page.evaluate(() => {
      const out: string[] = []
      const buttons = [...document.querySelectorAll<HTMLElement>('[data-calc-backdrop] button')]
      for (const b of buttons) {
        b.scrollIntoView({ block: 'center', inline: 'center' })
        const r = b.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        if (!hit || !(hit === b || b.contains(hit))) {
          const box = b.closest('[data-node]')?.getAttribute('data-node') ?? b.getAttribute('data-inputs-of')
          out.push(`${b.getAttribute('aria-label')} on ${box}: under ${hit ? `${hit.tagName.toLowerCase()}.${String(hit.className).split(' ')[0]}` : 'nothing'}`)
        }
      }
      return { n: buttons.length, out }
    })
    expect(covered.n).toBeGreaterThan(20)
    expect(covered.out).toEqual([])
  })
}

for (const [name, width] of [['wide', 1400], ['phone', 390]] as const) {
  test(`every card's title sits right under its chip, its buttons together in its middle under the title and description (${name})`, async ({ page }) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width, height: 1000 })
    await ready(page)
    // Open the first row of boxes too, so cards with and without a chip, wide and narrow, are all measured.
    for (const b of await page.locator('[data-button="inputs"][aria-pressed="false"]').all()) await b.click({ timeout: 2000 }).catch(() => undefined)
    const rows = await page.evaluate(() =>
      [...document.querySelectorAll('[data-calc-node] > .node-row')].flatMap((row) => {
        const card = row.parentElement!
        const buttons = [...row.querySelectorAll('button')].map((b) => b.getBoundingClientRect()).filter((r) => r.width > 0)
        if (buttons.length === 0) return []
        const c = card.getBoundingClientRect()
        const [left, right] = [Math.min(...buttons.map((r) => r.left)), Math.max(...buttons.map((r) => r.right))]
        const top = Math.min(...buttons.map((r) => r.top))
        const chip = card.querySelector(':scope > [data-op-chip]')?.getBoundingClientRect()
        const title = card.querySelector(':scope > * > [data-title]')?.getBoundingClientRect()
        const text = [...card.querySelectorAll(':scope > * > [data-title], :scope > * > [data-description]')].map((t) => t.getBoundingClientRect().bottom)
        return [{
          node: card.getAttribute('data-node'),
          chip: !!chip,
          corner: !!card.querySelector(':scope > [data-side-corner]'),
          off: Math.round(left - c.left - (c.right - right)),
          // The title's top: how far under the chip (or the card's top, without one).
          title: title ? Math.round(title.top - (chip ? chip.bottom : c.top)) : null,
          // The buttons' top: how far under the title and the description.
          buttons: text.length ? Math.round(top - Math.max(...text)) : null,
        }]
      }),
    )
    expect(rows.length).toBeGreaterThan(5)
    expect(rows.some((x) => x.chip)).toBe(true)
    // In the middle: as much room on the left of the buttons as on the right.
    expect(rows.filter((x) => Math.abs(x.off) > 2)).toEqual([])
    // The title right under the chip (at the top of a card without one), never pushed down by the buttons; only a value's
    // badge in the corner keeps it lower.
    expect(rows.filter((x) => !x.corner && x.title !== null && (x.title < 0 || x.title > 8))).toEqual([])
    // The buttons under the title and the description, never on them.
    expect(rows.filter((x) => x.buttons !== null && (x.buttons < 0 || x.buttons > 12))).toEqual([])
    // A value card with its badge in the corner keeps its buttons in the corners, as far from the top as from the side.
    const corners = (await insets(page)).filter((x) => !x.row)
    expect(corners.filter((x) => Math.abs(x.top - x.side) > 1)).toEqual([])
  })

  test(`the tree scrolls across the whole width, and scrolled to either end its boxes keep a little room (${name})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 })
    await ready(page)
    for (const b of await page.locator('[data-button="inputs"][aria-pressed="false"]').all()) await b.click({ timeout: 2000 }).catch(() => undefined)
    const ends = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[data-calc-backdrop][data-bleed] [data-fork-edge]')].filter((f) => f.getBoundingClientRect().width > 0).map((fork) => {
        const backdrop = fork.closest('[data-calc-backdrop]')!.getBoundingClientRect()
        const f = fork.getBoundingClientRect()
        // How far the boxes nearest the fork's sides are from them, scrolled all the way to one end and then the other.
        const room = () => {
          const cards = [...fork.querySelectorAll('[data-calc-node]')].map((c) => c.getBoundingClientRect()).filter((r) => r.width > 0)
          return { left: Math.min(...cards.map((r) => r.left)) - f.left, right: f.right - Math.max(...cards.map((r) => r.right)) }
        }
        fork.scrollLeft = 0
        const atLeft = room().left
        fork.scrollLeft = fork.scrollWidth
        const atRight = room().right
        fork.scrollLeft = 0
        return { scrolls: fork.scrollWidth > fork.clientWidth, toEdges: Math.abs(f.left - backdrop.left) + Math.abs(f.right - backdrop.right), atLeft, atRight, screen: [backdrop.left, window.innerWidth - backdrop.right] }
      }),
    )
    expect(ends.length).toBeGreaterThan(0)
    // The scrolling reaches the backdrop's edges (on a phone, the screen's: no margin outside the tree).
    expect(ends.filter((x) => x.toEdges > 1)).toEqual([])
    if (name === 'phone') {
      expect(ends.some((x) => x.scrolls)).toBe(true)
      expect(ends.filter((x) => x.screen.some((d) => Math.abs(d) > 1))).toEqual([])
    }
    // Inside it, a little room at either end, however far it is scrolled.
    expect(ends.filter((x) => x.atLeft < 6 || x.atRight < 6)).toEqual([])
  })

  test(`every chip and every value badge lies half on its card, half outside (${name})`, async ({ page }) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width, height: 1000 })
    await ready(page)
    for (const b of await page.locator('[data-button="inputs"][aria-pressed="false"]').all()) await b.click({ timeout: 2000 }).catch(() => undefined)
    const { chips, badges } = await page.evaluate(() => {
      const part = (on: number, height: number) => ({ on: Math.round(on * 10) / 10, height: Math.round(height * 10) / 10 })
      // A chip on the top edge: how much of it lies on its card.
      const chips = [...document.querySelectorAll('[data-calc-node] > [data-op-chip]')].map((chip) => {
        const r = chip.getBoundingClientRect()
        return { node: chip.parentElement!.getAttribute('data-node'), ...part(r.bottom - chip.parentElement!.getBoundingClientRect().top, r.height) }
      })
      // A value badge: the card right above it, if it sits on one (and not on an arrow), and how much of it lies on it.
      const badges = [...document.querySelectorAll('[data-value-badge]')].flatMap((badge) => {
        const r = badge.getBoundingClientRect()
        if (r.width === 0) return []
        if (badge.closest('[data-calc-legend]')) return []
        const x = r.left + r.width / 2
        const card = [...document.querySelectorAll('[data-calc-node]')]
          .map((c) => ({ c, b: c.getBoundingClientRect() }))
          .filter(({ b }) => b.width > 0 && b.left < x && x < b.right && r.top < b.bottom && b.bottom < r.bottom)
          .sort((a, b) => a.b.width - b.b.width)[0]?.c
        if (!card) return []
        return [{ node: card.getAttribute('data-node'), ...part(card.getBoundingClientRect().bottom - r.top, r.height) }]
      })
      return { chips, badges }
    })
    expect(chips.length).toBeGreaterThan(5)
    expect(badges.length).toBeGreaterThan(5)
    // Half on the card (to the pixel), half above it or below it.
    expect(chips.filter((x) => Math.abs(x.on - x.height / 2) > 1)).toEqual([])
    expect(badges.filter((x) => Math.abs(x.on - x.height / 2) > 1)).toEqual([])
  })
}

test('a box’s pencil opens the box itself, with its formula and every parameter it depends on, those that go straight into it first', async ({ page }) => {
  const errs = errors(page)
  await ready(page)
  const pencils = page.locator('[data-calc-node] button[aria-label="Edit this box"]')
  expect(await pencils.count()).toBeGreaterThan(3)
  /** Opens a box by its pencil: the card drawn in the dialog, the parameters listed under it and their headings. */
  const opened = async (pencil: ReturnType<typeof page.locator>) => {
    await pencil.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    const card = await dialog.locator('[data-opened-card]').getAttribute('data-opened-card')
    const formula = await dialog.locator('[data-opened-card] .katex').count()
    const rows = await dialog.locator('[data-params-list] [data-param-rows] > *').count()
    const straight = await dialog.locator('[data-param-group=""] [data-param-rows] > *').count()
    const headings = await dialog.locator('[data-param-group-title]').allTextContents()
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(dialog).toHaveCount(0)
    return { card, formula, rows, straight, headings }
  }
  const all = await opened(treeParams(page))
  expect(all.card).toBe('parameters')
  expect(all.rows).toBeGreaterThan(20)
  expect(all.headings).toEqual(['Into this box'])
  // Bayes' rule is his weight over all cases together: nothing goes straight into it, and everything it depends on
  // is listed by the box it goes into, each number once.
  const bayes = await opened(page.locator('[data-node^="posterior:"] button[aria-label="Edit this box"]').first())
  expect(bayes.card).toMatch(/^posterior:/)
  expect(bayes.formula).toBeGreaterThan(0)
  expect(bayes.straight).toBe(0)
  expect(bayes.rows).toBeGreaterThan(20)
  expect(bayes.headings.length).toBeGreaterThan(10)
  expect(new Set(bayes.headings).size).toBe(bayes.headings.length)
  // A shared calculation with a parameter that goes straight into it: that one first, then those of the calculation it uses.
  await page.goto('/?lang=en&view=calculations')
  const box = page.locator('[data-node="illegal_357_per_man"]').first()
  await expect(box).toBeVisible()
  const share = await opened(box.locator('button[aria-label="Edit this box"]').first())
  expect(share).toMatchObject({ card: 'illegal_357_per_man', straight: 1 })
  expect(share.headings[0]).toBe('Into this box')
  expect(share.rows).toBeGreaterThan(1)
  expect(share.formula).toBeGreaterThan(0)
  // Inside the opened box, its inputs are one click away, each with a pencil of its own; Escape closes it.
  await box.locator('button[aria-label="Edit this box"]').first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('button[aria-label="Edit this box"]')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Show the inputs' }).click()
  await expect(dialog.locator('[data-node="illegal_357_per_man/illegal_357s"] button[aria-label="Edit this box"]')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  // The page's own card is as it was: its formula off.
  await expect(box.locator('[data-button="formula"]').first()).toHaveAttribute('aria-pressed', 'false')
  expect(errs).toEqual([])
})

test('in a box’s dialog, the reasoning behind a number opens under its row, and the fields line up across the groups', async ({ page }) => {
  const errs = errors(page)
  await ready(page)
  await page.locator('[data-node^="posterior:"] button[aria-label="Edit this box"]').first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  // Every row's last field ends at the same place, also in a group with no reasoning in it.
  const ends = await dialog.locator('[data-param-row]').evaluateAll((rows) =>
    rows.flatMap((r) => {
      const fields = [...r.querySelectorAll('input[type="text"], input:not([type])')]
      return fields.length ? [Math.round(fields[fields.length - 1].getBoundingClientRect().right)] : []
    }),
  )
  expect(ends.length).toBeGreaterThan(20)
  expect(new Set(ends).size).toBe(1)
  // Folded at first; its chevron opens it under the row, and folds it again.
  const row = dialog.locator('[data-param-row="licensed_357_stockholm"]')
  const button = row.locator('[data-button="reasoning"]')
  await expect(dialog.locator('[data-reasoning]')).toHaveCount(0)
  await button.click()
  const text = row.locator('[data-reasoning="licensed_357_stockholm"]')
  await expect(text).toBeVisible()
  await expect(text).toContainText('SOU 1999:88')
  const [field, under] = await Promise.all([row.locator('input').first().boundingBox(), text.boundingBox()])
  expect(under!.y).toBeGreaterThanOrEqual(field!.y + field!.height)
  await button.click()
  await expect(dialog.locator('[data-reasoning]')).toHaveCount(0)
  expect(errs).toEqual([])
})

test('a box that is not evidence can be switched off where its operator has an identity: all his evidence, as 1 in his weight', async ({ page }) => {
  const errs = errors(page)
  await ready(page)
  const before = await treeResult(page)
  const all = page.locator('[data-node="evidence:andersson_alone"] [data-button="evidence"]').first()
  await expect(all).toHaveAttribute('aria-label', 'Switch off')
  // The switch top left; the pencil top right, right before the formula button.
  const card = page.locator('[data-node="evidence:andersson_alone"]').first()
  expect(await card.locator('.node-actions:not(.node-switches):not(.node-row)').first().getByRole('button').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')))).toEqual(['Switch off'])
  expect(await card.locator('.node-switches').first().getByRole('button').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')))).toEqual(['Edit this box', 'Show the formula'])
  await all.click()
  await expect(all).toHaveAttribute('aria-pressed', 'false')
  // His weight is then his start alone: far below what the evidence gives.
  const off = await treeResult(page)
  expect(off).not.toBe(before)
  await all.click()
  expect(await treeResult(page)).toBe(before)
  // His weight is also the top of his fraction (Bayes' rule), where nothing leaves it as it is: it gets no switch.
  await expect(page.locator('[data-node="weight:andersson_alone"]').first()).toBeVisible()
  await expect(page.locator('[data-node="weight:andersson_alone"] > * [data-button="evidence"]')).toHaveCount(0)
  expect(errs).toEqual([])
})

test('a value a parameter cannot have: its field is marked, what depends on it says why, the rest keeps its numbers', async ({ page }) => {
  const errs = errors(page)
  await ready(page)
  const before = await agreed(page)
  await treeParams(page).click()
  const dialog = page.getByRole('dialog')
  const field = dialog.getByRole('textbox', { name: 'Engström’s age', exact: false })
  const was = await field.inputValue()
  const start = page.locator('[data-node^="start:"]').first()
  const startText = await start.innerText()
  await field.fill('-5')
  // The dialog stays, with the field marked and what it can be under it.
  await expect(dialog).toBeVisible()
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  await expect(dialog).toContainText('From 0 to 120')
  await expect(page.locator('[data-node="result"]')).toContainText('No result')
  // The badges it passes through are red: everyone else's, and Bayes' rule's.
  await expect(page.locator('[data-error]')).toHaveCount(2)
  await expect(page.locator('[data-error]').first()).toHaveText('No result')
  // The starting probability does not depend on his age.
  expect(await start.innerText()).toBe(startText)
  await field.fill(was)
  await expect(page.locator('[data-error]')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Close' }).click()
  expect(await agreed(page)).toEqual(before)
  expect(errs).toEqual([])
})

test('a chance typed through 0 (0, 0., 0.0, 0.05) never stops the page', async ({ page }) => {
  const errs = errors(page)
  await ready(page)
  await treeParams(page).click()
  const field = page.getByRole('dialog').getByRole('textbox', { name: /Metal Piercing/ }).first()
  await field.fill('')
  await field.pressSequentially('0.05', { delay: 50 })
  await expect(field).toHaveValue('0.05')
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await agreed(page)
  expect(errs).toEqual([])
})

test('the scenario, with an edited value and a switch off, can be copied and downloaded as the same JSON', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await ready(page)
  const menu = () => page.getByRole('button', { name: 'Save the scenario as JSON' }).first().click()
  const copied = async () => {
    await page.evaluate(() => navigator.clipboard.writeText(''))
    await menu()
    await page.getByRole('menuitem', { name: 'Copy as JSON' }).click()
    await expect(page.getByText('Copied the scenario as JSON')).toBeVisible()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).not.toBe('')
    return page.evaluate(() => navigator.clipboard.readText())
  }
  const before = JSON.parse(await copied())
  expect(before.switchedOff).toEqual([])

  await page.locator('[data-node="evidence:andersson_alone/gun"] [data-button="evidence"]').click()
  const reach = await reachField(page)
  await reach.fill('200000')
  await reach.press('Enter')
  await expect(page.getByRole('combobox').first()).toContainText('Custom 1')
  const text = await copied()
  const after = JSON.parse(text)
  expect(after.scenario).toBe('Custom 1')
  expect(after.switchedOff.length).toBeGreaterThan(0)
  // The edited value, and only that one, is different.
  const changed = Object.keys(after.values).filter((k) => after.values[k] !== before.values[k])
  expect(changed.map((k) => after.values[k])).toEqual([200000])

  await menu()
  const download = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: 'Download as JSON' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('palme-scenario-custom-1.json')
  expect(readFileSync(await file.path(), 'utf8')).toBe(text.replace(/\r\n/g, '\n'))
})

test('a saved scenario from before the model changed is marked, cannot be picked, and can be deleted', async ({ page }) => {
  const errs = errors(page)
  await ready(page)
  const before = await agreed(page)
  // One that fits, made here, and one that names a parameter the model does not have.
  await page.locator('[data-node="evidence:andersson_alone/gun"] [data-button="evidence"]').click()
  await expect(page.getByRole('combobox').first()).toContainText('Custom 1')
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('palme-bayes', 1)
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const tx = open.result.transaction('scenarios', 'readwrite')
          tx.objectStore('scenarios').put({ id: 'custom-old', n: 2, values: { a_parameter_since_removed: 1 }, off: [] })
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
        }
      }),
  )
  await ready(page)
  const picker = page.getByRole('combobox').first()
  await picker.click()
  const warning = page.getByText('The model has changed; cannot be loaded')
  await expect(warning).toHaveCount(1)
  await page.getByRole('option', { name: /Custom 2/ }).click()
  await expect(picker).toContainText('Realistic')
  expect(await agreed(page)).toEqual(before)
  await picker.click()
  await page.getByRole('button', { name: 'Delete Custom 2' }).click()
  await expect(warning).toHaveCount(0)
  expect(errs).toEqual([])
})

test('every box with inputs has one arrow into it, ending in the middle of its chip, with the button that folds its inputs on it', async ({ page }) => {
  // Opens every box on two pages, a few times over: slower than the default allows.
  test.setTimeout(150_000)
  const errs = errors(page)
  /** Every arrow into a box, as drawn: where its head ends against the box's chip (or top edge), and its button. */
  const check = () =>
    page.evaluate(() => {
      const out: string[] = []
      let arrows = 0
      let open = 0
      for (const arrow of document.querySelectorAll('[data-inputs-arrow]')) {
        // In a legend it is a picture of the button, into nothing.
        if (arrow.closest('[data-calc-legend]')) continue
        // Open: the arrow under the fork's branches, into the box they join. Folded: the arrow right above the box.
        const forkArrow = arrow.parentElement!.hasAttribute('data-fork-arrow') ? arrow.parentElement! : undefined
        const card = forkArrow ? [...forkArrow.parentElement!.children].find((c) => c.hasAttribute('data-fork-join'))?.children[0] : arrow.nextElementSibling
        if (!card?.hasAttribute('data-node')) {
          out.push(`an arrow into no box (${card?.outerHTML.slice(0, 60)})`)
          continue
        }
        arrows++
        const name = card.getAttribute('data-node')
        const head = arrow.lastElementChild!.getBoundingClientRect()
        const chip = [...card.children].find((c) => c.hasAttribute('data-op-chip'))?.getBoundingClientRect()
        const end = chip ? chip.top : card.getBoundingClientRect().top
        if (Math.abs(head.bottom - end) > 1) out.push(`${name}: the arrow stops ${(end - head.bottom).toFixed(1)}px from ${chip ? 'its chip' : 'the box'}`)
        if (chip && Math.abs(head.left + head.width / 2 - (chip.left + chip.width / 2)) > 1) out.push(`${name}: the arrow is not in the middle of its chip`)
        const button = arrow.querySelector('[data-button="inputs"]')
        if (!button) continue
        if (button.getAttribute('data-inputs-of') !== name) out.push(`${name}: the button on its arrow folds ${button.getAttribute('data-inputs-of')}`)
        const pressed = button.getAttribute('aria-pressed') === 'true'
        if (pressed) open++
        // Folded, the button is the arrow's tail; open, the inputs' lines come into it from above.
        if (!pressed && arrow.firstElementChild !== button) out.push(`${name}: folded, its button is not at the arrow's tail`)
        if (pressed !== !!forkArrow) out.push(`${name}: its button says ${pressed ? 'open' : 'folded'}, but its inputs are ${forkArrow ? 'shown' : 'not shown'}`)
      }
      return { arrows, open, out }
    })
  for (const [width, url] of [
    [1400, '/?lang=en'],
    [400, '/?lang=en'],
    [1400, '/?lang=en&view=calculations'],
  ] as const) {
    await page.setViewportSize({ width, height: 1000 })
    await page.goto(url)
    await expect(page.locator('[data-node]').first()).toBeVisible()
    await page.waitForTimeout(500)
    // As the page starts: some boxes open, some folded.
    const start = await check()
    expect(start.out, `${width} ${url}`).toEqual([])
    expect(start.arrows).toBeGreaterThan(start.open)
    // Every box open, so every fork is drawn.
    for (let round = 0; round < 14; round++) {
      const opened = await page.evaluate(() => {
        const buttons = [...document.querySelectorAll('button[aria-label="Show the inputs"]')] as HTMLElement[]
        buttons.forEach((b) => b.click())
        return buttons.length
      })
      if (!opened) break
      await page.waitForTimeout(300)
    }
    await page.waitForTimeout(500)
    const all = await check()
    // One arrow into every box with inputs, each open now.
    expect(all.arrows, `${width} ${url}`).toBeGreaterThan(20)
    expect(all.arrows, `${width} ${url}`).toBe(await page.locator('[data-calc-node][data-inputs="above"]').count())
    expect(all.open, `${width} ${url}`).toBe(all.arrows - (await page.locator('[data-fork-arrow]:not(:has([data-button="inputs"]))').count()))
    expect(all.out, `${width} ${url}`).toEqual([])
  }
  expect(errs).toEqual([])
})
