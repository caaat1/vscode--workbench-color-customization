import assert from 'node:assert/strict'
import { test } from 'node:test'

import { isWebviewMessage } from '../../src/webviewMessage.ts'

const ARBITRARY_NUMBER = 42

await test('isWebviewMessage: accepts a valid leafEdited message', () => {
  assert.equal(
    isWebviewMessage({
      command: 'leafEdited',
      fullKey: 'editor.foreground',
      hex: 'ff0000ff',
    }),
    true
  )
})

await test('isWebviewMessage: rejects leafEdited missing hex', () => {
  assert.equal(
    isWebviewMessage({ command: 'leafEdited', fullKey: 'editor.foreground' }),
    false
  )
})

await test('isWebviewMessage: rejects leafEdited with a non-string hex', () => {
  assert.equal(
    isWebviewMessage({
      command: 'leafEdited',
      fullKey: 'editor.foreground',
      hex: 12,
    }),
    false
  )
})

await test('isWebviewMessage: accepts a valid leafRemoved message', () => {
  assert.equal(
    isWebviewMessage({
      command: 'leafRemoved',
      fullKey: 'editor.foreground',
    }),
    true
  )
})

await test('isWebviewMessage: rejects leafRemoved missing fullKey', () => {
  assert.equal(isWebviewMessage({ command: 'leafRemoved' }), false)
})

await Promise.all(
  [
    'aboutRequested',
    'settingsRequested',
    'helpRequested',
    'importRequested',
    'exportRequested',
  ].map(async (command) => {
    await test(`isWebviewMessage: accepts a bare ${command} message`, () => {
      assert.equal(isWebviewMessage({ command }), true)
    })
  })
)

await test('isWebviewMessage: rejects an unknown command', () => {
  assert.equal(isWebviewMessage({ command: 'somethingElse' }), false)
})

await test('isWebviewMessage: rejects a message with no command at all', () => {
  assert.equal(isWebviewMessage({ fullKey: 'editor.foreground' }), false)
})

await test('isWebviewMessage: rejects null', () => {
  assert.equal(isWebviewMessage(JSON.parse('null')), false)
})

await test('isWebviewMessage: rejects a bare string', () => {
  assert.equal(isWebviewMessage('leafEdited'), false)
})

await test('isWebviewMessage: rejects a number', () => {
  assert.equal(isWebviewMessage(ARBITRARY_NUMBER), false)
})

await test('isWebviewMessage: rejects undefined', () => {
  assert.equal(isWebviewMessage(undefined), false)
})

await test('isWebviewMessage: rejects an array', () => {
  assert.equal(isWebviewMessage([{ command: 'aboutRequested' }]), false)
})
