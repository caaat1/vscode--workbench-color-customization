import * as vscode from 'vscode'

export interface LeafColor {
  key: string
  rgb: string
  alpha: string
  isSet: boolean
}

/**
 * Branch -> known leaf keys for that branch, independent of what's actually
 * set anywhere. There's no runtime API to enumerate VS Code's real color
 * IDs (`ColorRegistry` is internal, not exposed to extensions), so this is
 * a bundled, hand-maintained snapshot — accepted drift, re-synced by hand,
 * same as the comment-loss limitation documented in CLAUDE.md. Currently a
 * small mockup covering a handful of branches, not the full color set.
 */
export type ColorRegistry = Record<string, string[]>

export type DataSourceMode = 'mock' | 'live'
export type CommitMode = 'immediate' | 'onBlurOrEnter'

const HEX_WITH_ALPHA_LENGTH = 9 // '#' + 6 rgb digits + 2 alpha digits
const HEX_WITHOUT_ALPHA_LENGTH = 7 // '#' + 6 rgb digits
const HEX_SHORTHAND_WITH_ALPHA_LENGTH = 5 // '#' + 3 rgb digits + 1 alpha digit
const HEX_SHORTHAND_WITHOUT_ALPHA_LENGTH = 4 // '#' + 3 rgb digits
const RGB_LENGTH = 6
const RGB_SHORTHAND_LENGTH = 3
const SHORTHAND_DIGIT_REPEAT = 2 // each shorthand digit expands to two identical hex digits

// CSS-style shorthand expansion: each digit stands for itself twice, e.g.
// 'f' -> 'ff', so '#abc' means the same color as '#aabbcc'.
function expandShorthandDigits(digits: string): string {
  return [...digits]
    .map((digit): string => digit.repeat(SHORTHAND_DIGIT_REPEAT))
    .join('')
}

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
  if (hex.length === HEX_SHORTHAND_WITH_ALPHA_LENGTH) {
    return {
      rgb: expandShorthandDigits(hex.slice(1, 1 + RGB_SHORTHAND_LENGTH)),
      alpha: expandShorthandDigits(hex.slice(1 + RGB_SHORTHAND_LENGTH)),
    }
  }
  if (hex.length === HEX_SHORTHAND_WITHOUT_ALPHA_LENGTH) {
    return { rgb: expandShorthandDigits(hex.slice(1)), alpha: 'ff' }
  }
  return { rgb: hex.replace('#', ''), alpha: '' }
}

const SAMPLE_FILE_SEGMENTS = ['media', 'colorCustomizations.sample.json']
const REGISTRY_FILE_SEGMENTS = ['media', 'colorRegistry.sample.json']
const JSON_INDENT = 2

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((item): boolean => typeof item === 'string')
  )
}

export async function loadColorRegistry(
  context: vscode.ExtensionContext
): Promise<ColorRegistry> {
  const registryUri = vscode.Uri.joinPath(
    context.extensionUri,
    ...REGISTRY_FILE_SEGMENTS
  )
  const bytes = await vscode.workspace.fs.readFile(registryUri)
  const parsed: unknown = JSON.parse(Buffer.from(bytes).toString('utf8'))
  if (typeof parsed !== 'object' || parsed === null) {
    return {}
  }
  return Object.fromEntries(
    Object.entries(parsed).filter((pair): pair is [string, string[]] =>
      isStringArray(pair[1])
    )
  )
}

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

async function saveLiveColorData(data: unknown): Promise<void> {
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

export type ColorCustomizationsScope = 'unset' | 'userOnly' | 'workspace'

/**
 * `inspect()` reports which scope(s) currently hold an explicit value,
 * independent of any guessing about file paths. Used to warn when the only
 * existing value lives at User scope: writing at Workspace scope in that
 * case wouldn't edit the original, it would silently create a shadowing
 * override on top of it.
 */
export function getColorCustomizationsScope(): ColorCustomizationsScope {
  const inspected = vscode.workspace
    .getConfiguration('workbench')
    .inspect('colorCustomizations')
  if (
    inspected?.workspaceValue !== undefined ||
    inspected?.workspaceFolderValue !== undefined
  ) {
    return 'workspace'
  }
  return inspected?.globalValue === undefined ? 'unset' : 'userOnly'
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

export interface BranchSummary {
  branch: string
  isSet: boolean
}

function branchOf(key: string): string {
  const dotIndex = key.indexOf('.')
  return dotIndex === -1 ? key : key.slice(0, dotIndex)
}

export function extractBranches(
  source: unknown,
  registry: ColorRegistry = {}
): BranchSummary[] {
  const record =
    typeof source === 'object' && source !== null
      ? (source as Record<string, unknown>)
      : {}
  const setBranches = new Set(
    Object.entries(record)
      .filter((pair): pair is [string, string] => typeof pair[1] === 'string')
      .map(([key]): string => branchOf(key))
  )
  const allBranches = new Set([
    ...Object.keys(record).map(branchOf),
    ...Object.keys(registry),
  ])
  return [...allBranches].sort().map((branch): BranchSummary => ({
    branch,
    isSet: setBranches.has(branch),
  }))
}

export function getBranchLeaves(
  source: unknown,
  branch: string,
  registryLeafKeys: string[] = []
): LeafColor[] {
  const record =
    typeof source === 'object' && source !== null
      ? (source as Record<string, unknown>)
      : {}
  const prefix = `${branch}.`
  const setValues = new Map(
    Object.entries(record)
      .filter(
        (pair): pair is [string, string] =>
          pair[0].startsWith(prefix) && typeof pair[1] === 'string'
      )
      .map(([key, hex]): [string, string] => [key.slice(prefix.length), hex])
  )
  const allKeys = new Set([...setValues.keys(), ...registryLeafKeys])
  return [...allKeys].sort().map((key): LeafColor => {
    const hex = setValues.get(key)
    return hex === undefined
      ? { key, rgb: '', alpha: '', isSet: false }
      : { key, isSet: true, ...splitHex(hex) }
  })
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
