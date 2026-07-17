import * as vscode from 'vscode'

export interface LeafColor {
  key: string
  rgb: string
  alpha: string
}

export type DataSourceMode = 'mock' | 'live'
export type CommitMode = 'immediate' | 'onBlurOrEnter'

const HEX_WITH_ALPHA_LENGTH = 9 // '#' + 6 rgb digits + 2 alpha digits
const HEX_WITHOUT_ALPHA_LENGTH = 7 // '#' + 6 rgb digits
const RGB_LENGTH = 6

function splitHex(hex: string): { rgb: string; alpha: string } {
  if (hex.length === HEX_WITH_ALPHA_LENGTH) {
    return {
      rgb: hex.slice(1, 1 + RGB_LENGTH),
      alpha: hex.slice(1 + RGB_LENGTH),
    }
  }
  if (hex.length === HEX_WITHOUT_ALPHA_LENGTH) {
    return { rgb: hex.slice(1), alpha: 'ff' }
  }
  return { rgb: hex.replace('#', ''), alpha: '' }
}

const SAMPLE_FILE_SEGMENTS = ['media', 'colorCustomizations.sample.json']
const JSON_INDENT = 2

/**
 * `workbench-color-customization.dataSource` — deliberately a real setting,
 * not a code-level flag, so it defaults to `'mock'` even in the Extension
 * Development Host (no workspace attached there means no override reaches
 * it, just the package.json schema default). Switch to `'live'` only in a
 * packaged/installed extension — see the profile's "Dev Host config note"
 * for why F5 can't be trusted to verify the live path.
 */
export function getDataSourceMode(): DataSourceMode {
  const value = vscode.workspace
    .getConfiguration('workbench-color-customization')
    .get('dataSource')
  return value === 'live' ? 'live' : 'mock'
}

/**
 * `workbench-color-customization.commitMode` — a mode switch, not a two-way
 * toggle, deliberately: more values (e.g. an explicit save action) may be
 * added later without renaming or restructuring anything, so trying each
 * option while feeling out the UX is cheap rather than a rewrite.
 */
export function getCommitMode(): CommitMode {
  const value = vscode.workspace
    .getConfiguration('workbench-color-customization')
    .get('commitMode')
  return value === 'onBlurOrEnter' ? 'onBlurOrEnter' : 'immediate'
}

async function loadMockColorData(
  context: vscode.ExtensionContext
): Promise<unknown> {
  const sampleUri = vscode.Uri.joinPath(
    context.extensionUri,
    ...SAMPLE_FILE_SEGMENTS
  )
  const bytes = await vscode.workspace.fs.readFile(sampleUri)
  return JSON.parse(Buffer.from(bytes).toString('utf8'))
}

async function saveMockColorData(
  context: vscode.ExtensionContext,
  data: unknown
): Promise<void> {
  const sampleUri = vscode.Uri.joinPath(
    context.extensionUri,
    ...SAMPLE_FILE_SEGMENTS
  )
  const json = JSON.stringify(data, undefined, JSON_INDENT)
  await vscode.workspace.fs.writeFile(
    sampleUri,
    Buffer.from(`${json}\n`, 'utf8')
  )
}

function loadLiveColorData(): unknown {
  return vscode.workspace
    .getConfiguration('workbench')
    .get('colorCustomizations')
}

const BACKUP_FILE_NAME = 'settings.json.bak'

function getWorkspaceSettingsUris():
  { settings: vscode.Uri; backup: vscode.Uri } | undefined {
  const folder = vscode.workspace.workspaceFolders?.[0]
  if (folder === undefined) {
    return undefined
  }
  return {
    settings: vscode.Uri.joinPath(folder.uri, '.vscode', 'settings.json'),
    backup: vscode.Uri.joinPath(folder.uri, '.vscode', BACKUP_FILE_NAME),
  }
}

async function fileExists(uri: vscode.Uri): Promise<boolean> {
  try {
    await vscode.workspace.fs.stat(uri)
    return true
  } catch {
    return false
  }
}

/**
 * `getConfiguration().update()` rewrites the whole `colorCustomizations`
 * object as freshly-serialized JSON — any inline comments on keys it
 * touches are gone the moment it runs, every time, not just on the edited
 * key (see CLAUDE.md). This is the one safety net: back up the *entire*
 * settings.json exactly once, before this profile's very first live write
 * ever touches it, so there's one reliable "what it looked like before this
 * tool existed" restore point. Silent and automatic — no per-edit prompt,
 * since that would be unusable in `immediate` commit mode.
 */
async function ensureSettingsBackup(): Promise<void> {
  const uris = getWorkspaceSettingsUris()
  if (uris === undefined || (await fileExists(uris.backup))) {
    return
  }
  const bytes = await vscode.workspace.fs.readFile(uris.settings)
  await vscode.workspace.fs.writeFile(uris.backup, bytes)
}

async function saveLiveColorData(data: unknown): Promise<void> {
  await ensureSettingsBackup()
  await vscode.workspace
    .getConfiguration('workbench')
    .update('colorCustomizations', data, vscode.ConfigurationTarget.Workspace)
}

/**
 * Real `workbench.colorCustomizations` is a flat object keyed by
 * `"<branch>.<leaf>"` (e.g. `"statusBar.background"`) — the sample file
 * mirrors that shape exactly, so branches/leaves below are derived by
 * splitting each key on its first `.` regardless of which source loaded it.
 */
export async function loadColorData(
  context: vscode.ExtensionContext
): Promise<unknown> {
  return getDataSourceMode() === 'live'
    ? loadLiveColorData()
    : await loadMockColorData(context)
}

export async function saveColorData(
  context: vscode.ExtensionContext,
  data: unknown
): Promise<void> {
  if (getDataSourceMode() === 'live') {
    await saveLiveColorData(data)
  } else {
    await saveMockColorData(context, data)
  }
}

export function extractBranches(source: unknown): string[] {
  if (typeof source !== 'object' || source === null) {
    return []
  }
  const branches = new Set(
    Object.keys(source).map((key): string => {
      const dotIndex = key.indexOf('.')
      return dotIndex === -1 ? key : key.slice(0, dotIndex)
    })
  )
  return [...branches].sort()
}

export function getBranchLeaves(source: unknown, branch: string): LeafColor[] {
  if (typeof source !== 'object' || source === null) {
    return []
  }
  const record = source as Record<string, unknown>
  const prefix = `${branch}.`
  return Object.entries(record)
    .filter(
      (pair): pair is [string, string] =>
        pair[0].startsWith(prefix) && typeof pair[1] === 'string'
    )
    .map(([key, hex]): LeafColor => ({
      key: key.slice(prefix.length),
      ...splitHex(hex),
    }))
}

export function withUpdatedLeafRgb(
  source: unknown,
  branch: string,
  key: string,
  rgb: string
): unknown {
  if (typeof source !== 'object' || source === null) {
    return source
  }
  const record = source as Record<string, unknown>
  const fullKey = `${branch}.${key}`
  const updatedEntries = Object.entries(record).map(
    ([entryKey, hex]): [string, unknown] => {
      if (entryKey !== fullKey || typeof hex !== 'string') {
        return [entryKey, hex]
      }
      const { alpha } = splitHex(hex)
      return [entryKey, `#${rgb}${alpha}`]
    }
  )
  return Object.fromEntries(updatedEntries)
}
