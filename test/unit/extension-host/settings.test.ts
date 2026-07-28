import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  getColorCustomizationsScope,
  getCommitMode,
  getDataSourceMode,
  getImmediateDebounceMs,
} from '../../../src/colorData/settings.ts'
import {
  ConfigurationTarget,
  resetVscodeFake,
  seedConfig,
} from '../../fakes/vscode.ts'

const DEFAULT_DEBOUNCE_MS = 300
const CUSTOM_DEBOUNCE_MS = 750

await test('getDataSourceMode', async (t): Promise<void> => {
  t.afterEach(() => resetVscodeFake())

  await t.test('defaults to mock when unset', () => {
    assert.equal(getDataSourceMode(), 'mock')
  })

  await t.test('returns live when explicitly set', () => {
    seedConfig('workbench-color-customization', 'dataSource', 'live')
    assert.equal(getDataSourceMode(), 'live')
  })

  await t.test('falls back to mock for a garbage value', () => {
    seedConfig('workbench-color-customization', 'dataSource', 'garbage')
    assert.equal(getDataSourceMode(), 'mock')
  })
})

await test('getCommitMode', async (t): Promise<void> => {
  t.afterEach(() => resetVscodeFake())

  await t.test('defaults to immediate when unset', () => {
    assert.equal(getCommitMode(), 'immediate')
  })

  await t.test('returns onBlurOrEnter when explicitly set', () => {
    seedConfig('workbench-color-customization', 'commitMode', 'onBlurOrEnter')
    assert.equal(getCommitMode(), 'onBlurOrEnter')
  })

  await t.test('falls back to immediate for a garbage value', () => {
    seedConfig('workbench-color-customization', 'commitMode', 'garbage')
    assert.equal(getCommitMode(), 'immediate')
  })
})

await test('getImmediateDebounceMs', async (t): Promise<void> => {
  t.afterEach(() => resetVscodeFake())

  await t.test('defaults to 300 when unset', () => {
    assert.equal(getImmediateDebounceMs(), DEFAULT_DEBOUNCE_MS)
  })

  await t.test('returns a valid non-negative number as-is', () => {
    seedConfig('workbench-color-customization', 'immediateDebounceMs', 0)
    assert.equal(getImmediateDebounceMs(), 0)
    seedConfig(
      'workbench-color-customization',
      'immediateDebounceMs',
      CUSTOM_DEBOUNCE_MS
    )
    assert.equal(getImmediateDebounceMs(), CUSTOM_DEBOUNCE_MS)
  })

  await t.test('falls back to 300 for a negative number', () => {
    seedConfig('workbench-color-customization', 'immediateDebounceMs', -1)
    assert.equal(getImmediateDebounceMs(), DEFAULT_DEBOUNCE_MS)
  })

  await t.test('falls back to 300 for a non-number value', () => {
    seedConfig('workbench-color-customization', 'immediateDebounceMs', 'fast')
    assert.equal(getImmediateDebounceMs(), DEFAULT_DEBOUNCE_MS)
  })
})

await test('getColorCustomizationsScope', async (t): Promise<void> => {
  t.afterEach(() => resetVscodeFake())

  await t.test('unset when nothing has ever been written', () => {
    assert.equal(getColorCustomizationsScope(), 'unset')
  })

  await t.test('userOnly when only a global (User) value exists', () => {
    seedConfig('workbench', 'colorCustomizations', {
      'editor.foreground': '#ff0000',
    })
    assert.equal(getColorCustomizationsScope(), 'userOnly')
  })

  await t.test('workspace when a workspace value exists', () => {
    seedConfig(
      'workbench',
      'colorCustomizations',
      { 'editor.foreground': '#ff0000' },
      ConfigurationTarget.Workspace
    )
    assert.equal(getColorCustomizationsScope(), 'workspace')
  })

  await t.test(
    'workspace still wins even when a User value also exists',
    () => {
      seedConfig('workbench', 'colorCustomizations', {
        'editor.foreground': '#111111',
      })
      seedConfig(
        'workbench',
        'colorCustomizations',
        { 'editor.foreground': '#ff0000' },
        ConfigurationTarget.Workspace
      )
      assert.equal(getColorCustomizationsScope(), 'workspace')
    }
  )

  await t.test('workspace when only a workspace-folder value exists', () => {
    seedConfig(
      'workbench',
      'colorCustomizations',
      { 'editor.foreground': '#ff0000' },
      ConfigurationTarget.WorkspaceFolder
    )
    assert.equal(getColorCustomizationsScope(), 'workspace')
  })
})
