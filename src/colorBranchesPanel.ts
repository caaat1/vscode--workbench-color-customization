import * as vscode from 'vscode'

import type { Registry } from '@fibber/hwb-workbench/registry'
import { registry, registryMeta } from '@fibber/hwb-workbench/registry'

import {
  DEFAULT_COLOR_VALUE,
  DEFAULT_VALUE_PATTERN,
  exportColorDataToClipboard,
  findReadOnlyPalette,
  getColorCustomizationsScope,
  getCommitMode,
  getDataSourceMode,
  getImmediateDebounceMs,
  importColorDataFromClipboard,
  loadColorData,
  saveColorData,
  withRemovedLeaf,
  withUpdatedLeafColor,
} from './colorData.js'
import { message as shownText } from './message.js'
import { isWebviewMessage } from './webviewMessage.js'
import { renderColorEditorHtml } from './webviewRender.js'

const HEX_PATTERN = /^[0-9a-f]{8}$/i

// One entry per stylesheet file (paths relative to public/) to link into
// the page — split more of page.css out here later and this is the only
// line that needs to change (see webviewRender/page.ts's renderPage: each
// gets its own nonce'd <link>). Load order doesn't affect the page (see
// page.css's own .letter-group > ul vs .branch-details > ul comment for
// what it would look like if it ever did — none of these seven tie in
// specificity today), so this list is kept alphabetical purely to mirror
// public/style/'s own listing in the Explorer, not because it has to be.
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

let colorBranchesPanel: vscode.WebviewPanel | undefined
let currentColorSource: unknown
let currentPalette: string | undefined
let lastSave: Promise<void> = Promise.resolve()

async function saveAfter(
  earlier: Promise<void>,
  context: vscode.ExtensionContext,
  change: (source: unknown) => unknown
): Promise<void> {
  await Promise.allSettled([earlier])
  const previous = currentColorSource
  const next = change(previous)
  await saveColorData(context, { next, previous })
  currentColorSource = next
}

async function saveChange(
  context: vscode.ExtensionContext,
  change: (source: unknown) => unknown
): Promise<void> {
  lastSave = saveAfter(lastSave, context, change)
  await lastSave
}

function getWarning(): string | undefined {
  return currentPalette === undefined
    ? getUserOnlyWarning()
    : shownText.warning.paletteReadOnly(currentPalette)
}

function getUserOnlyWarning(): string | undefined {
  if (
    getDataSourceMode() === 'live' &&
    getColorCustomizationsScope() === 'userOnly'
  ) {
    return 'workbench.colorCustomizations is currently only set in your User settings. Editing here creates a new Workspace-scope override on top of it rather than changing the original.'
  }
  return undefined
}

function countLeaves(list: Registry): number {
  return list.reduce((total, [, leaves]): number => total + leaves.length, 0)
}

// packageJSON is typed `any` by @types/vscode (it's just whatever
// package.json happens to contain) — read each field defensively rather
// than trusting it, and fall back to the one value guaranteed correct
// regardless (this extension's own hardcoded name).
function getAboutMessage(context: vscode.ExtensionContext): string {
  const packageJSON: unknown = context.extension.packageJSON
  const record =
    typeof packageJSON === 'object' && packageJSON !== null
      ? (packageJSON as Record<string, unknown>)
      : {}
  const name =
    typeof record['name'] === 'string'
      ? record['name']
      : 'workbench-color-customization'
  const version =
    typeof record['version'] === 'string' ? record['version'] : '?'
  const description =
    typeof record['description'] === 'string' ? record['description'] : ''
  const verifiedLine = `\nColor registry last verified: ${registryMeta.lastVerified}`
  return `${name} v${version}${description === '' ? '' : ` — ${description}`}${verifiedLine}`
}

// Every remaining service-footer trigger besides About/Export/Import posts
// one of these — a real implementation isn't built yet, so the handler is
// just this label, shown back as "<label> isn't implemented yet." When one
// of these gains real behavior, pull its command out into its own switch
// case (see 'aboutRequested'/'exportRequested'/'importRequested' below) and
// drop it from this map.
const STUB_FEATURE_LABELS: Record<
  'settingsRequested' | 'helpRequested',
  string
> = {
  helpRequested: 'Help',
  settingsRequested: 'Settings',
}

function getPublicResourceUri(
  context: vscode.ExtensionContext,
  webview: vscode.Webview,
  fileName: string
): string {
  return webview
    .asWebviewUri(vscode.Uri.joinPath(context.extensionUri, 'public', fileName))
    .toString()
}

/**
 * Builds the whole property tree in one shot — every branch expands to its
 * own children inline (see renderColorEditorHtml/getTierContents), so
 * there's no more per-navigation re-render: this runs exactly once per
 * panel open (or command re-invocation), not once per click.
 */
function renderColorEditor(context: vscode.ExtensionContext): void {
  if (colorBranchesPanel === undefined) {
    return
  }
  const webview = colorBranchesPanel.webview
  const branchScriptSrc = getPublicResourceUri(
    context,
    webview,
    'script/branch.js'
  )
  // Loaded before leafScriptSrc — not strictly required (leaf.js only
  // ever reads representation.js's own functions/state from inside event
  // handlers, which only run after every script has finished its own
  // initial, synchronous execution), but keeps the dependency direction
  // obvious rather than relying on that being true.
  const representationScriptSrc = getPublicResourceUri(
    context,
    webview,
    'script/services/representation.js'
  )
  const leafScriptSrc = getPublicResourceUri(context, webview, 'script/leaf.js')
  const veilScriptSrc = getPublicResourceUri(context, webview, 'script/veil.js')
  const coverScriptSrc = getPublicResourceUri(
    context,
    webview,
    'script/cover.js'
  )
  const scrollScriptSrc = getPublicResourceUri(
    context,
    webview,
    'script/scroll.js'
  )
  const menuScriptSrc = getPublicResourceUri(
    context,
    webview,
    'script/services/menu.js'
  )
  const searchScriptSrc = getPublicResourceUri(
    context,
    webview,
    'script/services/search.js'
  )
  const styleSrcs = STYLE_FILE_NAMES.map((name): string =>
    getPublicResourceUri(context, webview, name)
  )
  // Reuses the same public/image/logo/hueRing.svg the panel's own tab
  // iconPath points at (see editWorkbenchColorCustomizations below) — one
  // source image for both, no second copy needed.
  const logoSrc = getPublicResourceUri(
    context,
    webview,
    'image/logo/hueRing.svg'
  )
  webview.html = renderColorEditorHtml(
    currentColorSource,
    registry,
    countLeaves(registry),
    getCommitMode(),
    getImmediateDebounceMs(),
    logoSrc,
    webview.cspSource,
    [
      branchScriptSrc,
      representationScriptSrc,
      leafScriptSrc,
      veilScriptSrc,
      coverScriptSrc,
      scrollScriptSrc,
      menuScriptSrc,
      searchScriptSrc,
    ],
    styleSrcs,
    getWarning(),
    currentPalette !== undefined
  )
}

async function handleWebviewMessage(
  context: vscode.ExtensionContext,
  message: unknown
): Promise<void> {
  if (colorBranchesPanel === undefined || !isWebviewMessage(message)) {
    return
  }
  switch (message.command) {
    case 'leafEdited': {
      // No re-render: the webview already updated its own swatch/input
      // locally, and regenerating the HTML here would blow away the
      // input's focus/cursor mid-typing. Just persist the edit.
      const isDefaultValue = DEFAULT_VALUE_PATTERN.test(message.hex)
      if (!isDefaultValue && !HEX_PATTERN.test(message.hex)) {
        return
      }
      try {
        await saveChange(context, (source): unknown =>
          withUpdatedLeafColor(
            source,
            message.fullKey,
            isDefaultValue ? DEFAULT_COLOR_VALUE : message.hex
          )
        )
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error)
        await vscode.window.showErrorMessage(
          `Failed to save color: ${errorMessage}`
        )
      }
      return
    }
    case 'aboutRequested': {
      await vscode.window.showInformationMessage(getAboutMessage(context))
      return
    }
    case 'exportRequested': {
      await exportColorDataToClipboard(currentColorSource)
      await vscode.window.showInformationMessage(
        'Copied workbench.colorCustomizations to the clipboard.'
      )
      return
    }
    case 'importRequested': {
      // Same no-blind-write caution as leafEdited/leafRemoved: only replace
      // currentColorSource — and only re-render, since unlike a single-leaf
      // edit this can add/remove/change any number of leaves at once, none
      // of which the webview could have already reflected optimistically
      // on its own — once the clipboard's contents are known-good.
      try {
        const imported = await importColorDataFromClipboard()
        await saveChange(context, (): unknown => imported)
        renderColorEditor(context)
        await vscode.window.showInformationMessage(
          'Imported workbench.colorCustomizations from the clipboard.'
        )
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error)
        await vscode.window.showErrorMessage(
          `Failed to import from clipboard: ${errorMessage}`
        )
      }
      return
    }
    case 'settingsRequested':
    case 'helpRequested': {
      const label: string = STUB_FEATURE_LABELS[message.command]
      await vscode.window.showInformationMessage(
        `${label} isn't implemented yet.`
      )
      return
    }
    case 'leafRemoved': {
      // Same no-re-render reasoning as leafEdited above.
      try {
        await saveChange(context, (source): unknown =>
          withRemovedLeaf(source, message.fullKey)
        )
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error)
        await vscode.window.showErrorMessage(
          `Failed to remove color: ${errorMessage}`
        )
      }
    }
  }
}

export async function editWorkbenchColorCustomizations(
  context: vscode.ExtensionContext
): Promise<void> {
  try {
    currentColorSource = await loadColorData(context)
    currentPalette = await findReadOnlyPalette()
    const panelTitle = `workbench.colorCustomizations (${getDataSourceMode()})`

    if (colorBranchesPanel !== undefined) {
      colorBranchesPanel.title = panelTitle
      colorBranchesPanel.reveal(vscode.ViewColumn.One)
    } else {
      colorBranchesPanel = vscode.window.createWebviewPanel(
        'colorBranches',
        panelTitle,
        vscode.ViewColumn.One,
        {
          enableScripts: true,
          localResourceRoots: [
            vscode.Uri.joinPath(context.extensionUri, 'public'),
          ],
        }
      )
      // A full hue ring rendered in its own real colors, not a theme
      // foreground/accent color — it reads the same regardless of color
      // theme, so one icon covers both the light and dark tab-icon slots
      // rather than needing a { light, dark } pair. Lives under public/
      // image/, not color/ (extension-host-only data read via fs —
      // color/registry.json, color/customizations/mock.json — never
      // served to the webview), because this same file also has to be
      // webview-loadable for the cover page's logo (see
      // renderColorEditor's logoSrc).
      // iconPath itself doesn't care which folder — it's a raw Uri read
      // outside the webview sandbox — but keeping one file in one place
      // beats a second copy or a localResourceRoots entry that only one
      // asset needed.
      colorBranchesPanel.iconPath = vscode.Uri.joinPath(
        context.extensionUri,
        'public',
        'image',
        'logo',
        'hueRing.svg'
      )
      colorBranchesPanel.onDidDispose((): void => {
        colorBranchesPanel = undefined
      })
      colorBranchesPanel.webview.onDidReceiveMessage(
        (message: unknown): Promise<void> =>
          handleWebviewMessage(context, message)
      )
    }
    renderColorEditor(context)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await vscode.window.showErrorMessage(
      `Failed to load color branches: ${message}`
    )
  }
}
