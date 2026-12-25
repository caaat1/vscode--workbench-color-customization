import { expect, test } from '@playwright/test'

import { type FixtureBox, FixturePage } from '../../fixture/page.ts'
import { fixtureSettleMs } from '../../fixture/settle.ts'

const minScreenCount = 2

function isOverlapping(one: FixtureBox, two: FixtureBox): boolean {
  return (
    one.x < two.x + two.width &&
    one.x + one.width > two.x &&
    one.y < two.y + two.height &&
    one.y + one.height > two.y
  )
}

for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
  test(`the scroll buttons never cover the controls, ${String(fraction)} down`, async ({
    page,
  }) => {
    const fixture = await FixturePage.open(page)
    await fixture.expandAll()
    const height = await fixture.readHeight()
    const screenHeight = page.viewportSize()?.height ?? Infinity
    expect(height).toBeGreaterThan(screenHeight * minScreenCount)

    await fixture.scrollTo(fraction * height)
    const scroll = await fixture.readBox('.scroll')
    const control = await fixture.readBox('.services-controls')
    expect(isOverlapping(scroll, control)).toBe(false)
    expect(fixture.errorList).toEqual([])
  })
}

test('the end buttons move the page and hide at their own end', async ({
  page,
}) => {
  const fixture = await FixturePage.open(page)
  await fixture.expandAll()
  const { scrollAnimation } = fixtureSettleMs

  await test.step('down', async () => {
    const bottom = page.locator('#scroll-bottom')
    await expect(bottom).not.toHaveClass(/hidden/v)
    await bottom.click()
    await page.waitForTimeout(scrollAnimation)
    expect(await fixture.readScroll()).toBeGreaterThan(0)
    await expect(bottom).toHaveClass(/hidden/v)
  })
  await test.step('up', async () => {
    const top = page.locator('#scroll-top')
    await expect(top).not.toHaveClass(/hidden/v)
    await top.click()
    await page.waitForTimeout(scrollAnimation)
    expect(await fixture.readScroll()).toBe(0)
    await expect(top).toHaveClass(/hidden/v)
  })
  expect(fixture.errorList).toEqual([])
})
