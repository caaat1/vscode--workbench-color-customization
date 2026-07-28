import assert from 'node:assert/strict'
import { test } from 'node:test'

import { isWebviewMessage } from '../../src/webviewMessage.ts'

// Any number works to prove "rejects non-object input" — named so the
// literal itself doesn't need to mean anything (no-magic-numbers).
const ARBITRARY_NUMBER = 42

await test('isWebviewMessage', async (t): Promise<void> => {
  await t.test('accepts a valid leafEdited message', (): void => {
    assert.equal(
      isWebviewMessage({
        command: 'leafEdited',
        fullKey: 'editor.foreground',
        hex: 'ff0000ff',
      }),
      true
    )
  })

  await t.test('rejects leafEdited missing hex', (): void => {
    assert.equal(
      isWebviewMessage({ command: 'leafEdited', fullKey: 'editor.foreground' }),
      false
    )
  })

  await t.test('rejects leafEdited with a non-string hex', (): void => {
    assert.equal(
      isWebviewMessage({
        command: 'leafEdited',
        fullKey: 'editor.foreground',
        hex: 12,
      }),
      false
    )
  })

  await t.test('accepts a valid leafRemoved message', (): void => {
    assert.equal(
      isWebviewMessage({
        command: 'leafRemoved',
        fullKey: 'editor.foreground',
      }),
      true
    )
  })

  await t.test('rejects leafRemoved missing fullKey', (): void => {
    assert.equal(isWebviewMessage({ command: 'leafRemoved' }), false)
  })

  // The four stub commands and aboutRequested all share the same shape —
  // just the literal command string, nothing else required.
  for (const command of [
    'aboutRequested',
    'settingsRequested',
    'helpRequested',
    'importRequested',
    'exportRequested',
  ]) {
    await t.test(`accepts a bare ${command} message`, (): void => {
      assert.equal(isWebviewMessage({ command }), true)
    })
  }

  await t.test('rejects an unknown command', (): void => {
    assert.equal(isWebviewMessage({ command: 'somethingElse' }), false)
  })

  await t.test('rejects a message with no command at all', (): void => {
    assert.equal(isWebviewMessage({ fullKey: 'editor.foreground' }), false)
  })

  await t.test('rejects null', (): void => {
    // A literal `null` on purpose, distinct from the "rejects undefined"
    // case below — isWebviewMessage's own `value !== null` check treats
    // the two differently at the type level, so both are real, separate
    // inputs worth asserting against rather than one implying the other.
    // eslint-disable-next-line unicorn/no-null
    assert.equal(isWebviewMessage(null), false)
  })

  await t.test('rejects a bare string', (): void => {
    assert.equal(isWebviewMessage('leafEdited'), false)
  })

  await t.test('rejects a number', (): void => {
    assert.equal(isWebviewMessage(ARBITRARY_NUMBER), false)
  })

  await t.test('rejects undefined', (): void => {
    assert.equal(isWebviewMessage(undefined), false)
  })

  await t.test('rejects an array', (): void => {
    assert.equal(isWebviewMessage([{ command: 'aboutRequested' }]), false)
  })
})
