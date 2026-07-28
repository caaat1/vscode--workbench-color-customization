import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  DEFAULT_COLOR_VALUE,
  getTierContents,
  withRemovedLeaf,
  withUpdatedLeafColor,
} from '../../../src/colorData/branch.ts'
import type { ColorRegistry } from '../../../src/colorData/registry.ts'

const REGISTRY: ColorRegistry = {
  '(base)': [{ name: 'focusBorder' }],
  editor: [
    { name: 'foreground' },
    { name: 'background', needsTransparency: true, defaultAlpha: '80' },
  ],
  'editor.lineHighlight': [{ name: 'background' }],
}

await test('getTierContents', async (t): Promise<void> => {
  await t.test('empty source and registry yield nothing', (): void => {
    const { branches, leaves } = getTierContents({}, {}, [])
    assert.deepEqual(branches, [])
    assert.deepEqual(leaves, [])
  })

  await t.test('a (base) leaf with no value is unset', (): void => {
    const { leaves } = getTierContents({}, REGISTRY, [])
    const focusBorder = leaves.find((leaf) => leaf.key === 'focusBorder')
    assert.ok(focusBorder !== undefined)
    assert.equal(focusBorder.isSet, false)
    assert.equal(focusBorder.isDefault, false)
    assert.equal(focusBorder.rgb, '')
    assert.equal(focusBorder.alpha, '')
    assert.equal(focusBorder.fullKey, 'focusBorder')
  })

  await t.test(
    'a leaf with a real value splits rgb/alpha from it',
    (): void => {
      const { branches } = getTierContents(
        { 'editor.foreground': '#ff0000ff' },
        REGISTRY,
        []
      )
      const editorBranch = branches.find(
        (branch) => branch.segment === 'editor'
      )
      assert.ok(editorBranch !== undefined)
      assert.equal(editorBranch.isSet, true)

      const { leaves } = getTierContents(
        { 'editor.foreground': '#ff0000ff' },
        REGISTRY,
        ['editor']
      )
      const foreground = leaves.find((leaf) => leaf.key === 'foreground')
      assert.ok(foreground !== undefined)
      assert.equal(foreground.isSet, true)
      assert.equal(foreground.isDefault, false)
      assert.equal(foreground.rgb, 'ff0000')
      assert.equal(foreground.alpha, 'ff')
      assert.equal(foreground.fullKey, 'editor.foreground')
    }
  )

  await t.test('a leaf set to the default sentinel', (): void => {
    const { leaves } = getTierContents(
      { 'editor.foreground': DEFAULT_COLOR_VALUE },
      REGISTRY,
      ['editor']
    )
    const foreground = leaves.find((leaf) => leaf.key === 'foreground')
    assert.ok(foreground !== undefined)
    assert.equal(foreground.isSet, true)
    assert.equal(foreground.isDefault, true)
    assert.equal(foreground.rgb, '')
    assert.equal(foreground.alpha, '')
  })

  await t.test(
    'a branch is set if any descendant leaf, at any depth, is set',
    (): void => {
      const { branches } = getTierContents(
        { 'editor.lineHighlight.background': '#00000080' },
        REGISTRY,
        []
      )
      const editorBranch = branches.find(
        (branch) => branch.segment === 'editor'
      )
      assert.ok(editorBranch !== undefined)
      assert.equal(editorBranch.isSet, true)
    }
  )

  await t.test('a branch not otherwise set stays unset', (): void => {
    const { branches } = getTierContents({}, REGISTRY, [])
    const editorBranch = branches.find((branch) => branch.segment === 'editor')
    assert.ok(editorBranch !== undefined)
    assert.equal(editorBranch.isSet, false)
  })

  await t.test(
    'carries needsTransparency and defaultAlpha from the registry',
    (): void => {
      const { leaves } = getTierContents({}, REGISTRY, ['editor'])
      const background = leaves.find((leaf) => leaf.key === 'background')
      assert.ok(background !== undefined)
      assert.equal(background.needsTransparency, true)
      assert.equal(background.defaultAlpha, '80')
    }
  )

  await t.test(
    'a key the registry has never heard of is non-standard',
    (): void => {
      const { leaves } = getTierContents(
        { 'nonStandardTest.exampleColor': '#ff8800ff' },
        REGISTRY,
        ['nonStandardTest']
      )
      const leaf = leaves.find((entry) => entry.key === 'exampleColor')
      assert.ok(leaf !== undefined)
      assert.equal(leaf.isNonStandard, true)
      assert.equal(leaf.isSet, true)

      const { branches } = getTierContents(
        { 'nonStandardTest.exampleColor': '#ff8800ff' },
        REGISTRY,
        []
      )
      const branch = branches.find(
        (entry) => entry.segment === 'nonStandardTest'
      )
      assert.ok(branch !== undefined)
      assert.equal(branch.hasNonStandard, true)
    }
  )

  await t.test(
    'a registry-known leaf is not flagged non-standard',
    (): void => {
      const { leaves } = getTierContents(
        { 'editor.foreground': '#ff0000ff' },
        REGISTRY,
        ['editor']
      )
      const foreground = leaves.find((leaf) => leaf.key === 'foreground')
      assert.ok(foreground !== undefined)
      assert.equal(foreground.isNonStandard, false)
    }
  )

  await t.test('branches and leaves both sort alphabetically', (): void => {
    const registry: ColorRegistry = {
      zeta: [{ name: 'alpha' }, { name: 'beta' }],
      alpha: [{ name: 'zeta' }],
    }
    const { branches } = getTierContents({}, registry, [])
    assert.deepEqual(
      branches.map((branch) => branch.segment),
      ['alpha', 'zeta']
    )
    const { leaves } = getTierContents({}, registry, ['zeta'])
    assert.deepEqual(
      leaves.map((leaf) => leaf.key),
      ['alpha', 'beta']
    )
  })

  await t.test(
    'a branch hint is attached only at its own exact path',
    (): void => {
      const registry: ColorRegistry = {
        walkThrough: [{ name: 'embeddedEditorBackground' }],
        other: [{ name: 'walkThrough' }],
      }
      const { branches: rootBranches } = getTierContents({}, registry, [])
      const walkThroughBranch = rootBranches.find(
        (branch) => branch.segment === 'walkThrough'
      )
      assert.ok(walkThroughBranch?.hint !== undefined)

      // A leaf at a *different* path that happens to share the segment name
      // "walkThrough" must not pick up the same hint — it's keyed by the
      // full dotted path, not the bare segment.
      const { branches: otherBranches } = getTierContents({}, registry, [
        'other',
      ])
      assert.deepEqual(otherBranches, [])
    }
  )

  await t.test('splits every real hex length splitHex supports', (): void => {
    const registry: ColorRegistry = {
      test: [
        { name: 'withAlpha' },
        { name: 'withoutAlpha' },
        { name: 'shorthandWithAlpha' },
        { name: 'shorthandWithoutAlpha' },
      ],
    }
    const { leaves } = getTierContents(
      {
        'test.withAlpha': '#ff0000ff',
        'test.withoutAlpha': '#ff0000',
        'test.shorthandWithAlpha': '#f00f',
        'test.shorthandWithoutAlpha': '#f00',
      },
      registry,
      ['test']
    )
    const byKey = Object.fromEntries(leaves.map((leaf) => [leaf.key, leaf]))
    assert.deepEqual(
      { rgb: byKey['withAlpha']?.rgb, alpha: byKey['withAlpha']?.alpha },
      { rgb: 'ff0000', alpha: 'ff' }
    )
    assert.deepEqual(
      { rgb: byKey['withoutAlpha']?.rgb, alpha: byKey['withoutAlpha']?.alpha },
      { rgb: 'ff0000', alpha: 'ff' }
    )
    assert.deepEqual(
      {
        rgb: byKey['shorthandWithAlpha']?.rgb,
        alpha: byKey['shorthandWithAlpha']?.alpha,
      },
      { rgb: 'ff0000', alpha: 'ff' }
    )
    assert.deepEqual(
      {
        rgb: byKey['shorthandWithoutAlpha']?.rgb,
        alpha: byKey['shorthandWithoutAlpha']?.alpha,
      },
      { rgb: 'ff0000', alpha: 'ff' }
    )
  })

  await t.test(
    "path drilling scopes to only that branch's own children",
    (): void => {
      const { leaves, branches } = getTierContents({}, REGISTRY, ['editor'])
      assert.deepEqual(
        leaves.map((leaf) => leaf.key),
        ['background', 'foreground']
      )
      assert.deepEqual(
        branches.map((branch) => branch.segment),
        ['lineHighlight']
      )
    }
  )
})

await test('withUpdatedLeafColor', async (t): Promise<void> => {
  await t.test('adds a new key to an empty source', (): void => {
    const updated = withUpdatedLeafColor({}, 'editor.foreground', 'ff0000ff')
    assert.deepEqual(updated, { 'editor.foreground': '#ff0000ff' })
  })

  await t.test('updates an existing key without touching others', (): void => {
    const updated = withUpdatedLeafColor(
      { 'editor.foreground': '#00ff00ff', 'editor.background': '#000000ff' },
      'editor.foreground',
      'ff0000ff'
    )
    assert.deepEqual(updated, {
      'editor.foreground': '#ff0000ff',
      'editor.background': '#000000ff',
    })
  })

  await t.test(
    'the default sentinel is stored bare, not hash-prefixed',
    (): void => {
      const updated = withUpdatedLeafColor(
        {},
        'editor.foreground',
        DEFAULT_COLOR_VALUE
      )
      assert.deepEqual(updated, { 'editor.foreground': 'default' })
    }
  )

  await t.test('a non-object source is treated as empty', (): void => {
    assert.deepEqual(
      withUpdatedLeafColor(undefined, 'editor.foreground', 'ff0000ff'),
      { 'editor.foreground': '#ff0000ff' }
    )
    // A literal `null` on purpose, not just `undefined` again — this
    // function's own guard is `typeof source === 'object' && source !==
    // null`, specifically because `typeof null === 'object'` is a real JS
    // quirk it has to rule out, so that's the one other input worth
    // asserting against here. Held in its own variable (not inlined into
    // the call below) so the disable comment stays pinned to it
    // regardless of how prettier wraps the surrounding assertion.
    // eslint-disable-next-line unicorn/no-null
    const nonObjectSource: unknown = null
    assert.deepEqual(
      withUpdatedLeafColor(nonObjectSource, 'editor.foreground', 'ff0000ff'),
      { 'editor.foreground': '#ff0000ff' }
    )
  })
})

await test('withRemovedLeaf', async (t): Promise<void> => {
  await t.test(
    'removes an existing key, leaving others untouched',
    (): void => {
      const updated = withRemovedLeaf(
        { 'editor.foreground': '#ff0000ff', 'editor.background': '#000000ff' },
        'editor.foreground'
      )
      assert.deepEqual(updated, { 'editor.background': '#000000ff' })
    }
  )

  await t.test('removing a key that was never there is a no-op', (): void => {
    const source = { 'editor.background': '#000000ff' }
    const updated = withRemovedLeaf(source, 'editor.foreground')
    assert.deepEqual(updated, source)
  })

  await t.test('a non-object source is treated as empty', (): void => {
    assert.deepEqual(withRemovedLeaf(undefined, 'editor.foreground'), {})
  })
})
