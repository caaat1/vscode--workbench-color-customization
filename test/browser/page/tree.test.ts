import { expect, test } from '@playwright/test'

import { message } from '../../../src/message.ts'
import { FixturePage } from '../fixture/page.ts'
import { fixtureSettleMs } from '../fixture/settle.ts'

const {
  page: { tree: text },
} = message

test('a partly open tree is remembered and given back', async ({ page }) => {
  const fixture = await FixturePage.open(page)
  const first = page.locator('#toggle-button-1')
  const second = page.locator('#toggle-button-2')
  const group = page.locator('details.letter-group').nth(1)

  await test.step('all closed at first', async () => {
    await expect(first).toHaveClass(/hidden/v)
    await expect(second).toHaveText(text.expandAll)
  })
  await test.step('one group opened', async () => {
    await group.locator('> summary').click()
    await page.waitForTimeout(fixtureSettleMs.disclosure)
    await expect(group).toHaveAttribute('open', '')
    await expect(first).toHaveText(text.collapseAll)
    await expect(first).not.toHaveClass(/hidden/v)
    await expect(second).toHaveText(text.expandAll)
    expect(await fixture.countOpen()).toBe(1)
  })
  await test.step('all opened, then back to the one', async () => {
    await second.click()
    await page.waitForTimeout(fixtureSettleMs.bulkToggle)
    const count = await page.locator('details').count()
    expect(await fixture.countOpen()).toBe(count)
    await expect(second).toHaveText(text.collapsePartially)
    await second.click()
    await page.waitForTimeout(fixtureSettleMs.bulkToggle)
    expect(await fixture.countOpen()).toBe(1)
  })
  await test.step('all closed, then back to the one', async () => {
    await first.click()
    await page.waitForTimeout(fixtureSettleMs.bulkToggle)
    expect(await fixture.countOpen()).toBe(0)
    await expect(first).toHaveText(text.expandPartially)
    await first.click()
    await page.waitForTimeout(fixtureSettleMs.bulkToggle)
    expect(await fixture.countOpen()).toBe(1)
    await expect(group).toHaveAttribute('open', '')
  })
  await test.step('the one closed', async () => {
    await group.locator('> summary').click()
    await page.waitForTimeout(fixtureSettleMs.disclosure)
    expect(await fixture.countOpen()).toBe(0)
  })
  expect(fixture.errorList).toEqual([])
})

test('ending a search gives the tree its shape back', async ({ page }) => {
  const fixture = await FixturePage.open(page)
  await fixture.search('debugging')
  expect(await fixture.countOpen()).toBe(2)
  await fixture.search('')
  expect(await fixture.countOpen()).toBe(0)
  expect(fixture.errorList).toEqual([])
})

test('an empty page opens without errors', async ({ page }) => {
  const fixture = await FixturePage.open(page, { registry: [], source: {} })
  await expect(page.locator('#loading-veil')).toHaveClass(/hidden/v)
  await expect(page.locator('#toggle-button-1')).toHaveCount(0)
  expect(fixture.errorList).toEqual([])
})
