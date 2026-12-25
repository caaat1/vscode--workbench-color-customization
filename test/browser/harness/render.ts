import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import type { Registry } from '@fibber/hwb-workbench/registry'

import type { CommitMode } from '../../../src/colorData/settings.ts'
import { renderColorEditorHtml } from '../../../src/webviewRender.ts'

import { buildFixtureRegistry, buildFixtureSource } from './fixture.ts'
import { GENERATED_DIR, REPO_ROOT } from './paths.ts'

// Same file list/order colorBranchesPanel.ts's renderColorEditor wires up
// for the real webview — plain absolute file:// paths here instead of
// webview.asWebviewUri(), since there's no real vscode-webview host to
// mediate resource loading in a plain browser.
const SCRIPT_FILE_NAMES = [
  'script/branch.js',
  'script/services/representation.js',
  'script/leaf.js',
  'script/veil.js',
  'script/cover.js',
  'script/scroll.js',
  'script/services/menu.js',
  'script/services/search.js',
]

const STYLE_FILE_NAMES = [
  'style/branch.css',
  'style/cover.css',
  'style/leaf.css',
  'style/page.css',
  'style/scroll.css',
  'style/services.css',
  'style/services/menu.css',
  'style/veil.css',
]

// Mirrors src/colorData/settings.ts's own DEFAULT_IMMEDIATE_DEBOUNCE_MS —
// this harness has no reason to diverge from the real default.
const DEFAULT_IMMEDIATE_DEBOUNCE_MS = 300

function publicFileUrl(relativePath: string): string {
  return pathToFileURL(join(REPO_ROOT, 'public', relativePath)).href
}

function countLeaves(registry: Registry): number {
  return registry.reduce(
    (total, [, leaves]): number => total + leaves.length,
    0
  )
}

export interface FixturePageOptions {
  source?: unknown
  registry?: Registry
  commitMode?: CommitMode
  immediateDebounceMs?: number
  warningMessage?: string
  isReadOnly?: boolean
}

/**
 * Renders the real renderColorEditorHtml against a fixture and writes it to
 * test/browser/-generated/<name>.html — a real file on disk (not served
 * over HTTP) so Playwright can page.goto() it directly via file://, with
 * scriptSrcs/styleSrcs pointing straight at the real public/ assets. The
 * `-generated` directory name matches this repo's own scratch convention
 * (see .gitignore/tsconfig.json's `-*` pattern) — gitignored and excluded
 * from tsc without needing a dedicated entry for it.
 */
export async function writeFixturePage(
  name: string,
  options: FixturePageOptions = {}
): Promise<string> {
  const registry = options.registry ?? buildFixtureRegistry()
  const source = options.source ?? buildFixtureSource()
  const html = renderColorEditorHtml(
    source,
    registry,
    countLeaves(registry),
    options.commitMode ?? 'immediate',
    options.immediateDebounceMs ?? DEFAULT_IMMEDIATE_DEBOUNCE_MS,
    publicFileUrl('image/logo/hueRing.svg'),
    'file: data:',
    SCRIPT_FILE_NAMES.map(publicFileUrl),
    STYLE_FILE_NAMES.map(publicFileUrl),
    options.warningMessage,
    options.isReadOnly
  )
  await mkdir(GENERATED_DIR, { recursive: true })
  const filePath = join(GENERATED_DIR, `${name}.html`)
  await writeFile(filePath, html, 'utf8')
  return filePath
}
