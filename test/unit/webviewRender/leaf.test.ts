import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { LeafColor } from '../../../src/colorData/leaf.ts'
import { renderLeafRow } from '../../../src/webviewRender/leaf.ts'

function makeLeaf(change: Readonly<Partial<LeafColor>> = {}): LeafColor {
  return {
    alpha: '',
    fullKey: 'editor.foreground',
    isDefault: false,
    isNonStandard: false,
    isSet: false,
    key: 'foreground',
    requiresTransparency: false,
    rgb: '',
    ...change,
  }
}

await test('renderLeafRow: an unset leaf', () => {
  const html = renderLeafRow(makeLeaf())
  assert.match(html, /class="entry leaf unset"/v)
  assert.match(html, /value="rrggbbaa"|value=""/v)
  assert.doesNotMatch(html, /--swatch-color/v)
})

await test('renderLeafRow: a set leaf renders its hex value and swatch color', () => {
  const html = renderLeafRow(
    makeLeaf({ alpha: 'ff', isSet: true, rgb: 'ff0000' })
  )
  assert.match(html, /class="entry leaf"/v)
  assert.match(html, /value="ff0000ff"/v)
  assert.match(html, /--swatch-color: #ff0000ff;/v)
})

await test('renderLeafRow: a leaf set to the default sentinel', () => {
  const html = renderLeafRow(makeLeaf({ isDefault: true, isSet: true }))
  assert.match(html, /class="entry leaf default"/v)
  assert.match(html, /value="default"/v)
  assert.doesNotMatch(html, /--swatch-color/v)
})

await test('renderLeafRow: needsTransparency shows the transparency hint', () => {
  const html = renderLeafRow(makeLeaf({ requiresTransparency: true }))
  assert.match(html, /class="hint transparent"/v)
})

await test('renderLeafRow: no transparency hint when not needed', () => {
  const html = renderLeafRow(makeLeaf({ requiresTransparency: false }))
  assert.doesNotMatch(html, /class="hint transparent"/v)
})

await test('renderLeafRow: a deprecation message shows the deprecation hint', () => {
  const html = renderLeafRow(
    makeLeaf({ deprecationMessage: 'Use something else instead.' })
  )
  assert.match(html, /class="hint deprecation"/v)
  assert.match(html, /Use something else instead\./v)
})

await test('renderLeafRow: a non-standard leaf shows the non-standard hint', () => {
  const html = renderLeafRow(makeLeaf({ isNonStandard: true }))
  assert.match(html, /class="hint non-standard"/v)
})

await test("renderLeafRow: a description becomes the name span's title", () => {
  const html = renderLeafRow(
    makeLeaf({ description: "The editor's own foreground color." })
  )
  assert.match(html, /title="The editor&#39;s own foreground color\."/v)
})

await test('renderLeafRow: special characters in a description are escaped, not corrupted', () => {
  const html = renderLeafRow(
    makeLeaf({
      description: 'Uses `"workbench.editor.showTabs": "single"`.',
    })
  )
  assert.doesNotMatch(html, /showTabs": "single"`\./v)
  assert.match(html, /&quot;workbench\.editor\.showTabs&quot;/v)
})

await test('renderLeafRow: search text combines the full key and description, lowercased', () => {
  const html = renderLeafRow(
    makeLeaf({ description: 'Some TEXT', fullKey: 'Editor.Foreground' })
  )
  assert.match(html, /data-search-text="editor\.foreground some text"/v)
})

await test('renderLeafRow: renders exactly four sliders, in R/G/B/A order', () => {
  const html = renderLeafRow(
    makeLeaf({ alpha: '80', isSet: true, rgb: '10203f' })
  )
  const slider = html.matchAll(
    /class="slider (?<channel>\w)" max="255" min="0"[^>]* value="(?<value>\d+)"/gv
  )
  assert.deepEqual(
    [...slider].map(
      ({ groups }) => `${groups?.['channel'] ?? ''}${groups?.['value'] ?? ''}`
    ),
    ['r16', 'g32', 'b63', 'a128']
  )
})

await test('renderLeafRow: data-full-key round-trips the exact full dotted key', () => {
  const html = renderLeafRow(makeLeaf({ fullKey: 'statusBar.background' }))
  assert.match(html, /data-full-key="statusBar\.background"/v)
})
