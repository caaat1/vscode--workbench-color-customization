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

function write(text: string, ...edits: ColorEdit[]): string {
  return writeColorEdits({ edits, path: ['colors'], text })
}

await test('writeColorEdits', async (t): Promise<void> => {
  await t.test('a changed color replaces only its value', (): void => {
    assert.equal(
      write(COMMENTED, { key: 'a', value: 'default' }),
      COMMENTED.replace('"#111111ff"', '"default"')
    )
  })

  await t.test('a new color goes below the last one and its comment', () => {
    assert.equal(
      write(COMMENTED, { key: 'c', value: '#333333ff' }),
      COMMENTED.replace(
        '"#222222ff" // beside b\n',
        '"#222222ff", // beside b\n    "c": "#333333ff"\n'
      )
    )
  })

  await t.test('a removed first color leaves every comment', (): void => {
    assert.equal(
      write(COMMENTED, { key: 'a', value: undefined }),
      COMMENTED.replace('"a": "#111111ff", // beside a', '// beside a')
    )
  })

  await t.test('a removed last color takes the comma before it', (): void => {
    assert.equal(
      write(COMMENTED, { key: 'b', value: undefined }),
      COMMENTED.replace('"#111111ff",', '"#111111ff"').replace(
        '"b": "#222222ff" // beside b',
        '// beside b'
      )
    )
  })

  await t.test('a comment inside a removed color stays', (): void => {
    assert.equal(
      write('{ "colors": { "a" /* 1 */ : /* 2 */ "#111", "b": "#222" } }', {
        key: 'a',
        value: undefined,
      }),
      '{ "colors": { /* 1 */  /* 2 */  "b": "#222" } }'
    )
  })

  await t.test('a color alone on its line goes with the line', (): void => {
    assert.equal(
      write('{\n  "colors": {\n    "a": "1",\n    "b": "2"\n  }\n}\n', {
        key: 'a',
        value: undefined,
      }),
      '{\n  "colors": {\n    "b": "2"\n  }\n}\n'
    )
  })

  await t.test('a trailing comma is kept', (): void => {
    const text = '{\n  "colors": {\n    "a": "1", // x\n  },\n}\n'
    const added =
      '{\n  "colors": {\n    "a": "1", // x\n    "b": "2",\n  },\n}\n'
    assert.equal(write(text, { key: 'b', value: '2' }), added)
    assert.equal(write(added, { key: 'b', value: undefined }), text)
  })

  await t.test('a block on one line stays on one line', (): void => {
    const text = '{ "colors": { "a": "1" } }'
    const added = '{ "colors": { "a": "1", "b": "2" } }'
    assert.equal(write(text, { key: 'b', value: '2' }), added)
  })

  await t.test('a missing block is made in the style of the file', () => {
    assert.equal(
      write('{\r\n\t"z": 1 // why\r\n}\r\n', { key: 'a', value: '1' }),
      '{\r\n\t"z": 1, // why\r\n\t"colors": {\r\n\t\t"a": "1"\r\n\t}\r\n}\r\n'
    )
  })

  await t.test('an empty file, object and commented block are filled', () => {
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

  await t.test('a comment running over the line is not split', (): void => {
    assert.equal(
      write('{\n  "colors": {\n    "a": "1" /* one\n    two */\n  }\n}\n', {
        key: 'b',
        value: '2',
      }),
      '{\n  "colors": {\n    "a": "1",\n    "b": "2" /* one\n    two */\n  }\n}\n'
    )
  })

  await t.test('removing what is not there changes nothing', (): void => {
    assert.equal(write(COMMENTED, { key: 'x', value: undefined }), COMMENTED)
    assert.equal(write('{}\n', { key: 'x', value: undefined }), '{}\n')
  })

  await t.test('broken JSON and a block of another type are refused', () => {
    assert.throws(() => write('{ "a": ', { key: 'a', value: '1' }), SyntaxError)
    assert.throws(() => write('[]', { key: 'a', value: '1' }), SyntaxError)
    assert.throws(
      () => write('{ "colors": "red" }', { key: 'a', value: '1' }),
      TypeError
    )
  })
})

await test('listColorEdits names only what changed', (): void => {
  assert.deepEqual(
    listColorEdits({
      next: { a: '1', b: '3', d: '4' },
      previous: { a: '1', b: '2', c: '5' },
    }),
    [
      { key: 'c', value: undefined },
      { key: 'b', value: '3' },
      { key: 'd', value: '4' },
    ]
  )
  assert.deepEqual(listColorEdits({ next: undefined, previous: undefined }), [])
})
