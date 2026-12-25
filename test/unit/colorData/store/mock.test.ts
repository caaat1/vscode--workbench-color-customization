import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'

import {
  loadMockColorData,
  saveMockColorData,
} from '../../../../src/colorData/store/mock.ts'
import { fake } from '../../../fake/vscode/control.ts'

const host = fake.createHost()
const mockPath = `${fake.hostPath}/color/customizations/mock.json`

afterEach(() => {
  fake.reset()
})

await test('any data comes back from the mock file as it was', async () => {
  const data = { 'editor.foreground': '#ff0000ff', nested: { deep: 1 } }
  await saveMockColorData(host, data)
  assert.deepEqual(await loadMockColorData(host), data)
})

await test('the mock file is pretty-printed and ends its line', async () => {
  await saveMockColorData(host, { foreground: 1 })
  assert.equal(fake.readFile(mockPath), '{\n  "foreground": 1\n}\n')
})

await test('a later save replaces the earlier one entirely', async () => {
  await saveMockColorData(host, { background: 2, foreground: 1 })
  await saveMockColorData(host, { border: 3 })
  assert.deepEqual(await loadMockColorData(host), { border: 3 })
})
