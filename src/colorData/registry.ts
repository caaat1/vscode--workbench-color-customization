import * as vscode from 'vscode'

/**
 * One leaf's known metadata, mined from VS Code's own registerColor() calls
 * (id, description, needsTransparency, deprecationMessage) — see
 * tool/sync-registry-probe.js's sibling mining script (not part of the
 * bundle) for how media/colorRegistry.json itself gets populated.
 * `needsTransparency` mirrors VS Code's own flag: true means this color's
 * value is *expected* to carry real alpha (e.g. an overview-ruler marker
 * that would obscure content if fully opaque) — not "alpha unsupported".
 * `defaultAlpha` is VS Code's own shipped alpha byte (2 hex digits) for a
 * `needsTransparency` leaf, mined where the registerColor() default was a
 * literal hex rather than a runtime color-transform call; absent whenever
 * that default couldn't be statically resolved, not whenever it's missing.
 */
export interface LeafMeta {
  name: string
  defaultAlpha?: string
  description?: string
  needsTransparency?: boolean
  deprecationMessage?: string
}

/**
 * Branch -> known leaves for that branch, independent of what's actually
 * set anywhere. There's no runtime API to enumerate VS Code's real color
 * IDs (`ColorRegistry` is internal, not exposed to extensions), so this is
 * a bundled, hand-maintained snapshot — accepted drift, re-synced by hand,
 * same as the comment-loss limitation documented in CLAUDE.md.
 */
export type ColorRegistry = Record<string, LeafMeta[]>

const REGISTRY_FILE_SEGMENTS = ['media', 'colorRegistry.json']
const REGISTRY_META_FILE_SEGMENTS = ['media', 'colorRegistry.meta.json']

/**
 * Ships alongside colorRegistry.json — `lastVerified` is stamped by
 * `npm run registry:verify` (tool/verify-registry.mjs) only on a fully
 * clean pass (0 stale, 0 missing, 0 metadata mismatches), so it always
 * reflects the last *confirmed* date rather than a run known to have
 * drift. Absent entirely until the first such clean pass ships one.
 */
export interface ColorRegistryMeta {
  lastVerified?: string
}

function isLeafMeta(value: unknown): value is LeafMeta {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof value.name === 'string'
  )
}

function isLeafMetaArray(value: unknown): value is LeafMeta[] {
  return Array.isArray(value) && value.every(isLeafMeta)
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
    Object.entries(parsed).filter((pair): pair is [string, LeafMeta[]] =>
      isLeafMetaArray(pair[1])
    )
  )
}

function isColorRegistryMeta(value: unknown): value is ColorRegistryMeta {
  return (
    typeof value === 'object' &&
    value !== null &&
    (!('lastVerified' in value) || typeof value.lastVerified === 'string')
  )
}

/**
 * Never throws — the meta file may not exist yet (no clean registry:verify
 * pass has shipped one), so any read/parse failure just yields `{}`,
 * which the About message treats as "no date to show" rather than an error.
 */
export async function loadColorRegistryMeta(
  context: vscode.ExtensionContext
): Promise<ColorRegistryMeta> {
  const metaUri = vscode.Uri.joinPath(
    context.extensionUri,
    ...REGISTRY_META_FILE_SEGMENTS
  )
  try {
    const bytes = await vscode.workspace.fs.readFile(metaUri)
    const parsed: unknown = JSON.parse(Buffer.from(bytes).toString('utf8'))
    return isColorRegistryMeta(parsed) ? parsed : {}
  } catch {
    return {}
  }
}
