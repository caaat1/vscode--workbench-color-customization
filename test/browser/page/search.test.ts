import { expect, test } from '@playwright/test'

import { message } from '../../../src/message.ts'
import { FixturePage } from '../fixture/page.ts'

const {
  page: { search: text },
} = message

test('a search shows and marks its match and hides the rest', async ({
  page,
}) => {
  const fixture = await FixturePage.open(page)
  const clear = page.locator('#search-clear')
  const count = page.locator('#search-result-count')
  await expect(clear).toBeHidden()
  await expect(count).toBeHidden()

  await fixture.search('debugging')
  await test.step('the match', async () => {
    await expect(clear).toBeVisible()
    await expect(count).toBeVisible()
    await expect(count).toHaveText(text.found(1, 1))
    const row = fixture.findRow('statusBar.debuggingBackground')
    await expect(row).not.toHaveClass(/search-hidden/v)
    await expect(row.locator('mark.search-match')).toBeVisible()
  })
  await expect(fixture.findRow('zPrimaryColor')).toHaveClass(/search-hidden/v)
  expect(fixture.errorList).toEqual([])
})

test('a match in the description alone is counted apart', async ({ page }) => {
  const fixture = await FixturePage.open(page)
  await fixture.search('marker')
  await expect(page.locator('#search-result-count')).toHaveText(
    text.found(1, 0)
  )
  const row = fixture.findRow('editorOverviewRuler.errorForeground')
  await expect(row).not.toHaveClass(/search-hidden/v)
  await expect(row.locator('mark.search-match')).toHaveCount(0)
  await expect(row).toHaveClass(/search-description-match/v)
  expect(fixture.errorList).toEqual([])
})

test('a match in name and description gets both marks', async ({ page }) => {
  const fixture = await FixturePage.open(page)
  await fixture.search('background')
  const row = fixture.findRow('statusBar.debuggingBackground')
  await expect(row).not.toHaveClass(/search-hidden/v)
  await expect(row.locator('mark.search-match')).toBeVisible()
  await expect(row).toHaveClass(/search-description-match/v)
  expect(fixture.errorList).toEqual([])
})

test('clearing the search takes the description mark away', async ({
  page,
}) => {
  const fixture = await FixturePage.open(page)
  const row = fixture.findRow('editorOverviewRuler.errorForeground')
  await fixture.search('marker')
  await expect(row).toHaveClass(/search-description-match/v)
  await page.locator('#search-clear').click()
  await expect(row).not.toHaveClass(/search-description-match/v)
  expect(fixture.errorList).toEqual([])
})

test('clearing the search brings every row back', async ({ page }) => {
  const fixture = await FixturePage.open(page)
  const clear = page.locator('#search-clear')
  const other = fixture.findRow('zPrimaryColor')
  await fixture.search('statusbar.background')
  await expect(other).toHaveClass(/search-hidden/v)

  await clear.click()
  await test.step('all is as before', async () => {
    await expect(page.locator('#search-input')).toHaveValue('')
    await expect(clear).toBeHidden()
    await expect(page.locator('#search-result-count')).toBeHidden()
    await expect(other).not.toHaveClass(/search-hidden/v)
  })
  expect(fixture.errorList).toEqual([])
})
