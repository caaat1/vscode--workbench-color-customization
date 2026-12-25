import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  type ColorEdit,
  listColorEdits,
} from '../../../src/colorData/change.ts'
import { writeColorEdits } from '../../../src/colorData/settingsText.ts'

const COMMENTED = `{
  // outer
  "editor.fontSize": 14, // size
  "colors": {
    // about a
    "a": "#111111ff", // beside a
    // about b
    "b": "#222222ff" // beside b
    // the end
  }
}
`

function write(text: string, ...edits: readonly ColorEdit[]): string {
  return writeColorEdits({ edits, path: ['colors'], text })
}

await test('writeColorEdits: a changed color replaces only its value', () => {
  assert.equal(
    write(COMMENTED, { key: 'a', value: 'default' }),
    COMMENTED.replace('"#111111ff"', '"default"')
  )
})

await test('writeColorEdits: a new color goes below the last one and its comment', () => {
  assert.equal(
    write(COMMENTED, { key: 'c', value: '#333333ff' }),
    COMMENTED.replace(
      '"#222222ff" // beside b\n',
      '"#222222ff", // beside b\n    "c": "#333333ff"\n'
    )
  )
})

await test('writeColorEdits: a new color goes to its alphabetical place', () => {
  assert.equal(
    write(COMMENTED, { key: 'aa', value: '3' }),
    COMMENTED.replace('// beside a\n', '// beside a\n    "aa": "3",\n')
  )
  assert.equal(
    write(COMMENTED, { key: 'A', value: '3' }),
    COMMENTED.replace('"colors": {\n', '"colors": {\n    "A": "3",\n')
  )
})

await test('writeColorEdits: a new first color leaves the comment beside the brace', () => {
  const text = '{\n  "colors": { // mine\n    "b": "2"\n  }\n}\n'
  assert.equal(
    write(text, { key: 'a', value: '1' }),
    text.replace('// mine\n', '// mine\n    "a": "1",\n')
  )
})

await test('writeColorEdits: colors sharing a line are joined on it in order', () => {
  const text = '{ "colors": { "b": "2", "d": "4" } }'
  const added = '{ "colors": { "a": "1", "b": "2", "c": "3", "d": "4" } }'
  assert.equal(
    write(text, { key: 'c', value: '3' }, { key: 'a', value: '1' }),
    added
  )
  assert.equal(
    write('{\n  "colors": {\n    "a": "1", "c": "3"\n  }\n}\n', {
      key: 'b',
      value: '2',
    }),
    '{\n  "colors": {\n    "a": "1", "b": "2", "c": "3"\n  }\n}\n'
  )
})

await test('writeColorEdits: colors out of order stay where they are', () => {
  const text =
    '{\n  "colors": {\n    "z": "9",\n    "a": "1",\n    "c": "3"\n  }\n}\n'
  assert.equal(
    write(text, { key: 'b', value: '2' }),
    text.replace('"a": "1",\n', '"a": "1",\n    "b": "2",\n')
  )
})

await test('writeColorEdits: a missing block goes last, its settings untouched', () => {
  assert.equal(
    write('{\n  "z": 1\n}\n', { key: 'a', value: '1' }),
    '{\n  "z": 1,\n  "colors": {\n    "a": "1"\n  }\n}\n'
  )
})

await test('writeColorEdits: a removed first color leaves every comment', () => {
  assert.equal(
    write(COMMENTED, { key: 'a', value: undefined }),
    COMMENTED.replace('"a": "#111111ff", // beside a', '// beside a')
  )
})

await test('writeColorEdits: a removed last color takes the comma before it', () => {
  assert.equal(
    write(COMMENTED, { key: 'b', value: undefined }),
    COMMENTED.replace('"#111111ff",', '"#111111ff"').replace(
      '"b": "#222222ff" // beside b',
      '// beside b'
    )
  )
})

await test('writeColorEdits: a comment inside a removed color stays', () => {
  assert.equal(
    write('{ "colors": { "a" /* 1 */ : /* 2 */ "#111", "b": "#222" } }', {
      key: 'a',
      value: undefined,
    }),
    '{ "colors": { /* 1 */  /* 2 */  "b": "#222" } }'
  )
})

await test('writeColorEdits: a color alone on its line goes with the line', () => {
  assert.equal(
    write('{\n  "colors": {\n    "a": "1",\n    "b": "2"\n  }\n}\n', {
      key: 'a',
      value: undefined,
    }),
    '{\n  "colors": {\n    "b": "2"\n  }\n}\n'
  )
})

await test('writeColorEdits: a trailing comma is kept', () => {
  const text = '{\n  "colors": {\n    "a": "1", // x\n  },\n}\n'
  const added = '{\n  "colors": {\n    "a": "1", // x\n    "b": "2",\n  },\n}\n'
  assert.equal(write(text, { key: 'b', value: '2' }), added)
  assert.equal(write(added, { key: 'b', value: undefined }), text)
})

await test('writeColorEdits: a block on one line stays on one line', () => {
  const text = '{ "colors": { "a": "1" } }'
  const added = '{ "colors": { "a": "1", "b": "2" } }'
  assert.equal(write(text, { key: 'b', value: '2' }), added)
})

await test('writeColorEdits: a missing block is made in the style of the file', () => {
  assert.equal(
    write('{\r\n\t"z": 1 // why\r\n}\r\n', { key: 'a', value: '1' }),
    '{\r\n\t"z": 1, // why\r\n\t"colors": {\r\n\t\t"a": "1"\r\n\t}\r\n}\r\n'
  )
})

await test('writeColorEdits: an empty file, object and commented block are filled', () => {
  const filled = '{\n  "colors": {\n    "a": "1"\n  }\n}\n'
  assert.equal(write('', { key: 'a', value: '1' }), filled)
  assert.equal(write('{}\n', { key: 'a', value: '1' }), filled)
  assert.equal(
    write('{\n  "colors": {\n    // none yet\n  }\n}\n', {
      key: 'a',
      value: '1',
    }),
    '{\n  "colors": {\n    // none yet\n    "a": "1"\n  }\n}\n'
  )
})

await test('writeColorEdits: a comment running over the line is not split', () => {
  assert.equal(
    write('{\n  "colors": {\n    "a": "1" /* one\n    two */\n  }\n}\n', {
      key: 'b',
      value: '2',
    }),
    '{\n  "colors": {\n    "a": "1",\n    "b": "2" /* one\n    two */\n  }\n}\n'
  )
})

await test('writeColorEdits: a web address does not hide an open comment', () => {
  assert.equal(
    write('{\n  "colors": {\n    "a": "1" /* http://b\n    c */\n  }\n}\n', {
      key: 'b',
      value: '2',
    }),
    '{\n  "colors": {\n    "a": "1",\n    "b": "2" /* http://b\n    c */\n  }\n}\n'
  )
})

await test('writeColorEdits: removing what is not there changes nothing', () => {
  assert.equal(write(COMMENTED, { key: 'x', value: undefined }), COMMENTED)
  assert.equal(write('{}\n', { key: 'x', value: undefined }), '{}\n')
})

await test('writeColorEdits: broken JSON and a block of another type are refused', () => {
  assert.throws(() => write('{ "a": ', { key: 'a', value: '1' }), SyntaxError)
  assert.throws(() => write('[]', { key: 'a', value: '1' }), SyntaxError)
  assert.throws(
    () => write('{ "colors": "red" }', { key: 'a', value: '1' }),
    TypeError
  )
})

await test('listColorEdits names only what changed', () => {
  assert.deepEqual(
    listColorEdits({
      next: { blue: '3', dark: '4', same: '1' },
      previous: { blue: '2', cyan: '5', same: '1' },
    }),
    [
      { key: 'cyan', value: undefined },
      { key: 'blue', value: '3' },
      { key: 'dark', value: '4' },
    ]
  )
  assert.deepEqual(listColorEdits({ next: undefined, previous: undefined }), [])
})
