import * as vscode from 'vscode'

import type { ColorRegistry } from './colorData.js'
import {
  getColorCustomizationsScope,
  getCommitMode,
  getDataSourceMode,
  getImmediateDebounceMs,
  getTierContents,
  loadColorData,
  loadColorRegistry,
  saveColorData,
  withRemovedLeaf,
  withUpdatedLeafColor,
} from './colorData.js'
import { isWebviewMessage } from './webviewMessages.js'
import { renderTierHtml } from './webviewRender.js'

const HEX_PATTERN = /^[0-9a-f]{8}$/i

// One entry per stylesheet file to link into the page — split page.css into
// more files here later and this is the only line that needs to change (see
// webviewRender/page.ts's renderPage: each gets its own nonce'd <link>).
const STYLE_FILE_NAMES = ['page.css']

let colorBranchesPanel: vscode.WebviewPanel | undefined
let currentColorSource: unknown
let currentColorRegistry: ColorRegistry = {}
let currentPath: string[] = []

function getUserOnlyWarning(): string | undefined {
  if (
    getDataSourceMode() === 'live' &&
    getColorCustomizationsScope() === 'userOnly'
  ) {
    return 'workbench.colorCustomizations is currently only set in your User settings. Editing here creates a new Workspace-scope override on top of it rather than changing the original.'
  }
  return undefined
}

function countLeaves(registry: ColorRegistry): number {
  return Object.values(registry).reduce(
    (total, leaves): number => total + leaves.length,
    0
  )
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
 * Every tier can mix branch buttons and inline leaf rows (see
 * getTierContents), so both view scripts are always loaded together
 * regardless of how deep currentPath is — there's no longer a "root page"
 * vs "leaves page" script split.
 */
function renderCurrentTier(context: vscode.ExtensionContext): void {
  if (colorBranchesPanel === undefined) {
    return
  }
  const webview = colorBranchesPanel.webview
  const branchesScriptSrc = getPublicResourceUri(
    context,
    webview,
    'branchesView.js'
  )
  const leavesScriptSrc = getPublicResourceUri(
    context,
    webview,
    'leavesView.js'
  )
  const veilScriptSrc = getPublicResourceUri(context, webview, 'veil.js')
  const styleSrcs = STYLE_FILE_NAMES.map((name): string =>
    getPublicResourceUri(context, webview, name)
  )
  const { branches, leaves } = getTierContents(
    currentColorSource,
    currentColorRegistry,
    currentPath
  )
  webview.html = renderTierHtml(
    currentPath,
    branches,
    leaves,
    countLeaves(currentColorRegistry),
    getCommitMode(),
    getImmediateDebounceMs(),
    [branchesScriptSrc, leavesScriptSrc, veilScriptSrc],
    styleSrcs,
    currentPath.length === 0 ? getUserOnlyWarning() : undefined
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
    case 'backClicked': {
      currentPath = currentPath.slice(0, -1)
      renderCurrentTier(context)
      return
    }
    case 'nodeClicked': {
      currentPath = [...currentPath, message.segment]
      renderCurrentTier(context)
      return
    }
    case 'leafEdited': {
      // No re-render: the webview already updated its own swatch/input
      // locally, and regenerating the HTML here would blow away the
      // input's focus/cursor mid-typing. Just persist the edit.
      if (!HEX_PATTERN.test(message.hex)) {
        return
      }
      const updated = withUpdatedLeafColor(
        currentColorSource,
        message.fullKey,
        message.hex
      )
      try {
        await saveColorData(context, updated)
        currentColorSource = updated
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error)
        await vscode.window.showErrorMessage(
          `Failed to save color: ${errorMessage}`
        )
      }
      return
    }
    case 'leafRemoved': {
      // Same no-re-render reasoning as leafEdited above.
      const updated = withRemovedLeaf(currentColorSource, message.fullKey)
      try {
        await saveColorData(context, updated)
        currentColorSource = updated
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

export async function showColorBranches(
  context: vscode.ExtensionContext
): Promise<void> {
  try {
    currentColorSource = await loadColorData(context)
    currentColorRegistry = await loadColorRegistry(context)
    currentPath = []
    const panelTitle = `Color Branches (${getDataSourceMode()})`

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
      colorBranchesPanel.onDidDispose((): void => {
        colorBranchesPanel = undefined
      })
      colorBranchesPanel.webview.onDidReceiveMessage(
        (message: unknown): Promise<void> =>
          handleWebviewMessage(context, message)
      )
    }
    renderCurrentTier(context)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await vscode.window.showErrorMessage(
      `Failed to load color branches: ${message}`
    )
  }
}
