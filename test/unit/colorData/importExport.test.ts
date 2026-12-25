import assert from 'node:assert/strict'
import { test } from 'node:test'

import { parseColorCustomizationsJson } from '../../../src/colorData/importExport.ts'

await test('parseColorCustomizationsJson: accepts a flat object of hex and "default" values', () => {
  const result = parseColorCustomizationsJson(
    JSON.stringify({
      'editor.background': 'default',
      'editor.foreground': '#ff0000ff',
    })
  )
  assert.deepEqual(result, {
    'editor.background': 'default',
    'editor.foreground': '#ff0000ff',
  })
})

await test('parseColorCustomizationsJson: normalizes "default" case-insensitively', () => {
  const result = parseColorCustomizationsJson(
    JSON.stringify({ 'editor.foreground': 'DEFAULT' })
  )
  assert.deepEqual(result, { 'editor.foreground': 'default' })
})

await test('parseColorCustomizationsJson: accepts an empty object', () => {
  assert.deepEqual(parseColorCustomizationsJson('{}'), {})
})

await test('parseColorCustomizationsJson: accepts a key the registry does not know', () => {
  const result = parseColorCustomizationsJson(
    JSON.stringify({ 'someExtension.customColor': '#12345678' })
  )
  assert.deepEqual(result, { 'someExtension.customColor': '#12345678' })
})

await test('parseColorCustomizationsJson: rejects text that is not valid JSON', () => {
  assert.throws(
    () => parseColorCustomizationsJson('{ not json'),
    /not valid JSON/v
  )
})

await test('parseColorCustomizationsJson: rejects a top-level array', () => {
  assert.throws(
    () => parseColorCustomizationsJson('[]'),
    /must be a JSON object/v
  )
})

await test('parseColorCustomizationsJson: rejects a top-level string', () => {
  assert.throws(
    () => parseColorCustomizationsJson('"hello"'),
    /must be a JSON object/v
  )
})

await test('parseColorCustomizationsJson: rejects null', () => {
  assert.throws(
    () => parseColorCustomizationsJson('null'),
    /must be a JSON object/v
  )
})

await test('parseColorCustomizationsJson: rejects a non-string value', () => {
  assert.throws(
    () => parseColorCustomizationsJson(JSON.stringify({ tab: 1 })),
    /Invalid value for "tab": expected a string, got number/v
  )
})

await test('parseColorCustomizationsJson: rejects a hex value missing its "#" prefix', () => {
  assert.throws(
    () => parseColorCustomizationsJson(JSON.stringify({ tab: 'ff0000ff' })),
    /Invalid value for "tab"/v
  )
})

await test('parseColorCustomizationsJson: rejects a hex value of the wrong length', () => {
  assert.throws(
    () => parseColorCustomizationsJson(JSON.stringify({ tab: '#ff0000' })),
    /Invalid value for "tab"/v
  )
})

await test('parseColorCustomizationsJson: rejects a non-hex value', () => {
  assert.throws(
    () => parseColorCustomizationsJson(JSON.stringify({ tab: 'red' })),
    /Invalid value for "tab"/v
  )
})
