import assert from 'node:assert/strict'
import { test } from 'node:test'

import { renderPropertyListHtml } from '../../../src/webviewRender/branch.ts'
import { type RegistryFixture, buildRegistry } from '../../registry/build.ts'

function render(source: unknown, fixture: RegistryFixture): string {
  return renderPropertyListHtml({ registry: buildRegistry(fixture), source })
}

await test('renderPropertyListHtml: an empty tree shows the "no customizations" message', () => {
  const html = render({}, {})
  assert.match(html, /No <code>workbench\.colorCustomizations<\/code> found/v)
})

await test('renderPropertyListHtml: leaves group under their own first letter', () => {
  const html = render({}, { '(base)': [{ name: 'apple' }, { name: 'banana' }] })
  assert.match(html, /<span class="letter">A<\/span>/v)
  assert.match(html, /<span class="letter">B<\/span>/v)
  const letterAIndex = html.indexOf('>A<')
  const appleIndex = html.indexOf('foreground'.replace('foreground', 'apple'))
  assert.ok(letterAIndex < appleIndex)
})

await test('renderPropertyListHtml: branches and leaves under the same letter interleave sorted', () => {
  const html = render(
    {},
    {
      '(base)': [{ name: 'bug' }],
      bat: [{ name: 'wing' }],
    }
  )
  const batIndex = html.indexOf('bat.')
  const bugIndex = html.indexOf('data-full-key="bug"')
  assert.ok(batIndex !== -1 && bugIndex !== -1)
  assert.ok(batIndex < bugIndex)
})

await test('renderPropertyListHtml: a nested branch renders as a nested <details>', () => {
  const html = render({}, { 'editor.lineHighlight': [{ name: 'background' }] })
  assert.match(html, /class="branch-details"/v)
  assert.match(html, /entry-name branch"[^>]*>editor\.</v)
  assert.match(html, /entry-name branch"[^>]*>lineHighlight\.</v)
  assert.match(html, /data-full-key="editor\.lineHighlight\.background"/v)
})

await test('renderPropertyListHtml: a non-standard branch shows the non-standard hint', () => {
  const html = render({ 'unknownBranch.someColor': '#ff0000ff' }, {})
  assert.match(html, /class="hint non-standard"/v)
})

await test('renderPropertyListHtml: branch preview: several branches sharing a stem get "…"', () => {
  const html = render(
    {},
    {
      editor: [{ name: 'foreground' }],
      editorError: [{ name: 'foreground' }],
    }
  )
  assert.match(html, /\(editor…\)/v)
})

await test('renderPropertyListHtml: branch preview: a branch that is itself the whole stem shows bare', () => {
  const html = render({}, { badge: [{ name: 'background' }] })
  assert.match(html, /\(badge\)/v)
  assert.doesNotMatch(html, /\(badge…\)/v)
})

await test('renderPropertyListHtml: the count column reflects how many entries share a letter', () => {
  const html = render(
    {},
    {
      '(base)': [{ name: 'apple' }, { name: 'apricot' }, { name: 'banana' }],
    }
  )
  assert.match(
    html,
    /<span class="letter">A<\/span><span class="count">2<\/span>/v
  )
  assert.match(
    html,
    /<span class="letter">B<\/span><span class="count">1<\/span>/v
  )
})
