import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { env } from 'vscode'

import {
  exportColorDataToClipboard,
  importColorDataFromClipboard,
} from '../../../../src/colorData/store/clipboard.ts'
import { fake } from '../../../fake/vscode/control.ts'

const red = { 'editor.foreground': '#ff0000ff' }

afterEach(() => {
  fake.reset()
})

await test('export writes pretty-printed JSON to the clipboard', async () => {
  await exportColorDataToClipboard(red)
  assert.equal(
    await env.clipboard.readText(),
    '{\n  "editor.foreground": "#ff0000ff"\n}'
  )
})

await test('import reads and checks what is on the clipboard', async () => {
  await env.clipboard.writeText(JSON.stringify(red))
  assert.deepEqual(await importColorDataFromClipboard(), red)
})

await test('import refuses what the validator refuses', async () => {
  await env.clipboard.writeText('not json')
  await assert.rejects(importColorDataFromClipboard, /not valid JSON/v)
})

await test('an export can be imported again', async () => {
  const source = {
    'editor.background': 'default',
    'editor.foreground': '#00ff00ff',
  }
  await exportColorDataToClipboard(source)
  assert.deepEqual(await importColorDataFromClipboard(), source)
})
