import { expect, test } from '@playwright/test'

import { openFixturePage } from '../harness/pageSetup.ts'
import { fixturePageUrl } from '../harness/paths.ts'
import { BULK_TOGGLE_SETTLE_MS } from '../harness/timing.ts'

// The fixture's aPrimaryColor is #ff0000ff (see harness/fixture.ts) —
// opaque red, chosen specifically so its rgb()/hsl() renderings are
// unambiguous round numbers to assert against.

test.describe('representation', () => {
  test('switching representation reformats every non-focused field', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await openFixturePage(
      page,
      fixturePageUrl('default')
    )
    await page.getByRole('button', { name: 'Expand all' }).click()
    await page.waitForTimeout(BULK_TOGGLE_SETTLE_MS)

    const field = page.locator('input.rgb-input[data-full-key="aPrimaryColor"]')
    await expect(field).toHaveValue('ff0000ff')

    await page.selectOption('#representation-select', 'rgb')
    await expect(field).toHaveValue('rgb(255, 0, 0)')

    await page.selectOption('#representation-select', 'hsl')
    await expect(field).toHaveValue('hsl(0, 100%, 50%)')

    await page.selectOption('#representation-select', 'hex')
    await expect(field).toHaveValue('ff0000ff')

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })

  test('dragging a slider previews in the active representation, not raw hex', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await openFixturePage(
      page,
      fixturePageUrl('default')
    )
    await page.getByRole('button', { name: 'Expand all' }).click()
    await page.waitForTimeout(BULK_TOGGLE_SETTLE_MS)

    await page.selectOption('#representation-select', 'rgb')

    const row = page.locator(
      'li.leaf:has(input.rgb-input[data-full-key="bPrimaryColor"])'
    )
    const field = row.locator('input.rgb-input')
    await expect(field).toHaveValue('rgb(0, 255, 0)')

    // bPrimaryColor is #00ff00ff — drag the R slider up to 255, turning it
    // into pure white. Before the bug this regression-tests, a slider drag
    // always wrote raw hex to the field regardless of the active
    // representation.
    const rSlider = row.locator('input.slider.r')
    await rSlider.evaluate((element) => {
      const input = element as HTMLInputElement
      input.value = '255'
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await expect(field).toHaveValue('rgb(255, 255, 0)')

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })

  test('a focused field is never clobbered by a representation switch', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = await openFixturePage(
      page,
      fixturePageUrl('default')
    )
    await page.getByRole('button', { name: 'Expand all' }).click()
    await page.waitForTimeout(BULK_TOGGLE_SETTLE_MS)

    const field = page.locator('input.rgb-input[data-full-key="dPrimaryColor"]')
    await field.click()
    await field.fill('112233')

    // Dispatched programmatically, not via page.selectOption() on the real
    // <select> — clicking a real <select> would itself blur this field
    // first (the only way a real click/keyboard interaction can choose an
    // option), which would exercise leaf.js's own blur-triggered reformat
    // instead of the guard this test targets. This isolates exactly the
    // code path being regression-tested: reformatAllColorInputs skipping
    // whatever currently has focus (representation.js), independent of how
    // a representation switch happens to be triggered.
    await page.evaluate(() => {
      const select = document.getElementById(
        'representation-select'
      ) as HTMLSelectElement
      select.value = 'rgb'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await expect(field).toHaveValue('112233')

    expect(consoleErrors).toEqual([])
    expect(pageErrors).toEqual([])
  })
})
