import * as vscode from 'vscode'

export interface LeafColor {
  key: string
  rgb: string
  alpha: string
}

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
 * Real `workbench.colorCustomizations` is a flat object keyed by
 * `"<branch>.<leaf>"` (e.g. `"statusBar.background"`) — the sample file
 * mirrors that shape, so branches/leaves below are derived by splitting each
 * key on its first `.`.
 *
 * Deliberately file-based, not `vscode.workspace.getConfiguration`: the
 * Extension Development Host has proven unreliable at attaching live
 * workspace configuration when the project folder is already open in
 * another window (see the profile's "Dev Host config note"). File I/O has
 * no such dependency and Just Works under F5. Swapping this for the real
 * setting is a deliberate later step, verified by running the extension for
 * real rather than through the Dev Host.
 */
export async function loadColorData(
  context: vscode.ExtensionContext
): Promise<unknown> {
  const sampleUri = vscode.Uri.joinPath(
    context.extensionUri,
    ...SAMPLE_FILE_SEGMENTS
  )
  const bytes = await vscode.workspace.fs.readFile(sampleUri)
  return JSON.parse(Buffer.from(bytes).toString('utf8'))
}

export async function saveColorData(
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
