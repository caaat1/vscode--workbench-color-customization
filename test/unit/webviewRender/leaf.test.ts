import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { LeafColor } from '../../../src/colorData/branch.ts'
import {
  describeCommitMode,
  renderLeafRow,
} from '../../../src/webviewRender/leaf.ts'

const IMMEDIATE_DEBOUNCE_MS = 300

function makeLeaf(overrides: Partial<LeafColor> = {}): LeafColor {
  return {
    key: 'foreground',
    fullKey: 'editor.foreground',
    rgb: '',
    alpha: '',
    isSet: false,
    isDefault: false,
    needsTransparency: false,
    isNonStandard: false,
    ...overrides,
  }
}

await test('renderLeafRow', async (t): Promise<void> => {
  await t.test('an unset leaf', (): void => {
    const html = renderLeafRow(makeLeaf())
    assert.match(html, /class="entry leaf unset"/)
    assert.match(html, /value="rrggbbaa"|value=""/)
    assert.doesNotMatch(html, /--swatch-color/)
  })

  await t.test(
    'a set leaf renders its hex value and swatch color',
    (): void => {
      const html = renderLeafRow(
        makeLeaf({ isSet: true, rgb: 'ff0000', alpha: 'ff' })
      )
      assert.match(html, /class="entry leaf"/)
      assert.match(html, /value="ff0000ff"/)
      assert.match(html, /--swatch-color: #ff0000ff;/)
    }
  )

  await t.test('a leaf set to the default sentinel', (): void => {
    const html = renderLeafRow(makeLeaf({ isSet: true, isDefault: true }))
    assert.match(html, /class="entry leaf default"/)
    assert.match(html, /value="default"/)
    // isDefault leaves have no real color, so no --swatch-color at all
    // (see leaf.ts's own swatchStyle: isSet && !isDefault).
    assert.doesNotMatch(html, /--swatch-color/)
  })

  await t.test('needsTransparency shows the transparency hint', (): void => {
    const html = renderLeafRow(makeLeaf({ needsTransparency: true }))
    assert.match(html, /class="hint transparent"/)
  })

  await t.test('no transparency hint when not needed', (): void => {
    const html = renderLeafRow(makeLeaf({ needsTransparency: false }))
    assert.doesNotMatch(html, /class="hint transparent"/)
  })

  await t.test('a deprecation message shows the deprecation hint', (): void => {
    const html = renderLeafRow(
      makeLeaf({ deprecationMessage: 'Use something else instead.' })
    )
    assert.match(html, /class="hint deprecation"/)
    assert.match(html, /Use something else instead\./)
  })

  await t.test('a non-standard leaf shows the non-standard hint', (): void => {
    const html = renderLeafRow(makeLeaf({ isNonStandard: true }))
    assert.match(html, /class="hint non-standard"/)
  })

  await t.test("a description becomes the name span's title", (): void => {
    const html = renderLeafRow(
      makeLeaf({ description: "The editor's own foreground color." })
    )
    assert.match(html, /title="The editor&#39;s own foreground color\."/)
  })

  await t.test(
    'special characters in a description are escaped, not corrupted',
    (): void => {
      // The real bug this project shipped once: an unescaped double quote
      // broke out of an attribute and corrupted the markup after it.
      const html = renderLeafRow(
        makeLeaf({
          description: 'Uses `"workbench.editor.showTabs": "single"`.',
        })
      )
      assert.doesNotMatch(html, /showTabs": "single"`\./)
      assert.match(html, /&quot;workbench\.editor\.showTabs&quot;/)
    }
  )

  await t.test(
    'search text combines the full key and description, lowercased',
    (): void => {
      const html = renderLeafRow(
        makeLeaf({ fullKey: 'Editor.Foreground', description: 'Some TEXT' })
      )
      assert.match(html, /data-search-text="editor\.foreground some text"/)
    }
  )

  await t.test('renders exactly four sliders, in R/G/B/A order', (): void => {
    const EXPECTED_R_BYTE = 0x10
    const EXPECTED_G_BYTE = 0x20
    const EXPECTED_B_BYTE = 0x3f
    const EXPECTED_A_BYTE = 0x80
    const html = renderLeafRow(
      makeLeaf({ isSet: true, rgb: '10203f', alpha: '80' })
    )
    const sliderValues = [
      ...html.matchAll(/class="slider (\w)" min="0" max="255" value="(\d+)"/g),
    ].map(
      ([, channel, value]): { channel: string | undefined; value: number } => ({
        channel,
        value: Number(value),
      })
    )
    assert.deepEqual(
      sliderValues.map((entry): string | undefined => entry.channel),
      ['r', 'g', 'b', 'a']
    )
    assert.deepEqual(
      sliderValues.map((entry): number => entry.value),
      [EXPECTED_R_BYTE, EXPECTED_G_BYTE, EXPECTED_B_BYTE, EXPECTED_A_BYTE]
    )
  })

  await t.test(
    'data-full-key round-trips the exact full dotted key',
    (): void => {
      const html = renderLeafRow(makeLeaf({ fullKey: 'statusBar.background' }))
      assert.match(html, /data-full-key="statusBar\.background"/)
    }
  )
})

await test('describeCommitMode', async (t): Promise<void> => {
  await t.test('onBlurOrEnter', (): void => {
    assert.equal(
      describeCommitMode('onBlurOrEnter', IMMEDIATE_DEBOUNCE_MS),
      'saves on blur or Enter'
    )
  })

  await t.test('immediate with a positive debounce', (): void => {
    assert.equal(
      describeCommitMode('immediate', IMMEDIATE_DEBOUNCE_MS),
      'saves 300ms after typing settles, or on slider release'
    )
  })

  await t.test('immediate with zero debounce', (): void => {
    assert.equal(
      describeCommitMode('immediate', 0),
      'saves the instant a keystroke is valid, or on slider release'
    )
  })
})
