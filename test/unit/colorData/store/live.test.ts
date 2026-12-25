import assert from 'node:assert/strict'
import { afterEach, beforeEach, mock, test } from 'node:test'

import { palettePath } from '@fibber/hwb-workbench/palette'

import {
  loadLiveColorData,
  saveLiveColorData,
} from '../../../../src/colorData/store/live.ts'
import { findPalette } from '../../../../src/colorData/store/target.ts'
import { message } from '../../../../src/message.ts'
import { readRecord } from '../../../../src/record/read.ts'
import { fake } from '../../../fake/vscode/control.ts'

const backupName = '.workbench-color-customization-backup'
const settingsPath = '/work/.vscode/settings.json'
const settingsBackup = `/work/.vscode/${backupName}`
const workspacePath = '/root/proj.code-workspace'
const workspaceBackup = `/root/${backupName}`
const rollingLimit = 3

const plain = '{"original":true}'
const emptyWorkspace = '{"folders":[]}'
const commented = `{
  "workbench.colorCustomizations": {
    // mine
    "tab.border": "#000000ff" // beside
  }
}
`
const change = { next: { foreground: '1' }, previous: {} }

function openFolder(text?: string): undefined {
  if (text !== undefined) {
    fake.writeFile(settingsPath, text)
  }
  fake.setWorkspace({ folder: '/work' })
}

function readJson(path: string): object {
  return readRecord(JSON.parse(fake.readFile(path) ?? ''))
}

function listGenesis(folder: string): readonly string[] {
  return fake.listFolder(folder).filter((name) => name.startsWith('genesis-'))
}

async function saveInTurn([
  value,
  ...rest
]: readonly string[]): Promise<undefined> {
  if (value === undefined) {
    return
  }
  mock.timers.tick(1)
  await saveLiveColorData({ next: { foreground: value }, previous: {} })
  await saveInTurn(rest)
}

beforeEach(() => {
  mock.timers.enable({ apis: ['Date'] })
})

afterEach(() => {
  mock.timers.reset()
  fake.reset()
})

await test('the live colors are read from the configuration', () => {
  assert.equal(loadLiveColorData(), undefined)
  fake.setSetting({
    key: 'colorCustomizations',
    section: 'workbench',
    value: { foreground: 1 },
  })
  assert.deepEqual(loadLiveColorData(), { foreground: 1 })
})

await test('saving with nothing open is refused', async () => {
  await assert.rejects(async () => {
    await saveLiveColorData(change)
  }, new Error(message.error.settingsMissing))
})

await test('an open folder gets its .vscode/settings.json written', async () => {
  openFolder(plain)
  await saveLiveColorData({
    next: { 'editor.foreground': '#ff0000ff' },
    previous: undefined,
  })
  assert.deepEqual(readJson(settingsPath), {
    original: true,
    'workbench.colorCustomizations': { 'editor.foreground': '#ff0000ff' },
  })
})

await test('comments and colors not edited stay as they are', async () => {
  openFolder(commented)
  await saveLiveColorData({
    next: { fromUser: '#1', 'tab.border': '#ffffffff' },
    previous: { fromUser: '#1', 'tab.border': '#000000ff' },
  })
  assert.equal(
    fake.readFile(settingsPath),
    commented.replace('#000000ff', '#ffffffff')
  )
})

await test('a missing settings.json is made, with no backup', async () => {
  openFolder()
  await saveLiveColorData(change)
  assert.deepEqual(readJson(settingsPath), {
    'workbench.colorCustomizations': change.next,
  })
  assert.deepEqual(fake.listFolder(settingsBackup), [])
})

await test('an unchanged color writes and backs up nothing', async () => {
  openFolder('not even JSON')
  await saveLiveColorData({ next: change.next, previous: change.next })
  assert.equal(fake.readFile(settingsPath), 'not even JSON')
  assert.deepEqual(fake.listFolder(settingsBackup), [])
})

await test('broken settings are refused, untouched', async () => {
  openFolder('{ "a": ')
  await assert.rejects(
    async () => {
      await saveLiveColorData(change)
    },
    new Error(message.error.settingsInvalid('settings.json'))
  )
  assert.equal(fake.readFile(settingsPath), '{ "a": ')
})

await test('unsaved settings are refused, untouched', async () => {
  fake.writeFile(settingsPath, commented)
  fake.setWorkspace({ dirty: settingsPath, folder: '/work' })
  await assert.rejects(
    async () => {
      await saveLiveColorData(change)
    },
    new Error(message.error.settingsUnsaved('settings.json'))
  )
  assert.equal(fake.readFile(settingsPath), commented)
})

await test('a TypeScript palette makes the folder read-only', async () => {
  openFolder(commented)
  assert.equal(await findPalette(), undefined)
  fake.writeFile(`/work/${palettePath}`, '')
  assert.equal(await findPalette(), palettePath)
  await assert.rejects(
    async () => {
      await saveLiveColorData(change)
    },
    new Error(message.error.paletteSource(palettePath))
  )
  assert.equal(fake.readFile(settingsPath), commented)
})

await test('a palette in a folder leaves a workspace file alone', async () => {
  fake.writeFile(`/work/${palettePath}`, '')
  fake.setWorkspace({ file: workspacePath, folder: '/work' })
  assert.equal(await findPalette(), undefined)
})

await test('the palette is looked for at the path known to people', () => {
  assert.equal(palettePath, '.vscode/settings/workbench.colorCustomizations.ts')
})

await test('the first save alone keeps the file as it was before', async () => {
  openFolder(plain)
  await saveLiveColorData(change)
  const genesis = listGenesis(settingsBackup)
  assert.equal(genesis.length, 1)
  assert.equal(fake.readFile(`${settingsBackup}/${genesis.join('')}`), plain)
  mock.timers.tick(1)
  await saveLiveColorData({ next: { foreground: '2' }, previous: change.next })
  assert.deepEqual(listGenesis(settingsBackup), genesis)
})

await test('only the three newest rolling backups are kept', async () => {
  openFolder(plain)
  await saveLiveColorData({ next: { foreground: '0' }, previous: {} })
  const oldest = fake
    .listFolder(settingsBackup)
    .find((name) => !name.startsWith('genesis-'))
  await saveInTurn(['1', '2', '3', '4'])
  const backup = fake.listFolder(settingsBackup)
  assert.equal(backup.length, rollingLimit + 1)
  assert.equal(listGenesis(settingsBackup).length, 1)
  assert.ok(oldest !== undefined && !backup.includes(oldest))
})

await test('a workspace file is written and backed up beside itself', async () => {
  fake.writeFile(workspacePath, emptyWorkspace)
  fake.setWorkspace({ file: workspacePath })
  await saveLiveColorData(change)
  assert.deepEqual(readJson(workspacePath), {
    folders: [],
    settings: { 'workbench.colorCustomizations': change.next },
  })
  const genesis = listGenesis(workspaceBackup)
  assert.equal(genesis.length, 1)
  assert.equal(
    fake.readFile(`${workspaceBackup}/${genesis.join('')}`),
    emptyWorkspace
  )
})

await test('a workspace file goes before the folders in it', async () => {
  fake.writeFile(workspacePath, emptyWorkspace)
  fake.writeFile(settingsPath, plain)
  fake.setWorkspace({ file: workspacePath, folder: '/work' })
  await saveLiveColorData(change)
  assert.equal(fake.listFolder(workspaceBackup).length, rollingLimit - 1)
  assert.deepEqual(fake.listFolder(settingsBackup), [])
  assert.equal(fake.readFile(settingsPath), plain)
})
