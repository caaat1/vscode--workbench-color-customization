import { expect, test } from '@playwright/test'

import { message } from '../../../src/message.ts'
import { FixturePage } from '../fixture/page.ts'

const {
  page: { menu: text },
} = message

test('a read-only page shows every color and edits none', async ({ page }) => {
  const option = { isReadOnly: true, warning: 'Read-only.' }
  const fixture = await FixturePage.open(page, option)
  await fixture.expandAll()
  await expect(page.locator('.warning')).toHaveText(option.warning)
  const field = fixture.findField('aPrimaryColor')

  await test.step('the row is locked', async () => {
    const row = fixture.findRow('aPrimaryColor')
    await expect(field).toHaveValue('ff0000ff')
    await expect(field).not.toBeEditable()
    await field.click()
    await expect(row.locator('.slider').first()).toBeDisabled()
    await expect(row.locator('.default-button')).toBeHidden()
    await expect(row.locator('.remove-button')).toBeHidden()
  })
  await test.step('the representation still changes', async () => {
    await field.press('Enter')
    await page.locator('#search-input').click()
    await page.selectOption('#representation-select', 'rgb')
    await expect(field).toHaveValue('rgb(255, 0, 0)')
  })
  await test.step('the menu exports only', async () => {
    await page.locator('#menu-button').click()
    const importing = page.getByRole('menuitem', { name: text.importing })
    const exporting = page.getByRole('menuitem', { name: text.exporting })
    await expect(importing).toBeDisabled()
    await expect(exporting).toBeEnabled()
  })
  expect(await fixture.readPosted()).toEqual([])
  expect(fixture.errorList).toEqual([])
})
