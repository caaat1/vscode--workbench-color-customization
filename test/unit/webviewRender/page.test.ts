import assert from 'node:assert/strict'
import { test } from 'node:test'

import { escapeHtml } from '../../../src/webviewRender/page.ts'

await test('escapeHtml', async (t): Promise<void> => {
  await t.test('leaves plain text untouched', (): void => {
    assert.equal(escapeHtml('editor.foreground'), 'editor.foreground')
  })

  await t.test('escapes ampersands', (): void => {
    assert.equal(escapeHtml('R&D'), 'R&amp;D')
  })

  await t.test('escapes angle brackets', (): void => {
    assert.equal(escapeHtml('<script>'), '&lt;script&gt;')
  })

  // The real bug this project shipped once: an unescaped double quote in a
  // description broke out of a data-search-text="..." attribute and
  // corrupted a large stretch of the following markup — see the "letter-
  // jump buttons — click-through bug, row collapse, and baseline jerk"
  // commit history for the full incident. This is the regression test that
  // would have caught it on day one.
  await t.test('escapes double quotes', (): void => {
    assert.equal(escapeHtml('"'), '&quot;')
  })

  await t.test('escapes single quotes', (): void => {
    assert.equal(escapeHtml("'"), '&#39;')
  })

  await t.test(
    'escapes a real registry description containing quotes',
    (): void => {
      const description =
        'Background color of the editor group title header when (`"workbench.editor.showTabs": "single"`).'
      const escaped = escapeHtml(description)
      assert.ok(
        !escaped.includes('"'),
        'no raw double quote should survive escaping'
      )
      assert.ok(escaped.includes('&quot;'))
    }
  )

  await t.test(
    'escapes every special character in one pass, in order',
    (): void => {
      assert.equal(escapeHtml(`&<>"'`), '&amp;&lt;&gt;&quot;&#39;')
    }
  )

  await t.test('handles an empty string', (): void => {
    assert.equal(escapeHtml(''), '')
  })
})
