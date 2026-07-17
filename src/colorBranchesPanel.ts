import * as vscode from 'vscode'

import {
  extractBranches,
  getBranchLeaves,
  getCommitMode,
  getDataSourceMode,
  loadColorData,
  saveColorData,
  withUpdatedLeafRgb,
} from './colorData.js'
import { isWebviewMessage } from './webviewMessages.js'
import { renderBranchesHtml, renderLeavesHtml } from './webviewRender.js'

const RGB_PATTERN = /^[0-9a-f]{6}$/i

let colorBranchesPanel: vscode.WebviewPanel | undefined
let currentColorSource: unknown

async function handleWebviewMessage(
  context: vscode.ExtensionContext,
  message: unknown
): Promise<void> {
  if (colorBranchesPanel === undefined || !isWebviewMessage(message)) {
    return
  }
  switch (message.command) {
    case 'backClicked': {
      colorBranchesPanel.webview.html = renderBranchesHtml(
        extractBranches(currentColorSource)
      )
      return
    }
    case 'branchClicked': {
      const leaves = getBranchLeaves(currentColorSource, message.branch)
      colorBranchesPanel.webview.html = renderLeavesHtml(
        message.branch,
        leaves,
        getCommitMode()
      )
      return
    }
    case 'leafEdited': {
      // No re-render: the webview already updated its own swatch/input
      // locally, and regenerating the HTML here would blow away the
      // input's focus/cursor mid-typing. Just persist the edit.
      if (!RGB_PATTERN.test(message.rgb)) {
        return
      }
      currentColorSource = withUpdatedLeafRgb(
        currentColorSource,
        message.branch,
        message.key,
        message.rgb
      )
      await saveColorData(context, currentColorSource)
    }
  }
}

export async function showColorBranches(
  context: vscode.ExtensionContext
): Promise<void> {
  try {
    currentColorSource = await loadColorData(context)
    const branches = extractBranches(currentColorSource)
    const panelTitle = `Color Branches (${getDataSourceMode()})`

    if (colorBranchesPanel !== undefined) {
      colorBranchesPanel.title = panelTitle
      colorBranchesPanel.reveal(vscode.ViewColumn.One)
    } else {
      colorBranchesPanel = vscode.window.createWebviewPanel(
        'colorBranches',
        panelTitle,
        vscode.ViewColumn.One,
        { enableScripts: true }
      )
      colorBranchesPanel.onDidDispose((): void => {
        colorBranchesPanel = undefined
      })
      colorBranchesPanel.webview.onDidReceiveMessage(
        (message: unknown): Promise<void> =>
          handleWebviewMessage(context, message)
      )
    }
    colorBranchesPanel.webview.html = renderBranchesHtml(branches)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await vscode.window.showErrorMessage(
      `Failed to load color branches: ${message}`
    )
  }
}
