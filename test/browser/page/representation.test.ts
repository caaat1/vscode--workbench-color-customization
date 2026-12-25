import { expect, test } from '@playwright/test'

import { FixturePage } from '../fixture/page.ts'

const selectId = '#representation-select'

test('another representation rewrites every field', async ({ page }) => {
  const fixture = await FixturePage.open(page)
  await fixture.expandAll()
  const field = fixture.findField('aPrimaryColor')
  await expect(field).toHaveValue('ff0000ff')

  await test.step('there and back', async () => {
    await page.selectOption(selectId, 'rgb')
    await expect(field).toHaveValue('rgb(255, 0, 0)')
    await page.selectOption(selectId, 'hsl')
    await expect(field).toHaveValue('hsl(0, 100%, 50%)')
    await page.selectOption(selectId, 'hex')
    await expect(field).toHaveValue('ff0000ff')
  })
  expect(fixture.errorList).toEqual([])
})

test('a slider previews in the chosen representation', async ({ page }) => {
  const fixture = await FixturePage.open(page)
  await fixture.expandAll()
  await page.selectOption(selectId, 'rgb')
  const row = fixture.findRow('bPrimaryColor')
  const field = row.locator('input.rgb-input')
  await expect(field).toHaveValue('rgb(0, 255, 0)')
  await test.step('red to its end', async () => {
    const slider = row.locator('input.slider.r')
    await field.focus()
    await slider.focus()
    await slider.press('End')
  })
  await expect(field).toHaveValue('rgb(255, 255, 0)')
  expect(fixture.errorList).toEqual([])
})

test('a focused field keeps what is typed in it', async ({ page }) => {
  const fixture = await FixturePage.open(page)
  await fixture.expandAll()
  const field = fixture.findField('dPrimaryColor')
  await field.click()
  await field.fill('112233')
  await page.selectOption(selectId, 'rgb')
  await expect(field).toBeFocused()
  await expect(field).toHaveValue('112233')
  expect(fixture.errorList).toEqual([])
})
