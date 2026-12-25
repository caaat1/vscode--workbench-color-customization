import assert from 'node:assert/strict'
import { test } from 'node:test'

import { message } from '../../../../../src/message.ts'
import { describeCommitMode } from '../../../../../src/webviewRender/commit/mode/describe.ts'

const settleMs = 300
const {
  page: { commitMode: text },
} = message

await test('each commit mode is described by its own text', () => {
  assert.equal(
    describeCommitMode('onBlurOrEnter', settleMs),
    text.onBlurOrEnter
  )
  assert.equal(
    describeCommitMode('immediate', settleMs),
    text.immediateSettled(settleMs)
  )
  assert.equal(describeCommitMode('immediate', 0), text.immediate)
})
