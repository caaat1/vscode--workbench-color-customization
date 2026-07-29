import assert from 'node:assert/strict'
import { test } from 'node:test'

import { parseColorCustomizationsJson } from '../../../src/colorData/importExport.ts'

await test('parseColorCustomizationsJson', async (t): Promise<void> => {
  await t.test(
    'accepts a flat object of hex and "default" values',
    (): void => {
      const result = parseColorCustomizationsJson(
        JSON.stringify({
          'editor.foreground': '#ff0000ff',
          'editor.background': 'default',
        })
      )
      assert.deepEqual(result, {
        'editor.foreground': '#ff0000ff',
        'editor.background': 'default',
      })
    }
  )

  await t.test('normalizes "default" case-insensitively', (): void => {
    const result = parseColorCustomizationsJson(
      JSON.stringify({ 'editor.foreground': 'DEFAULT' })
    )
    assert.deepEqual(result, { 'editor.foreground': 'default' })
  })

  await t.test('accepts an empty object', (): void => {
    assert.deepEqual(parseColorCustomizationsJson('{}'), {})
  })

  await t.test(
    'does not reject a key the color registry might not recognize — only value shape is checked here',
    (): void => {
      const result = parseColorCustomizationsJson(
        JSON.stringify({ 'someExtension.customColor': '#12345678' })
      )
      assert.deepEqual(result, { 'someExtension.customColor': '#12345678' })
    }
  )

  await t.test('rejects text that is not valid JSON', (): void => {
    assert.throws(
      () => parseColorCustomizationsJson('{ not json'),
      /not valid JSON/
    )
  })

  await t.test('rejects a top-level array', (): void => {
    assert.throws(
      () => parseColorCustomizationsJson('[]'),
      /must be a JSON object/
    )
  })

  await t.test('rejects a top-level string', (): void => {
    assert.throws(
      () => parseColorCustomizationsJson('"hello"'),
      /must be a JSON object/
    )
  })

  await t.test('rejects null', (): void => {
    assert.throws(
      () => parseColorCustomizationsJson('null'),
      /must be a JSON object/
    )
  })

  await t.test('rejects a non-string value', (): void => {
    assert.throws(
      () => parseColorCustomizationsJson(JSON.stringify({ a: 1 })),
      /Invalid value for "a": expected a string, got number/
    )
  })

  await t.test('rejects a hex value missing its "#" prefix', (): void => {
    assert.throws(
      () => parseColorCustomizationsJson(JSON.stringify({ a: 'ff0000ff' })),
      /Invalid value for "a"/
    )
  })

  await t.test('rejects a hex value of the wrong length', (): void => {
    assert.throws(
      () => parseColorCustomizationsJson(JSON.stringify({ a: '#ff0000' })),
      /Invalid value for "a"/
    )
  })

  await t.test('rejects a non-hex value', (): void => {
    assert.throws(
      () => parseColorCustomizationsJson(JSON.stringify({ a: 'red' })),
      /Invalid value for "a"/
    )
  })
})
