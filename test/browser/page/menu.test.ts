import { expect, test } from '@playwright/test'

import { message } from '../../../src/message.ts'
import { FixturePage } from '../fixture/page.ts'

const lowViewport = { height: 260, width: 480 }

test('the menu opens upward, fully inside the viewport', async ({ page }) => {
  const fixture = await FixturePage.open(page)
  await page.locator('#menu-button').click()
  const dropdown = page.locator('#menu-dropdown')
  await expect(dropdown).not.toHaveClass(/hidden/v)
  await expect(dropdown).not.toHaveClass(/flip-down/v)
  const { y: top } = await fixture.readBox('#menu-dropdown')
  expect(top).toBeGreaterThanOrEqual(0)
  expect(fixture.errorList).toEqual([])
})

test('the menu opens downward where there is no room above', async ({
  page,
}) => {
  const fixture = await FixturePage.open(page)
  await page.setViewportSize(lowViewport)
  await fixture.search('zzz-no-such-color-zzz')
  await expect(page.locator('#search-result-count')).toHaveText(
    message.page.search.found(0, 0)
  )

  await test.step('opened', async () => {
    await page.locator('#menu-button').click()
    const dropdown = page.locator('#menu-dropdown')
    await expect(dropdown).not.toHaveClass(/hidden/v)
    await expect(dropdown).toHaveClass(/flip-down/v)
  })
  const box = await fixture.readBox('#menu-dropdown')
  const masthead = await fixture.readBox('.page')
  expect(box.y).toBeGreaterThanOrEqual(masthead.y + masthead.height)
  expect(fixture.errorList).toEqual([])
})

test('Escape and a click outside both close the menu', async ({ page }) => {
  const fixture = await FixturePage.open(page)
  const button = page.locator('#menu-button')
  const dropdown = page.locator('#menu-dropdown')

  await test.step('Escape', async () => {
    await button.click()
    await expect(dropdown).not.toHaveClass(/hidden/v)
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press('Escape')
    await expect(dropdown).toHaveClass(/hidden/v)
    await expect(button).toHaveAttribute('aria-expanded', 'false')
  })
  await test.step('a click outside', async () => {
    await button.click()
    await expect(dropdown).not.toHaveClass(/hidden/v)
    await page.locator('h2').click()
    await expect(dropdown).toHaveClass(/hidden/v)
  })
  expect(fixture.errorList).toEqual([])
})
