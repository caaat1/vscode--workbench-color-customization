import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'

import {
  getColorCustomizationsScope,
  getCommitMode,
  getDataSourceMode,
  getImmediateDebounceMs,
} from '../../../src/colorData/settings.ts'
import { fake } from '../../fake/vscode/control.ts'

const defaultMs = 300
const chosenMs = 750
const red = { 'editor.foreground': '#ff0000' }
const colorSetting = { key: 'colorCustomizations', section: 'workbench' }

afterEach(() => {
  fake.reset()
})

await test('the data source is mock unless live is set', () => {
  assert.equal(getDataSourceMode(), 'mock')
  fake.setSetting({ key: 'dataSource', value: 'live' })
  assert.equal(getDataSourceMode(), 'live')
  fake.setSetting({ key: 'dataSource', value: 'garbage' })
  assert.equal(getDataSourceMode(), 'mock')
})

await test('the commit mode is immediate unless onBlurOrEnter is set', () => {
  assert.equal(getCommitMode(), 'immediate')
  fake.setSetting({ key: 'commitMode', value: 'onBlurOrEnter' })
  assert.equal(getCommitMode(), 'onBlurOrEnter')
  fake.setSetting({ key: 'commitMode', value: 'garbage' })
  assert.equal(getCommitMode(), 'immediate')
})

await test('the debounce is 300 ms when unset', () => {
  assert.equal(getImmediateDebounceMs(), defaultMs)
})

await Promise.all(
  [0, chosenMs].map(async (value) => {
    await test(`a debounce of ${String(value)} ms is taken as it is`, () => {
      fake.setSetting({ key: 'immediateDebounceMs', value })
      assert.equal(getImmediateDebounceMs(), value)
    })
  })
)

await Promise.all(
  [-1, 'fast'].map(async (value) => {
    await test(`a debounce of ${String(value)} falls back to 300 ms`, () => {
      fake.setSetting({ key: 'immediateDebounceMs', value })
      assert.equal(getImmediateDebounceMs(), defaultMs)
    })
  })
)

await test('the scope is unset when no colors were ever written', () => {
  assert.equal(getColorCustomizationsScope(), 'unset')
})

await test('the scope is userOnly when only the user has colors', () => {
  fake.setSetting({ ...colorSetting, value: red })
  assert.equal(getColorCustomizationsScope(), 'userOnly')
})

await Promise.all(
  (['workspace', 'workspaceFolder'] as const).map(async (target) => {
    await test(`the scope is workspace when the ${target} has colors`, () => {
      fake.setSetting({ ...colorSetting, target, value: red })
      assert.equal(getColorCustomizationsScope(), 'workspace')
    })
  })
)

await test('workspace colors win over those of the user', () => {
  fake.setSetting({ ...colorSetting, value: { foreground: '#111111' } })
  fake.setSetting({ ...colorSetting, target: 'workspace', value: red })
  assert.equal(getColorCustomizationsScope(), 'workspace')
})
