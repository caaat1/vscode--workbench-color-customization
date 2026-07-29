import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  exportColorDataToClipboard,
  importColorDataFromClipboard,
} from '../../../src/colorData/store/clipboard.ts'
import { resetVscodeFake } from '../../fakes/vscode.ts'
import * as vscode from '../../fakes/vscode.ts'

await test('exportColorDataToClipboard / importColorDataFromClipboard', async (t): Promise<void> => {
  t.afterEach((): void => resetVscodeFake())

  await t.test(
    'export writes pretty-printed JSON to the clipboard',
    async () => {
      await exportColorDataToClipboard({ 'editor.foreground': '#ff0000ff' })
      assert.equal(
        await vscode.env.clipboard.readText(),
        '{\n  "editor.foreground": "#ff0000ff"\n}'
      )
    }
  )

  await t.test(
    'import reads and validates whatever is on the clipboard',
    async () => {
      await vscode.env.clipboard.writeText(
        JSON.stringify({ 'editor.foreground': '#ff0000ff' })
      )
      assert.deepEqual(await importColorDataFromClipboard(), {
        'editor.foreground': '#ff0000ff',
      })
    }
  )

  await t.test(
    'import rejects invalid clipboard content the same way the pure validator does',
    async () => {
      await vscode.env.clipboard.writeText('not json')
      await assert.rejects(
        () => importColorDataFromClipboard(),
        /not valid JSON/
      )
    }
  )

  await t.test(
    'export and import round-trip through the clipboard',
    async () => {
      const source = {
        'editor.foreground': '#00ff00ff',
        'editor.background': 'default',
      }
      await exportColorDataToClipboard(source)
      assert.deepEqual(await importColorDataFromClipboard(), source)
    }
  )
})
