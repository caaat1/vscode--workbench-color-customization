import assert from 'node:assert/strict'
import { test } from 'node:test'

import { escapeHtml } from '../../../src/html/escape.ts'

await test('escapeHtml: leaves plain text untouched', () => {
  assert.equal(escapeHtml('editor.foreground'), 'editor.foreground')
})

await test('escapeHtml: escapes ampersands', () => {
  assert.equal(escapeHtml('R&D'), 'R&amp;D')
})

await test('escapeHtml: escapes angle brackets', () => {
  assert.equal(escapeHtml('<script>'), '&lt;script&gt;')
})

await test('escapeHtml: escapes double quotes', () => {
  assert.equal(escapeHtml('"'), '&quot;')
})

await test('escapeHtml: escapes single quotes', () => {
  assert.equal(escapeHtml("'"), '&#39;')
})

await test('escapeHtml: escapes a real registry description containing quotes', () => {
  const description =
    'Background color of the editor group title header when (`"workbench.editor.showTabs": "single"`).'
  const escaped = escapeHtml(description)
  assert.ok(
    !escaped.includes('"'),
    'no raw double quote should survive escaping'
  )
  assert.ok(escaped.includes('&quot;'))
})

await test('escapeHtml: escapes every special character in one pass, in order', () => {
  assert.equal(escapeHtml('&<>"\''), '&amp;&lt;&gt;&quot;&#39;')
})

await test('escapeHtml: handles an empty string', () => {
  assert.equal(escapeHtml(''), '')
})
