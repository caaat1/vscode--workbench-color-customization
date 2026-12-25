import { expect, test } from '@playwright/test'

import { FixturePage } from '../fixture/page.ts'
import { fixtureSettleMs } from '../fixture/settle.ts'

const fullKey = 'aPrimaryColor'
const removal = { command: 'leafRemoved', fullKey }

function writeEdit(hex: string): object {
  return { command: 'leafEdited', fullKey, hex }
}

test('typing saves once it settles, and again on Enter', async ({ page }) => {
  const fixture = await FixturePage.open(page)
  await fixture.expandAll()
  const field = fixture.findField(fullKey)
  const row = fixture.findRow(fullKey)

  await test.step('typed, not settled', async () => {
    await field.fill('#0f0')
    expect(await fixture.readPosted()).toEqual([])
    await expect(row.locator('.slider.g')).toHaveValue('255')
    await expect(row.locator('.slider.r')).toHaveValue('0')
  })
  const edit = writeEdit('00ff00ff')
  await test.step('settled', async () => {
    await page.waitForTimeout(fixtureSettleMs.commitDebounce)
    expect(await fixture.readPosted()).toEqual([edit])
    await expect(field).toHaveValue('#0f0')
  })
  await test.step('Enter', async () => {
    await field.press('Enter')
    await expect(field).toHaveValue('00ff00ff')
    expect(await fixture.readPosted()).toEqual([edit, edit])
  })
  expect(fixture.errorList).toEqual([])
})

test('moving to a slider of the same row does not save by itself', async ({
  page,
}) => {
  const fixture = await FixturePage.open(page)
  await fixture.expandAll()
  const field = fixture.findField(fullKey)
  const slider = fixture.findRow(fullKey).locator('.slider.r')
  await test.step('moved', async () => {
    await field.focus()
    await slider.focus()
    expect(await fixture.readPosted()).toEqual([])
  })
  await slider.press('ArrowLeft')
  await expect(field).toHaveValue('fe0000ff')
  expect(await fixture.readPosted()).toEqual([writeEdit('fe0000ff')])
  expect(fixture.errorList).toEqual([])
})

test('an unreadable value is marked, shaken on Enter and never saved', async ({
  page,
}) => {
  const fixture = await FixturePage.open(page)
  await fixture.expandAll()
  const field = fixture.findField(fullKey)

  await test.step('typed', async () => {
    await field.fill('nonsense')
    await expect(field).toHaveClass(/invalid/v)
    await expect(fixture.findRow(fullKey)).toHaveClass(/unset/v)
  })
  await test.step('Enter', async () => {
    await field.press('Enter')
    await expect(field).toHaveClass(/shake/v)
    await expect(field).toBeFocused()
  })
  await page.waitForTimeout(fixtureSettleMs.commitDebounce)
  expect(await fixture.readPosted()).toEqual([])
  expect(fixture.errorList).toEqual([])
})

test('Escape gives the first value back and saves it', async ({ page }) => {
  const fixture = await FixturePage.open(page)
  await fixture.expandAll()
  const field = fixture.findField(fullKey)

  await test.step('back', async () => {
    await field.fill('nonsense')
    await field.press('Escape')
    await expect(field).toHaveValue('ff0000ff')
    await expect(field).not.toHaveClass(/invalid/v)
    const slider = fixture.findRow(fullKey).locator('.slider.r')
    await expect(slider).toHaveValue('255')
  })
  await page.waitForTimeout(fixtureSettleMs.commitDebounce)
  expect(await fixture.readPosted()).toEqual([writeEdit('ff0000ff')])
  expect(fixture.errorList).toEqual([])
})

test('the default and remove buttons save at once', async ({ page }) => {
  const fixture = await FixturePage.open(page)
  await fixture.expandAll()
  const field = fixture.findField(fullKey)
  const row = fixture.findRow(fullKey)

  await test.step('default', async () => {
    await row.locator('.default-button').click()
    await expect(field).toHaveValue('default')
    await expect(row).toHaveClass(/default/v)
    await expect(row.locator('.slider.r')).toHaveValue('0')
  })
  await test.step('remove', async () => {
    await row.locator('.remove-button').click()
    await expect(field).toHaveValue('')
    await expect(row).toHaveClass(/unset/v)
    await expect(row).not.toHaveClass(/default/v)
    await expect(row.locator('.remove-button')).not.toBeFocused()
  })
  const posted = await fixture.readPosted()
  expect(posted).toEqual([writeEdit('default'), removal])
  expect(fixture.errorList).toEqual([])
})

test('a typed default is saved in lowercase', async ({ page }) => {
  const fixture = await FixturePage.open(page)
  await fixture.expandAll()
  await fixture.findField(fullKey).fill(' Default ')
  await page.waitForTimeout(fixtureSettleMs.commitDebounce)
  expect(await fixture.readPosted()).toEqual([writeEdit('default')])
  expect(fixture.errorList).toEqual([])
})

test('on blur mode saves only when the focus leaves the row', async ({
  page,
}) => {
  const fixture = await FixturePage.open(page, { commitMode: 'onBlurOrEnter' })
  await fixture.expandAll()
  const field = fixture.findField(fullKey)
  const row = fixture.findRow(fullKey)
  const outside = page.locator('#search-input')

  await test.step('an edit inside the row', async () => {
    await field.fill('#0f0')
    await row.locator('.slider.r').focus()
    await row.locator('.slider.r').press('ArrowRight')
    await expect(field).toHaveValue('01ff00ff')
    await page.waitForTimeout(fixtureSettleMs.commitDebounce)
    expect(await fixture.readPosted()).toEqual([])
  })
  const edit = writeEdit('01ff00ff')
  await test.step('the focus leaves', async () => {
    await outside.focus()
    expect(await fixture.readPosted()).toEqual([edit])
  })
  await test.step('the default button waits as well', async () => {
    await row.locator('.default-button').focus()
    await row.locator('.default-button').click()
    await expect(field).toHaveValue('default')
    await expect(row).toHaveClass(/default/v)
    expect(await fixture.readPosted()).toEqual([edit])
    await outside.focus()
    expect(await fixture.readPosted()).toEqual([edit, writeEdit('default')])
  })
  expect(fixture.errorList).toEqual([])
})
