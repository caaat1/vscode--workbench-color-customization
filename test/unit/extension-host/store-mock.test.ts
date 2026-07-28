import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type * as vscode from 'vscode'

import {
  loadMockColorData,
  saveMockColorData,
} from '../../../src/colorData/store/mock.ts'
import { Uri } from '../../fakes/vscode.ts'

async function makeContext(): Promise<vscode.ExtensionContext> {
  const root = await mkdtemp(join(tmpdir(), 'wcc-mock-store-'))
  await mkdir(join(root, 'color', 'customizations'), { recursive: true })
  return { extensionUri: Uri.file(root) } as unknown as vscode.ExtensionContext
}

await test('saveMockColorData / loadMockColorData', async (t): Promise<void> => {
  await t.test('round-trips arbitrary data through the mock file', async () => {
    const context = await makeContext()
    const data = { 'editor.foreground': '#ff0000ff', nested: { a: 1 } }
    await saveMockColorData(context, data)
    assert.deepEqual(await loadMockColorData(context), data)
  })

  await t.test(
    'writes pretty-printed JSON with a trailing newline',
    async () => {
      const context = await makeContext()
      await saveMockColorData(context, { a: 1 })
      const path = join(
        (context.extensionUri as unknown as { fsPath: string }).fsPath,
        'color',
        'customizations',
        'mock.json'
      )
      const raw = await readFile(path, 'utf8')
      assert.equal(raw, '{\n  "a": 1\n}\n')
    }
  )

  await t.test('a later save overwrites the earlier one entirely', async () => {
    const context = await makeContext()
    await saveMockColorData(context, { a: 1, b: 2 })
    await saveMockColorData(context, { c: 3 })
    assert.deepEqual(await loadMockColorData(context), { c: 3 })
  })
})
