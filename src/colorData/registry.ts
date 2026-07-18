import * as vscode from 'vscode'

/**
 * Branch -> known leaf keys for that branch, independent of what's actually
 * set anywhere. There's no runtime API to enumerate VS Code's real color
 * IDs (`ColorRegistry` is internal, not exposed to extensions), so this is
 * a bundled, hand-maintained snapshot — accepted drift, re-synced by hand,
 * same as the comment-loss limitation documented in CLAUDE.md. Currently a
 * small mockup covering a handful of branches, not the full color set.
 */
export type ColorRegistry = Record<string, string[]>

const REGISTRY_FILE_SEGMENTS = ['media', 'colorRegistry.sample.json']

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
