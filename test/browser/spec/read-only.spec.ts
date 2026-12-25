import { expect, test } from '@playwright/test'

import { openFixturePage } from '../harness/pageSetup.ts'
import { fixturePageUrl } from '../harness/paths.ts'
import { BULK_TOGGLE_SETTLE_MS } from '../harness/timing.ts'

test('a read-only page shows every color and edits none', async ({ page }) => {
  await page.addInitScript(() => {
    const posted: unknown[] = []
    Reflect.set(window, 'posted', posted)
    Reflect.set(window, 'vscode', {
      postMessage: (sent: unknown) => posted.push(sent),
    })
  })
  const { consoleErrors, pageErrors } = await openFixturePage(
    page,
    fixturePageUrl('read-only')
  )
  await page.getByRole('button', { name: 'Expand all' }).click()
  await page.waitForTimeout(BULK_TOGGLE_SETTLE_MS)

  await expect(page.locator('.warning')).toBeVisible()
  const field = page.locator('input.rgb-input[data-full-key="aPrimaryColor"]')
  await expect(field).toHaveValue('ff0000ff')
  await expect(field).not.toBeEditable()
  await field.click()
  const row = page.locator('li').filter({ has: field }).last()
  await expect(row.locator('.slider').first()).toBeDisabled()
  await expect(row.locator('.default-button')).toBeHidden()
  await expect(row.locator('.remove-button')).toBeHidden()

  await field.press('Enter')
  await page.locator('#search-input').click()
  await page.selectOption('#representation-select', 'rgb')
  await expect(field).toHaveValue('rgb(255, 0, 0)')

  await page.locator('#menu-button').click()
  await expect(
    page.getByRole('menuitem', { name: 'Import from Clipboard' })
  ).toBeDisabled()
  await expect(
    page.getByRole('menuitem', { name: 'Export to Clipboard' })
  ).toBeEnabled()

  expect(
    await page.evaluate((): unknown => Reflect.get(window, 'posted'))
  ).toEqual([])
  expect(consoleErrors).toEqual([])
  expect(pageErrors).toEqual([])
})
