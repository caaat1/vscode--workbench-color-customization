import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type * as vscode from 'vscode'

import { activate } from '../../../src/extension.ts'
import {
  getCreateWebviewPanelCallCount,
  getInformationMessages,
  getRegisteredCommand,
  resetVscodeFake,
  Uri,
} from '../../fakes/vscode.ts'

const HELLO_WORLD_COMMAND = 'workbench-color-customization.helloWorld'
const EDIT_COMMAND =
  'workbench-color-customization.editWorkbenchColorCustomizations'
// activate() registers exactly these two commands, each pushed to
// context.subscriptions individually.
const EXPECTED_SUBSCRIPTION_COUNT = 2

// Just enough for editWorkbenchColorCustomizations (colorBranchesPanel.ts)
// to succeed — the exhaustive behavior of that function is
// colorBranchesPanel.test.ts's job, not this file's; this only proves
// activate() wires the command to the real thing.
async function makeContext(): Promise<vscode.ExtensionContext> {
  const root = await mkdtemp(join(tmpdir(), 'wcc-extension-'))
  await mkdir(join(root, 'color', 'customizations'), { recursive: true })
  await writeFile(
    join(root, 'color', 'registry.json'),
    JSON.stringify({ '(base)': [{ name: 'foreground' }] })
  )
  await writeFile(
    join(root, 'color', 'customizations', 'mock.json'),
    JSON.stringify({})
  )
  return {
    extensionUri: Uri.file(root),
    subscriptions: [],
    extension: { packageJSON: {} },
  } as unknown as vscode.ExtensionContext
}

await test('activate', async (t): Promise<void> => {
  t.afterEach((): void => resetVscodeFake())

  await t.test(
    'registers both commands and pushes their disposables',
    async () => {
      const context = await makeContext()
      activate(context)
      assert.ok(getRegisteredCommand(HELLO_WORLD_COMMAND) !== undefined)
      assert.ok(getRegisteredCommand(EDIT_COMMAND) !== undefined)
      assert.equal(context.subscriptions.length, EXPECTED_SUBSCRIPTION_COUNT)
    }
  )

  await t.test(
    'the helloWorld command shows the expected greeting',
    async () => {
      const context = await makeContext()
      activate(context)
      const handler = getRegisteredCommand(HELLO_WORLD_COMMAND)
      assert.ok(handler !== undefined)
      await handler()
      assert.deepEqual(getInformationMessages(), [
        'Hello from workbench-color-customization!',
      ])
    }
  )

  await t.test(
    'the editWorkbenchColorCustomizations command wires through to the real panel',
    async () => {
      const context = await makeContext()
      activate(context)
      const handler = getRegisteredCommand(EDIT_COMMAND)
      assert.ok(handler !== undefined)
      await handler()
      assert.equal(getCreateWebviewPanelCallCount(), 1)
    }
  )
})
