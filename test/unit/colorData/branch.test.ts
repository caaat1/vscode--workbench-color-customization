import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  getTierContents,
  withRemovedLeaf,
  withUpdatedLeafColor,
} from '../../../src/colorData/branch.ts'
import { DEFAULT_COLOR_VALUE } from '../../../src/colorData/default.ts'
import { buildRegistry } from '../../registry/build.ts'

const REGISTRY = buildRegistry({
  '(base)': [{ name: 'focusBorder' }],
  editor: [
    { name: 'foreground' },
    { defaultAlpha: '80', name: 'background', requiresTransparency: true },
  ],
  'editor.lineHighlight': [{ name: 'background' }],
})

await test('getTierContents: empty source and registry yield nothing', () => {
  const { branchList, leafList } = getTierContents({}, [], [])
  assert.deepEqual(branchList, [])
  assert.deepEqual(leafList, [])
})

await test('getTierContents: a (base) leaf with no value is unset', () => {
  const { leafList } = getTierContents({}, REGISTRY, [])
  const focusBorder = leafList.find((leaf) => leaf.key === 'focusBorder')
  assert.ok(focusBorder !== undefined)
  assert.equal(focusBorder.isSet, false)
  assert.equal(focusBorder.isDefault, false)
  assert.equal(focusBorder.rgb, '')
  assert.equal(focusBorder.alpha, '')
  assert.equal(focusBorder.fullKey, 'focusBorder')
})

await test('getTierContents: a leaf with a real value sets its branch', () => {
  const { branchList } = getTierContents(
    { 'editor.foreground': '#ff0000ff' },
    REGISTRY,
    []
  )
  const editorBranch = branchList.find((branch) => branch.segment === 'editor')
  assert.ok(editorBranch !== undefined)
  assert.equal(editorBranch.isSet, true)
})

await test('getTierContents: a leaf with a real value splits rgb/alpha from it', () => {
  const { leafList } = getTierContents(
    { 'editor.foreground': '#ff0000ff' },
    REGISTRY,
    ['editor']
  )
  const foreground = leafList.find((leaf) => leaf.key === 'foreground')
  assert.ok(foreground !== undefined)
  assert.equal(foreground.isSet, true)
  assert.equal(foreground.isDefault, false)
  assert.equal(foreground.rgb, 'ff0000')
  assert.equal(foreground.alpha, 'ff')
  assert.equal(foreground.fullKey, 'editor.foreground')
})

await test('getTierContents: a leaf set to the default sentinel', () => {
  const { leafList } = getTierContents(
    { 'editor.foreground': DEFAULT_COLOR_VALUE },
    REGISTRY,
    ['editor']
  )
  const foreground = leafList.find((leaf) => leaf.key === 'foreground')
  assert.ok(foreground !== undefined)
  assert.equal(foreground.isSet, true)
  assert.equal(foreground.isDefault, true)
  assert.equal(foreground.rgb, '')
  assert.equal(foreground.alpha, '')
})

await test('getTierContents: a branch is set if any descendant leaf, at any depth, is set', () => {
  const { branchList } = getTierContents(
    { 'editor.lineHighlight.background': '#00000080' },
    REGISTRY,
    []
  )
  const editorBranch = branchList.find((branch) => branch.segment === 'editor')
  assert.ok(editorBranch !== undefined)
  assert.equal(editorBranch.isSet, true)
})

await test('getTierContents: a branch not otherwise set stays unset', () => {
  const { branchList } = getTierContents({}, REGISTRY, [])
  const editorBranch = branchList.find((branch) => branch.segment === 'editor')
  assert.ok(editorBranch !== undefined)
  assert.equal(editorBranch.isSet, false)
})

await test('getTierContents: carries requiresTransparency and defaultAlpha from the registry', () => {
  const { leafList } = getTierContents({}, REGISTRY, ['editor'])
  const background = leafList.find((leaf) => leaf.key === 'background')
  assert.ok(background !== undefined)
  assert.equal(background.requiresTransparency, true)
  assert.equal(background.defaultAlpha, '80')
})

await test('getTierContents: a key the registry has never heard of is non-standard', () => {
  const { leafList } = getTierContents(
    { 'nonStandardTest.exampleColor': '#ff8800ff' },
    REGISTRY,
    ['nonStandardTest']
  )
  const leaf = leafList.find((entry) => entry.key === 'exampleColor')
  assert.ok(leaf !== undefined)
  assert.equal(leaf.isNonStandard, true)
  assert.equal(leaf.isSet, true)

  const { branchList } = getTierContents(
    { 'nonStandardTest.exampleColor': '#ff8800ff' },
    REGISTRY,
    []
  )
  const branch = branchList.find((entry) => entry.segment === 'nonStandardTest')
  assert.ok(branch !== undefined)
  assert.equal(branch.hasNonStandard, true)
})

await test('getTierContents: a registry-known leaf is not flagged non-standard', () => {
  const { leafList } = getTierContents(
    { 'editor.foreground': '#ff0000ff' },
    REGISTRY,
    ['editor']
  )
  const foreground = leafList.find((leaf) => leaf.key === 'foreground')
  assert.ok(foreground !== undefined)
  assert.equal(foreground.isNonStandard, false)
})

await test('getTierContents: branchList and leafList both sort alphabetically', () => {
  const registry = buildRegistry({
    alpha: [{ name: 'zeta' }],
    zeta: [{ name: 'alpha' }, { name: 'beta' }],
  })
  const { branchList } = getTierContents({}, registry, [])
  assert.deepEqual(
    branchList.map((branch) => branch.segment),
    ['alpha', 'zeta']
  )
  const { leafList } = getTierContents({}, registry, ['zeta'])
  assert.deepEqual(
    leafList.map((leaf) => leaf.key),
    ['alpha', 'beta']
  )
})

await test('getTierContents: a branch hint is attached only at its own exact path', () => {
  const registry = buildRegistry({
    other: [{ name: 'walkThrough' }],
    walkThrough: [{ name: 'embeddedEditorBackground' }],
  })
  const { branchList: rootBranches } = getTierContents({}, registry, [])
  const walkThroughBranch = rootBranches.find(
    (branch) => branch.segment === 'walkThrough'
  )
  assert.ok(walkThroughBranch?.hint !== undefined)

  const { branchList: otherBranches } = getTierContents({}, registry, ['other'])
  assert.deepEqual(otherBranches, [])
})

await Promise.all(
  ['#ff0000ff', '#ff0000', '#f00f', '#f00'].map(async (hex) => {
    await test(`getTierContents: ${hex} is split into color and alpha`, () => {
      const source = { 'test.color': hex }
      const { leafList } = getTierContents(source, [], ['test'])
      assert.equal(leafList.length, 1)
      assert.equal(leafList.at(0)?.rgb, 'ff0000')
      assert.equal(leafList.at(0)?.alpha, 'ff')
    })
  })
)

await test("getTierContents: path drilling scopes to only that branch's own children", () => {
  const { branchList, leafList } = getTierContents({}, REGISTRY, ['editor'])
  assert.deepEqual(
    leafList.map((leaf) => leaf.key),
    ['background', 'foreground']
  )
  assert.deepEqual(
    branchList.map((branch) => branch.segment),
    ['lineHighlight']
  )
})

await test('withUpdatedLeafColor: adds a new key to an empty source', () => {
  const updated = withUpdatedLeafColor({}, 'editor.foreground', 'ff0000ff')
  assert.deepEqual(updated, { 'editor.foreground': '#ff0000ff' })
})

await test('withUpdatedLeafColor: updates an existing key without touching others', () => {
  const updated = withUpdatedLeafColor(
    { 'editor.background': '#000000ff', 'editor.foreground': '#00ff00ff' },
    'editor.foreground',
    'ff0000ff'
  )
  assert.deepEqual(updated, {
    'editor.background': '#000000ff',
    'editor.foreground': '#ff0000ff',
  })
})

await test('withUpdatedLeafColor: the default sentinel is stored bare, not hash-prefixed', () => {
  const updated = withUpdatedLeafColor(
    {},
    'editor.foreground',
    DEFAULT_COLOR_VALUE
  )
  assert.deepEqual(updated, { 'editor.foreground': 'default' })
})

await test('withUpdatedLeafColor: a non-object source is treated as empty', () => {
  assert.deepEqual(
    withUpdatedLeafColor(undefined, 'editor.foreground', 'ff0000ff'),
    { 'editor.foreground': '#ff0000ff' }
  )
  const nonObjectSource: unknown = JSON.parse('null')
  assert.deepEqual(
    withUpdatedLeafColor(nonObjectSource, 'editor.foreground', 'ff0000ff'),
    { 'editor.foreground': '#ff0000ff' }
  )
})

await test('withRemovedLeaf: removes an existing key, leaving others untouched', () => {
  const updated = withRemovedLeaf(
    { 'editor.background': '#000000ff', 'editor.foreground': '#ff0000ff' },
    'editor.foreground'
  )
  assert.deepEqual(updated, { 'editor.background': '#000000ff' })
})

await test('withRemovedLeaf: removing a key that was never there is a no-op', () => {
  const source = { 'editor.background': '#000000ff' }
  const updated = withRemovedLeaf(source, 'editor.foreground')
  assert.deepEqual(updated, source)
})

await test('withRemovedLeaf: a non-object source is treated as empty', () => {
  assert.deepEqual(withRemovedLeaf(undefined, 'editor.foreground'), {})
})
