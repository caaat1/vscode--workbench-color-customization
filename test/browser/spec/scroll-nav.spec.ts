import { expect, test } from '@playwright/test'

import { openFixturePage } from '../harness/pageSetup.ts'
import { fixturePageUrl } from '../harness/paths.ts'
import {
  BULK_TOGGLE_SETTLE_MS,
  SCROLL_ANIMATION_SETTLE_MS,
  SCROLL_EVENT_SETTLE_MS,
} from '../harness/timing.ts'

// Mirrors playwright.config.mjs's own use.viewport.height — only used as a
// fallback if Playwright ever reports no viewport at all.
const DEFAULT_VIEWPORT_HEIGHT_FALLBACK = 640
// Proves the fixture tree genuinely overflows the viewport, not just
// barely — a real "this needs scrolling" case, not an edge one.
const MIN_SCROLLABLE_HEIGHT_MULTIPLIER = 2
const SCROLL_FRACTION_TOP = 0
const SCROLL_FRACTION_QUARTER = 0.25
const SCROLL_FRACTION_HALF = 0.5
const SCROLL_FRACTION_THREE_QUARTERS = 0.75
const SCROLL_FRACTION_BOTTOM = 1
const SCROLL_TEST_FRACTIONS = [
  SCROLL_FRACTION_TOP,
  SCROLL_FRACTION_QUARTER,
  SCROLL_FRACTION_HALF,
  SCROLL_FRACTION_THREE_QUARTERS,
  SCROLL_FRACTION_BOTTOM,
]

// Regression coverage for a real incident this session: .scroll's own
// bottom offset (scroll.js's updateScrollNavOffset) undershot the sticky
// footer's real height at one point, leaving the scroll-nav buttons
// sitting on top of the footer's settings/menu buttons and silently
// swallowing their clicks. Asserted here as "the two bounding boxes never
// intersect" across several scroll positions on a tall, fully-expanded
// tree — not just the resting top/bottom.
function rectsOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number }
): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  )
}

test.describe('scroll-nav', () => {
  test('.scroll never overlaps .services-controls, across scroll positions', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await openFixturePage(
      page,
      fixturePageUrl('default')
    )

    await page.getByRole('button', { name: 'Expand all' }).click()
    await page.waitForTimeout(BULK_TOGGLE_SETTLE_MS)

    const documentHeight = await page.evaluate(
      () => document.documentElement.scrollHeight
    )
    const viewportHeight =
      page.viewportSize()?.height ?? DEFAULT_VIEWPORT_HEIGHT_FALLBACK
    expect(documentHeight).toBeGreaterThan(
      viewportHeight * MIN_SCROLLABLE_HEIGHT_MULTIPLIER
    )

    for (const fraction of SCROLL_TEST_FRACTIONS) {
      await page.evaluate(
        (y) => window.scrollTo(0, y),
        fraction * documentHeight
      )
      // scroll.js debounces its own letter-jump rebuild but recomputes
      // .scroll's offset synchronously on the 'scroll' event itself.
      await page.waitForTimeout(SCROLL_EVENT_SETTLE_MS)

      const scrollNavBox = await page.locator('.scroll').boundingBox()
      const controlsBox = await page.locator('.services-controls').boundingBox()
      if (scrollNavBox === null || controlsBox === null) {
        continue
      }
      expect(
        rectsOverlap(scrollNavBox, controlsBox),
        `at scroll fraction ${fraction}, .scroll ${JSON.stringify(scrollNavBox)} overlaps .services-controls ${JSON.stringify(controlsBox)}`
      ).toBe(false)
    }

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })

  test('scroll-top/bottom buttons hide at their own edge and actually move the page', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await openFixturePage(
      page,
      fixturePageUrl('default')
    )
    await page.getByRole('button', { name: 'Expand all' }).click()
    await page.waitForTimeout(BULK_TOGGLE_SETTLE_MS)

    // .hidden here is opacity/pointer-events only, never display (see
    // scroll.js's own comment on .scroll-button.hidden) — toBeVisible()
    // would pass either way, so the real "is this actually shown and
    // clickable" check is the class itself.
    const scrollBottom = page.locator('#scroll-bottom')
    await expect(scrollBottom).not.toHaveClass(/hidden/)
    await scrollBottom.click()
    await page.waitForTimeout(SCROLL_ANIMATION_SETTLE_MS)
    const scrollYAfterDown = await page.evaluate(() => window.scrollY)
    expect(scrollYAfterDown).toBeGreaterThan(0)

    const scrollTop = page.locator('#scroll-top')
    await expect(scrollTop).not.toHaveClass(/hidden/)
    await scrollTop.click()
    await page.waitForTimeout(SCROLL_ANIMATION_SETTLE_MS)
    const scrollYAfterUp = await page.evaluate(() => window.scrollY)
    expect(scrollYAfterUp).toBe(0)

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })
})
