import type { Locator, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

import { openFixturePage } from '../harness/pageSetup.ts'
import { fixturePageUrl } from '../harness/paths.ts'
import { SEARCH_SETTLE_MS } from '../harness/timing.ts'

// data-full-key lives on the row's own <input>/buttons (leaf.ts), never on
// the <li> itself (only data-search-text does) — :has() is what actually
// gets from "the field I know the key of" to "the row search.js toggles
// .search-hidden on".
function leafRow(page: Page, fullKey: string): Locator {
  return page.locator(
    `li.leaf:has(input.rgb-input[data-full-key="${fullKey}"])`
  )
}

test.describe('search', () => {
  test('filters to a single exact match, hides the rest, and highlights it', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await openFixturePage(
      page,
      fixturePageUrl('default')
    )

    const searchInput = page.locator('#search-input')
    const searchClear = page.locator('#search-clear')
    const resultCount = page.locator('#search-result-count')

    // The clear button and result count both stay hidden with an empty box.
    await expect(searchClear).toBeHidden()
    await expect(resultCount).toBeHidden()

    // "debugging" occurs in one leaf's own rendered name
    // (statusBar.debuggingBackground shows as "debuggingBackground:") —
    // unlike a query spanning a branch/leaf boundary (e.g.
    // "statusBar.background"), this is guaranteed to actually highlight
    // somewhere in the visible row. It also happens to occur in that same
    // leaf's description ("Deprecated status bar debugging background.")
    // — the "both at once, independently" case has its own dedicated test
    // below, so this one only asserts the name-match half.
    await searchInput.fill('debugging')
    await expect(searchClear).toBeVisible()
    await page.waitForTimeout(SEARCH_SETTLE_MS)

    await expect(resultCount).toBeVisible()
    await expect(resultCount).toHaveText('1 match')

    // The matching leaf's row is visible and highlighted...
    const matchingRow = leafRow(page, 'statusBar.debuggingBackground')
    await expect(matchingRow).not.toHaveClass(/search-hidden/)
    await expect(matchingRow.locator('mark.search-match')).toBeVisible()

    // ...and an unrelated leaf is hidden.
    const unrelatedRow = leafRow(page, 'zPrimaryColor')
    await expect(unrelatedRow).toHaveClass(/search-hidden/)

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })

  test('reports a description-only match with its own breakdown', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await openFixturePage(
      page,
      fixturePageUrl('default')
    )

    const searchInput = page.locator('#search-input')
    const resultCount = page.locator('#search-result-count')

    // "marker" only occurs in editorOverviewRuler.errorForeground's own
    // description (see the fixture), never in any fullKey — a match here
    // can only ever be "by description," never "by name".
    await searchInput.fill('marker')
    await page.waitForTimeout(SEARCH_SETTLE_MS)

    await expect(resultCount).toHaveText(
      '1 match (0 by name, 1 by description)'
    )

    const matchingRow = leafRow(page, 'editorOverviewRuler.errorForeground')
    await expect(matchingRow).not.toHaveClass(/search-hidden/)
    // Nothing in this row's own visible name was highlighted — the match
    // lives entirely in the (never-rendered-as-text) description. The
    // row-level tint is what stands in for a <mark> here instead.
    await expect(matchingRow.locator('mark.search-match')).toHaveCount(0)
    await expect(matchingRow).toHaveClass(/search-description-match/)

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })

  test('a match in both the name and the description gets both highlights, independently', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await openFixturePage(
      page,
      fixturePageUrl('default')
    )

    const searchInput = page.locator('#search-input')

    // "background" is both the tail of statusBar.debuggingBackground's own
    // name (fullKey) and a word inside its own description ("...debugging
    // background."), see the fixture — a genuine both-at-once case, not
    // one masking the other.
    await searchInput.fill('background')
    await page.waitForTimeout(SEARCH_SETTLE_MS)

    const matchingRow = leafRow(page, 'statusBar.debuggingBackground')
    await expect(matchingRow).not.toHaveClass(/search-hidden/)
    await expect(matchingRow.locator('mark.search-match')).toBeVisible()
    await expect(matchingRow).toHaveClass(/search-description-match/)

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })

  test('clearing the search removes the description-match tint too', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await openFixturePage(
      page,
      fixturePageUrl('default')
    )

    const searchInput = page.locator('#search-input')
    const searchClear = page.locator('#search-clear')
    const matchingRow = leafRow(page, 'editorOverviewRuler.errorForeground')

    await searchInput.fill('marker')
    await page.waitForTimeout(SEARCH_SETTLE_MS)
    await expect(matchingRow).toHaveClass(/search-description-match/)

    await searchClear.click()
    await page.waitForTimeout(SEARCH_SETTLE_MS)
    await expect(matchingRow).not.toHaveClass(/search-description-match/)

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })

  test('clearing the search restores every row and hides the clear button/count', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await openFixturePage(
      page,
      fixturePageUrl('default')
    )

    const searchInput = page.locator('#search-input')
    const searchClear = page.locator('#search-clear')
    const resultCount = page.locator('#search-result-count')
    const unrelatedRow = leafRow(page, 'zPrimaryColor')

    await searchInput.fill('statusbar.background')
    await page.waitForTimeout(SEARCH_SETTLE_MS)
    await expect(unrelatedRow).toHaveClass(/search-hidden/)

    await searchClear.click()
    await page.waitForTimeout(SEARCH_SETTLE_MS)

    await expect(searchInput).toHaveValue('')
    await expect(searchClear).toBeHidden()
    await expect(resultCount).toBeHidden()
    await expect(unrelatedRow).not.toHaveClass(/search-hidden/)

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })
})
