import * as vscode from 'vscode'

export function loadLiveColorData(): unknown {
  return vscode.workspace
    .getConfiguration('workbench')
    .get('colorCustomizations')
}

/**
 * `workbench.colorCustomizations` is `window`-scoped in VS Code's own
 * configuration registry (no per-property scope override), which means it
 * can only live at User or Workspace level — never per-folder. At Workspace
 * level, the physical file differs by workspace kind: a multi-root window
 * has `workspace.workspaceFile` pointing at the `.code-workspace` file
 * itself; a single-folder window has no workspace file at all, and the
 * setting lives in that folder's `.vscode/settings.json`.
 */
function getWorkspaceSettingsUri(): vscode.Uri | undefined {
  const workspaceFile = vscode.workspace.workspaceFile
  if (workspaceFile?.scheme === 'file') {
    return workspaceFile
  }
  const folder = vscode.workspace.workspaceFolders?.[0]
  return folder === undefined
    ? undefined
    : vscode.Uri.joinPath(folder.uri, '.vscode', 'settings.json')
}

const BACKUP_HISTORY_DIR_NAME = '.workbench-color-customization-backup'
const BACKUP_HISTORY_LIMIT = 3
const GENESIS_FILE_PREFIX = 'genesis-'

function getBackupHistoryDirUri(settingsUri: vscode.Uri): vscode.Uri {
  const dirUri = vscode.Uri.joinPath(settingsUri, '..')
  return vscode.Uri.joinPath(dirUri, BACKUP_HISTORY_DIR_NAME)
}

function timestampForFilename(): string {
  return new Date().toISOString().replaceAll(/[.:]/g, '-')
}

/**
 * `getConfiguration().update()` rewrites the whole `colorCustomizations`
 * object as freshly-serialized JSON — any inline comments on keys it
 * touches are gone the moment it runs, every time, not just on the edited
 * key (see CLAUDE.md). This is the one safety net: back up the *entire*
 * settings file exactly once, before this profile's very first live write
 * ever touches it, so there's one reliable "what it looked like before this
 * tool existed" restore point. Lives in the same backup folder as the
 * rolling history below, marked by `GENESIS_FILE_PREFIX` so pruning always
 * skips it — it's the one snapshot that's never deleted.
 */
async function ensureGenesisBackup(
  historyDirUri: vscode.Uri,
  bytes: Uint8Array
): Promise<void> {
  const entries = await vscode.workspace.fs.readDirectory(historyDirUri)
  const hasGenesis = entries.some(([name]): boolean =>
    name.startsWith(GENESIS_FILE_PREFIX)
  )
  if (hasGenesis) {
    return
  }
  const genesisUri = vscode.Uri.joinPath(
    historyDirUri,
    `${GENESIS_FILE_PREFIX}${timestampForFilename()}.json`
  )
  await vscode.workspace.fs.writeFile(genesisUri, bytes)
}

/**
 * A short rolling history on top of the permanent genesis backup, for
 * recovering from the last few saves rather than only the very first one.
 * Capped at `BACKUP_HISTORY_LIMIT` snapshots — oldest ones are pruned on
 * every write, so this stays a lightweight safety net, not a full undo
 * stack (still a deliberately deferred next step, see CLAUDE.md).
 */
async function writeRollingBackup(
  historyDirUri: vscode.Uri,
  bytes: Uint8Array
): Promise<void> {
  const snapshotUri = vscode.Uri.joinPath(
    historyDirUri,
    `${timestampForFilename()}.json`
  )
  await vscode.workspace.fs.writeFile(snapshotUri, bytes)
  const entries = await vscode.workspace.fs.readDirectory(historyDirUri)
  const rollingNames = entries
    .filter(
      ([name, type]): boolean =>
        type === vscode.FileType.File && !name.startsWith(GENESIS_FILE_PREFIX)
    )
    .map(([name]): string => name)
    .sort()
  const excess = rollingNames.length - BACKUP_HISTORY_LIMIT
  for (const name of rollingNames.slice(0, Math.max(excess, 0))) {
    await vscode.workspace.fs.delete(vscode.Uri.joinPath(historyDirUri, name))
  }
}

export async function saveLiveColorData(data: unknown): Promise<void> {
  const settingsUri = getWorkspaceSettingsUri()
  if (settingsUri === undefined) {
    throw new Error('No workspace settings file to save colors into.')
  }
  const historyDirUri = getBackupHistoryDirUri(settingsUri)
  await vscode.workspace.fs.createDirectory(historyDirUri)
  const bytes = await vscode.workspace.fs.readFile(settingsUri)
  await ensureGenesisBackup(historyDirUri, bytes)
  await writeRollingBackup(historyDirUri, bytes)
  await vscode.workspace
    .getConfiguration('workbench')
    .update('colorCustomizations', data, vscode.ConfigurationTarget.Workspace)
}
