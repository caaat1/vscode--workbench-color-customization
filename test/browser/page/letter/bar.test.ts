import { expect, test } from '@playwright/test'

import { FixturePage } from '../../fixture/page.ts'
import { fixtureSettleMs } from '../../fixture/settle.ts'

const mastheadBar = '#letter-jump-buttons'
const footerBar = '#footer-letter-jump-buttons'

test('the letter bar keeps its height as its buttons come and go', async ({
  page,
}) => {
  const fixture = await FixturePage.open(page)
  await fixture.expandAll()
  const { height } = await fixture.readBox(mastheadBar)
  expect(height).toBeGreaterThan(0)
  const footer = await fixture.readBox(footerBar)
  expect(footer.height).toBeGreaterThan(0)

  await fixture.scrollTo(await fixture.readHeight())
  const scrolled = await fixture.readBox(mastheadBar)
  expect(scrolled.height).toBeGreaterThanOrEqual(height - 1)
  expect(fixture.errorList).toEqual([])
})

test('a letter button scrolls to its letter', async ({ page }) => {
  const fixture = await FixturePage.open(page)
  await fixture.expandAll()
  await fixture.scrollTo(await fixture.readHeight())
  const first = page.locator(`${mastheadBar} .letter-jump-button`).first()
  await expect(first).toBeVisible()

  const before = await fixture.readScroll()
  await first.click()
  await page.waitForTimeout(fixtureSettleMs.scrollAnimation)
  expect(await fixture.readScroll()).toBeLessThan(before)
  expect(fixture.errorList).toEqual([])
})
