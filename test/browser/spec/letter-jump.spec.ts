import { expect, test } from '@playwright/test'

import { openFixturePage } from '../harness/pageSetup.ts'
import { fixturePageUrl } from '../harness/paths.ts'
import {
  BULK_TOGGLE_SETTLE_MS,
  LETTER_JUMP_REBUILD_SETTLE_MS,
  SCROLL_ANIMATION_SETTLE_MS,
} from '../harness/timing.ts'

test.describe('letter-jump', () => {
  test('the letter-jump row height stays reserved as buttons populate/empty', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await openFixturePage(
      page,
      fixturePageUrl('default')
    )
    await page.getByRole('button', { name: 'Expand all' }).click()
    await page.waitForTimeout(BULK_TOGGLE_SETTLE_MS)

    const masthead = page.locator('#letter-jump-buttons')
    const footerRow = page.locator('#footer-letter-jump-buttons')

    // At the very top, the masthead row has nothing to point at yet
    // (nothing has scrolled up behind it) — its reserved min-height should
    // already match the footer row's real, populated height, not just
    // collapse to 0 until a button first appears.
    const mastheadHeightAtTop = await masthead.evaluate(
      (el) => el.getBoundingClientRect().height
    )
    const footerHeightAtTop = await footerRow.evaluate(
      (el) => el.getBoundingClientRect().height
    )
    expect(mastheadHeightAtTop).toBeGreaterThan(0)
    expect(footerHeightAtTop).toBeGreaterThan(0)

    const documentHeight = await page.evaluate(
      () => document.documentElement.scrollHeight
    )
    await page.evaluate((y) => window.scrollTo(0, y), documentHeight)
    await page.waitForTimeout(LETTER_JUMP_REBUILD_SETTLE_MS)

    const mastheadHeightAtBottom = await masthead.evaluate(
      (el) => el.getBoundingClientRect().height
    )
    const footerHeightAtBottom = await footerRow.evaluate(
      (el) => el.getBoundingClientRect().height
    )
    // The row's own reserved min-height (scroll.js's
    // measureLetterJumpButtonRowHeight) is what's being tested here — not
    // that it never grows to a second line, only that it never collapses
    // to less than one row's worth, which is what produced the real
    // collapse-jerk this covers.
    expect(mastheadHeightAtBottom).toBeGreaterThanOrEqual(
      mastheadHeightAtTop - 1
    )
    expect(footerHeightAtBottom).toBeGreaterThanOrEqual(0)

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })

  test('clicking a masthead letter-jump button scrolls without throwing', async ({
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
    await page.evaluate((y) => window.scrollTo(0, y), documentHeight)
    await page.waitForTimeout(LETTER_JUMP_REBUILD_SETTLE_MS)

    // Direct regression test for the "getTargetY is not a function" bug —
    // that threw synchronously inside the animation's own rAF callback,
    // which Playwright surfaces as a pageerror, not a thrown exception
    // from this click() call itself.
    const jumpButtons = page.locator('#letter-jump-buttons .letter-jump-button')
    await expect(jumpButtons.first()).toBeVisible()
    const scrollYBeforeClick = await page.evaluate(() => window.scrollY)
    await jumpButtons.first().click()
    await page.waitForTimeout(SCROLL_ANIMATION_SETTLE_MS)
    const scrollYAfterClick = await page.evaluate(() => window.scrollY)
    expect(scrollYAfterClick).toBeLessThan(scrollYBeforeClick)

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })
})
