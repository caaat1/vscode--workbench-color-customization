import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'

import {
  loadLiveColorData,
  saveLiveColorData,
} from '../../../src/colorData/store/live.ts'
import { resetVscodeFake, Uri, workspace } from '../../fakes/vscode.ts'

const BACKUP_DIR_NAME = '.workbench-color-customization-backup'
// Matches live.ts's own BACKUP_HISTORY_LIMIT — this test proves the fake
// enforces the same cap, so it's named after what it actually verifies.
const ROLLING_HISTORY_LIMIT = 3
const SAVE_COUNT_TO_EXCEED_ROLLING_LIMIT = 5
const SAVE_DELAY_MS = 5
// genesis (1) + rolling (1) after exactly one save.
const ENTRIES_AFTER_ONE_SAVE = 2

async function backupEntries(backupDir: string): Promise<string[]> {
  try {
    return await readdir(backupDir)
  } catch {
    return []
  }
}

await test('loadLiveColorData', async (t): Promise<void> => {
  t.afterEach(() => resetVscodeFake())

  await t.test(
    'reads workbench.colorCustomizations from configuration',
    async () => {
      await workspace
        .getConfiguration('workbench')
        .update('colorCustomizations', { a: 1 })
      assert.deepEqual(loadLiveColorData(), { a: 1 })
    }
  )

  await t.test('is undefined when nothing is set', () => {
    assert.equal(loadLiveColorData(), undefined)
  })
})

await test('saveLiveColorData', async (t): Promise<void> => {
  t.afterEach(() => resetVscodeFake())

  await t.test('throws when there is no workspace open at all', async () => {
    await assert.rejects(
      () => saveLiveColorData({ a: 1 }),
      /No workspace settings file to save colors into\./
    )
  })

  await t.test(
    "single-folder: writes into .vscode/settings.json's workspace value",
    async () => {
      const folderDir = await mkdtemp(join(tmpdir(), 'wcc-live-folder-'))
      await mkdir(join(folderDir, '.vscode'), { recursive: true })
      await writeFile(
        join(folderDir, '.vscode', 'settings.json'),
        '{"original":true}'
      )
      workspace.workspaceFolders = [{ uri: Uri.file(folderDir) }]

      await saveLiveColorData({ 'editor.foreground': '#ff0000ff' })

      assert.deepEqual(
        workspace.getConfiguration('workbench').get('colorCustomizations'),
        { 'editor.foreground': '#ff0000ff' }
      )
    }
  )

  await t.test(
    'single-folder: genesis backup captures the pre-existing file exactly once',
    async () => {
      const folderDir = await mkdtemp(join(tmpdir(), 'wcc-live-folder-'))
      await mkdir(join(folderDir, '.vscode'), { recursive: true })
      await writeFile(
        join(folderDir, '.vscode', 'settings.json'),
        '{"original":true}'
      )
      workspace.workspaceFolders = [{ uri: Uri.file(folderDir) }]
      const backupDir = join(folderDir, '.vscode', BACKUP_DIR_NAME)

      await saveLiveColorData({ pass: 1 })
      let entries = await backupEntries(backupDir)
      const genesisEntries = entries.filter((name) =>
        name.startsWith('genesis-')
      )
      assert.equal(genesisEntries.length, 1)
      const genesisContent = await readFile(
        join(backupDir, genesisEntries[0] ?? ''),
        'utf8'
      )
      assert.equal(genesisContent, '{"original":true}')

      // A second save must not create a second genesis snapshot.
      await saveLiveColorData({ pass: 2 })
      entries = await backupEntries(backupDir)
      assert.equal(
        entries.filter((name) => name.startsWith('genesis-')).length,
        1
      )
    }
  )

  await t.test(
    'single-folder: rolling history is capped at 3, oldest pruned first',
    async () => {
      const folderDir = await mkdtemp(join(tmpdir(), 'wcc-live-folder-'))
      await mkdir(join(folderDir, '.vscode'), { recursive: true })
      await writeFile(
        join(folderDir, '.vscode', 'settings.json'),
        '{"original":true}'
      )
      workspace.workspaceFolders = [{ uri: Uri.file(folderDir) }]
      const backupDir = join(folderDir, '.vscode', BACKUP_DIR_NAME)

      for (let i = 0; i < SAVE_COUNT_TO_EXCEED_ROLLING_LIMIT; i++) {
        await saveLiveColorData({ pass: i })
        // ensure distinct timestamp-derived filenames between rapid saves
        await delay(SAVE_DELAY_MS)
      }

      const entries = await backupEntries(backupDir)
      const rollingEntries = entries.filter(
        (name) => !name.startsWith('genesis-')
      )
      assert.equal(rollingEntries.length, ROLLING_HISTORY_LIMIT)
      assert.equal(
        entries.filter((name) => name.startsWith('genesis-')).length,
        1
      )
    }
  )

  await t.test(
    "multi-root: backs up and targets the .code-workspace file's sibling folder",
    async () => {
      const root = await mkdtemp(join(tmpdir(), 'wcc-live-multiroot-'))
      const workspaceFilePath = join(root, 'proj.code-workspace')
      await writeFile(workspaceFilePath, '{"folders":[]}')
      workspace.workspaceFile = Uri.file(workspaceFilePath)
      const backupDir = join(root, BACKUP_DIR_NAME)

      await saveLiveColorData({ 'editor.foreground': '#00ff00ff' })

      assert.deepEqual(
        workspace.getConfiguration('workbench').get('colorCustomizations'),
        { 'editor.foreground': '#00ff00ff' }
      )
      const entries = await backupEntries(backupDir)
      assert.equal(
        entries.filter((name) => name.startsWith('genesis-')).length,
        1
      )
      const genesisEntries = entries.filter((name) =>
        name.startsWith('genesis-')
      )
      const genesisContent = await readFile(
        join(backupDir, genesisEntries[0] ?? ''),
        'utf8'
      )
      assert.equal(genesisContent, '{"folders":[]}')
    }
  )

  await t.test(
    'workspaceFile takes priority over workspaceFolders when both are present',
    async () => {
      const root = await mkdtemp(join(tmpdir(), 'wcc-live-both-'))
      const workspaceFilePath = join(root, 'proj.code-workspace')
      await writeFile(workspaceFilePath, '{"folders":[]}')
      const folderDir = await mkdtemp(join(tmpdir(), 'wcc-live-folder-'))
      await mkdir(join(folderDir, '.vscode'), { recursive: true })
      await writeFile(
        join(folderDir, '.vscode', 'settings.json'),
        '{"original":true}'
      )

      workspace.workspaceFile = Uri.file(workspaceFilePath)
      workspace.workspaceFolders = [{ uri: Uri.file(folderDir) }]

      await saveLiveColorData({ a: 1 })

      const rootBackupDir = join(root, BACKUP_DIR_NAME)
      const folderBackupDir = join(folderDir, '.vscode', BACKUP_DIR_NAME)
      assert.equal(
        (await backupEntries(rootBackupDir)).length,
        ENTRIES_AFTER_ONE_SAVE
      )
      assert.equal((await backupEntries(folderBackupDir)).length, 0)
    }
  )
})
