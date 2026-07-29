import { expect, test } from '@playwright/test'

import { openFixturePage } from '../harness/pageSetup.ts'
import { fixturePageUrl } from '../harness/paths.ts'
import { SEARCH_SETTLE_MS } from '../harness/timing.ts'

// .menu-dropdown's own .hidden is opacity/pointer-events only, never
// display (menu.css) — Playwright's toBeVisible()/toBeHidden() would pass
// either way for an element like this (non-zero bounding box regardless
// of opacity), so every check here goes through the class/attribute
// directly rather than those matchers.

test.describe('menu', () => {
  test('opens upward normally, with the dropdown fully inside the viewport', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await openFixturePage(
      page,
      fixturePageUrl('default')
    )

    await page.locator('#menu-button').click()
    const dropdown = page.locator('#menu-dropdown')
    await expect(dropdown).not.toHaveClass(/hidden/)
    await expect(dropdown).not.toHaveClass(/flip-down/)
    const box = await dropdown.boundingBox()
    expect(box).not.toBeNull()
    if (box !== null) {
      expect(box.y).toBeGreaterThanOrEqual(0)
    }

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })

  test('flips downward instead of clipping above the viewport when the tree is collapsed to nothing', async ({
    page,
  }) => {
    // Short enough that masthead + collapsed footer alone leave no real
    // room above the menu button — the default 640px viewport (plenty of
    // margin even fully collapsed, see the sibling "opens upward normally"
    // test) doesn't reliably reproduce the real incident this covers on
    // its own; the short viewport is what actually forces the "nowhere
    // left to open upward into" condition deterministically.
    await page.setViewportSize({ width: 480, height: 260 })
    const { consoleErrors, pageErrors } = await openFixturePage(
      page,
      fixturePageUrl('default')
    )

    // A zero-result search collapses every letter-group, pulling the
    // sticky footer up close enough to the sticky masthead that there's
    // no longer room above the menu button to open into — the real
    // incident this covers: the dropdown rendering above the viewport
    // entirely, or the masthead clipping it.
    await page.locator('#search-input').fill('zzz-no-such-color-zzz')
    await page.waitForTimeout(SEARCH_SETTLE_MS)
    await expect(page.locator('#search-result-count')).toHaveText('0 matches')

    await page.locator('#menu-button').click()
    const dropdown = page.locator('#menu-dropdown')
    await expect(dropdown).not.toHaveClass(/hidden/)
    await expect(dropdown).toHaveClass(/flip-down/)

    const dropdownBox = await dropdown.boundingBox()
    const mastheadBox = await page.locator('.page').boundingBox()
    expect(dropdownBox).not.toBeNull()
    if (dropdownBox !== null) {
      // Never positioned above the viewport entirely.
      expect(dropdownBox.y).toBeGreaterThanOrEqual(0)
    }
    if (dropdownBox !== null && mastheadBox !== null) {
      // Never clipped underneath the sticky masthead.
      expect(dropdownBox.y).toBeGreaterThanOrEqual(
        mastheadBox.y + mastheadBox.height
      )
    }

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })

  test('Escape and an outside click both close the menu', async ({ page }) => {
    const { consoleErrors, pageErrors } = await openFixturePage(
      page,
      fixturePageUrl('default')
    )

    const menuButton = page.locator('#menu-button')
    const dropdown = page.locator('#menu-dropdown')

    await menuButton.click()
    await expect(dropdown).not.toHaveClass(/hidden/)
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await expect(dropdown).toHaveClass(/hidden/)
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false')

    await menuButton.click()
    await expect(dropdown).not.toHaveClass(/hidden/)
    await page.locator('h2').click()
    await expect(dropdown).toHaveClass(/hidden/)

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })
})
