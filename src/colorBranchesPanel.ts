import * as vscode from 'vscode'

import { BASE_BRANCH } from './colorData/branches.js'
import type { ColorRegistry, LeafColor } from './colorData.js'
import {
  extractBranches,
  getBranchLeaves,
  getColorCustomizationsScope,
  getCommitMode,
  getDataSourceMode,
  getImmediateDebounceMs,
  loadColorData,
  loadColorRegistry,
  saveColorData,
  withRemovedLeaf,
  withUpdatedLeafColor,
} from './colorData.js'
import { isWebviewMessage } from './webviewMessages.js'
import { renderBranchesHtml, renderLeavesHtml } from './webviewRender.js'

const HEX_PATTERN = /^[0-9a-f]{8}$/i

let colorBranchesPanel: vscode.WebviewPanel | undefined
let currentColorSource: unknown
let currentColorRegistry: ColorRegistry = {}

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

function getBaseLeaves(registry: ColorRegistry): LeafColor[] {
  const baseMeta =
    Object.entries(registry).find(
      ([branch]): boolean => branch === BASE_BRANCH
    )?.[1] ?? []
  return getBranchLeaves(currentColorSource, BASE_BRANCH, baseMeta)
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

async function handleWebviewMessage(
  context: vscode.ExtensionContext,
  message: unknown
): Promise<void> {
  if (colorBranchesPanel === undefined || !isWebviewMessage(message)) {
    return
  }
  switch (message.command) {
    case 'backClicked': {
      const branchesScriptSrc = getPublicResourceUri(
        context,
        colorBranchesPanel.webview,
        'branchesView.js'
      )
      const leavesScriptSrc = getPublicResourceUri(
        context,
        colorBranchesPanel.webview,
        'leavesView.js'
      )
      const styleSrc = getPublicResourceUri(
        context,
        colorBranchesPanel.webview,
        'page.css'
      )
      colorBranchesPanel.webview.html = renderBranchesHtml(
        extractBranches(currentColorSource, currentColorRegistry),
        getBaseLeaves(currentColorRegistry),
        countLeaves(currentColorRegistry),
        getCommitMode(),
        getImmediateDebounceMs(),
        [branchesScriptSrc, leavesScriptSrc],
        styleSrc,
        getUserOnlyWarning()
      )
      return
    }
    case 'branchClicked': {
      const leaves = getBranchLeaves(
        currentColorSource,
        message.branch,
        currentColorRegistry[message.branch] ?? []
      )
      const scriptSrc = getPublicResourceUri(
        context,
        colorBranchesPanel.webview,
        'leavesView.js'
      )
      const styleSrc = getPublicResourceUri(
        context,
        colorBranchesPanel.webview,
        'page.css'
      )
      colorBranchesPanel.webview.html = renderLeavesHtml(
        message.branch,
        leaves,
        getCommitMode(),
        getImmediateDebounceMs(),
        scriptSrc,
        styleSrc
      )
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
        message.branch,
        message.key,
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
      const updated = withRemovedLeaf(
        currentColorSource,
        message.branch,
        message.key
      )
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
    const branches = extractBranches(currentColorSource, currentColorRegistry)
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
    const branchesScriptSrc = getPublicResourceUri(
      context,
      colorBranchesPanel.webview,
      'branchesView.js'
    )
    const leavesScriptSrc = getPublicResourceUri(
      context,
      colorBranchesPanel.webview,
      'leavesView.js'
    )
    const styleSrc = getPublicResourceUri(
      context,
      colorBranchesPanel.webview,
      'page.css'
    )
    colorBranchesPanel.webview.html = renderBranchesHtml(
      branches,
      getBaseLeaves(currentColorRegistry),
      countLeaves(currentColorRegistry),
      getCommitMode(),
      getImmediateDebounceMs(),
      [branchesScriptSrc, leavesScriptSrc],
      styleSrc,
      getUserOnlyWarning()
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await vscode.window.showErrorMessage(
      `Failed to load color branches: ${message}`
    )
  }
}
