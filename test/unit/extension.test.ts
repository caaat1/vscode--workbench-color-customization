import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'

import { activate } from '../../src/extension.ts'
import { message } from '../../src/message.ts'
import { fake } from '../fake/vscode/control.ts'

const helloId = 'workbench-color-customization.helloWorld'
const editId = 'workbench-color-customization.editWorkbenchColorCustomizations'

afterEach(() => {
  fake.reset()
})

await test('both commands are registered, their disposables handed over', () => {
  const disposable: unknown[] = []
  activate({ ...fake.createHost(), subscriptions: disposable })
  assert.deepEqual(fake.commandList, [helloId, editId])
  assert.equal(disposable.length, fake.commandList.length)
})

await test('the hello command greets', async () => {
  activate(fake.createHost())
  await fake.runCommand(helloId)
  assert.deepEqual(fake.informationList, [message.information.greeting])
})

await test('the edit command opens the panel', async () => {
  fake.writeFile(`${fake.hostPath}/color/customizations/mock.json`, '{}')
  activate(fake.createHost())
  await fake.runCommand(editId)
  assert.equal(fake.panelList.length, 1)
})
