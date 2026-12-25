import assert from 'node:assert/strict'
import { test } from 'node:test'

import { getTierContents } from '../../../src/colorData/branch.ts'
import { renderPropertyListHtml } from '../../../src/webviewRender/branch.ts'
import {
  buildRegistry,
  type RegistryFixture,
} from '../../helpers/buildRegistry.ts'

function render(source: unknown, fixture: RegistryFixture): string {
  const registry = buildRegistry(fixture)
  const { branches, leaves } = getTierContents(source, registry, [])
  return renderPropertyListHtml(source, registry, branches, leaves)
}

await test('renderPropertyListHtml', async (t): Promise<void> => {
  await t.test(
    'an empty tree shows the "no customizations" message',
    (): void => {
      const html = render({}, {})
      assert.match(
        html,
        /No <code>workbench\.colorCustomizations<\/code> found/
      )
    }
  )

  await t.test('leaves group under their own first letter', (): void => {
    const html = render(
      {},
      { '(base)': [{ name: 'apple' }, { name: 'banana' }] }
    )
    assert.match(html, /<span class="letter">A<\/span>/)
    assert.match(html, /<span class="letter">B<\/span>/)
    const letterAIndex = html.indexOf('>A<')
    const appleIndex = html.indexOf('foreground'.replace('foreground', 'apple'))
    assert.ok(letterAIndex < appleIndex)
  })

  await t.test(
    'branches and leaves under the same letter interleave sorted',
    (): void => {
      const html = render(
        {},
        {
          '(base)': [{ name: 'bug' }],
          bat: [{ name: 'wing' }],
        }
      )
      // "bat." (a branch) sorts before "bug" (a leaf) alphabetically.
      const batIndex = html.indexOf('bat.')
      const bugIndex = html.indexOf('data-full-key="bug"')
      assert.ok(batIndex >= 0 && bugIndex >= 0)
      assert.ok(batIndex < bugIndex)
    }
  )

  await t.test('a nested branch renders as a nested <details>', (): void => {
    const html = render(
      {},
      { 'editor.lineHighlight': [{ name: 'background' }] }
    )
    assert.match(html, /class="branch-details"/)
    assert.match(html, /entry-name branch"[^>]*>editor\.</)
    assert.match(html, /entry-name branch"[^>]*>lineHighlight\.</)
    assert.match(html, /data-full-key="editor\.lineHighlight\.background"/)
  })

  await t.test(
    'a non-standard branch shows the non-standard hint',
    (): void => {
      const html = render({ 'unknownBranch.someColor': '#ff0000ff' }, {})
      assert.match(html, /class="hint non-standard"/)
    }
  )

  await t.test(
    'branch preview: several branches sharing a stem get "…"',
    (): void => {
      const html = render(
        {},
        {
          editor: [{ name: 'foreground' }],
          editorError: [{ name: 'foreground' }],
        }
      )
      assert.match(html, /\(editor…\)/)
    }
  )

  await t.test(
    'branch preview: a branch that is itself the whole stem shows bare',
    (): void => {
      const html = render({}, { badge: [{ name: 'background' }] })
      assert.match(html, /\(badge\)/)
      assert.doesNotMatch(html, /\(badge…\)/)
    }
  )

  await t.test(
    'the count column reflects how many entries share a letter',
    (): void => {
      const html = render(
        {},
        {
          '(base)': [
            { name: 'apple' },
            { name: 'apricot' },
            { name: 'banana' },
          ],
        }
      )
      assert.match(
        html,
        /<span class="letter">A<\/span><span class="count">2<\/span>/
      )
      assert.match(
        html,
        /<span class="letter">B<\/span><span class="count">1<\/span>/
      )
    }
  )
})
