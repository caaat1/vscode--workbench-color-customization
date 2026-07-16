import { randomBytes } from 'node:crypto'
import * as vscode from 'vscode'

interface BranchClickedMessage {
  command: 'branchClicked'
  branch: string
}

interface BackClickedMessage {
  command: 'backClicked'
}

type WebviewMessage = BranchClickedMessage | BackClickedMessage

let colorBranchesPanel: vscode.WebviewPanel | undefined
let currentColorSource: unknown

function extractBranches(source: unknown): string[] {
  if (typeof source !== 'object' || source === null) {
    return []
  }
  return Object.keys(source).sort()
}

function getBranchLeaves(source: unknown, branch: string): [string, string][] {
  if (typeof source !== 'object' || source === null) {
    return []
  }
  const record = source as Record<string, unknown>
  const entry = Object.entries(record).find(([key]): boolean => key === branch)
  if (entry === undefined) {
    return []
  }
  const [, leaves] = entry
  if (typeof leaves !== 'object' || leaves === null) {
    return []
  }
  const leafRecord = leaves as Record<string, unknown>
  return Object.entries(leafRecord).filter(
    (pair): pair is [string, string] => typeof pair[1] === 'string'
  )
}

function isWebviewMessage(value: unknown): value is WebviewMessage {
  if (typeof value !== 'object' || value === null || !('command' in value)) {
    return false
  }
  if (value.command === 'backClicked') {
    return true
  }
  return (
    value.command === 'branchClicked' &&
    'branch' in value &&
    typeof value.branch === 'string'
  )
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

const NONCE_BYTE_LENGTH = 16

function createNonce(): string {
  return randomBytes(NONCE_BYTE_LENGTH).toString('base64')
}

function renderPage(
  title: string,
  bodyHtml: string,
  scriptBody: string
): string {
  const nonce = createNonce()
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: var(--vscode-font-family); color: var(--vscode-foreground); padding: 0 1rem; }
  ul { list-style: none; padding: 0; }
  li { padding: 0.25rem 0; border-bottom: 1px solid var(--vscode-widget-border, #3c3c3c); }
  .clickable { cursor: pointer; }
  .clickable:hover, .clickable:focus { color: var(--vscode-textLink-activeForeground); outline: none; }
  .swatch { display: inline-block; width: 14px; height: 14px; border-radius: 2px; border: 1px solid var(--vscode-widget-border, #3c3c3c); vertical-align: middle; margin-right: 0.5rem; }
</style>
</head>
<body>
${bodyHtml}
<script nonce="${nonce}">
${scriptBody}
</script>
</body>
</html>`
}

function renderBranchesHtml(branches: string[]): string {
  const items = branches
    .map((branch): string => {
      const escaped = escapeHtml(branch)
      return `<li class="clickable branch" data-branch="${escaped}" tabindex="0" role="button">${escaped}</li>`
    })
    .join('\n')
  const body = `<h2>Color Branches</h2>\n<ul>\n${items}\n</ul>`
  const script = `
  const vscode = acquireVsCodeApi();
  document.querySelectorAll('.branch').forEach((element) => {
    const handleActivate = () => {
      vscode.postMessage({ command: 'branchClicked', branch: element.dataset.branch });
    };
    element.addEventListener('click', handleActivate);
    element.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        handleActivate();
      }
    });
  });`
  return renderPage('Color Branches', body, script)
}

function renderLeavesHtml(branch: string, leaves: [string, string][]): string {
  const rows = leaves
    .map(([key, hex]): string => {
      const escapedKey = escapeHtml(key)
      const escapedHex = escapeHtml(hex)
      return `<li><span class="swatch" style="background-color: ${escapedHex};"></span>${escapedKey}: <code>${escapedHex}</code></li>`
    })
    .join('\n')
  const body = `<div id="back" class="clickable" tabindex="0" role="button">&larr; Back</div>\n<h2>${escapeHtml(branch)}</h2>\n<ul>\n${rows}\n</ul>`
  const script = `
  const vscode = acquireVsCodeApi();
  const back = document.getElementById('back');
  const goBack = () => vscode.postMessage({ command: 'backClicked' });
  back.addEventListener('click', goBack);
  back.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      goBack();
    }
  });`
  return renderPage(branch, body, script)
}

function handleWebviewMessage(message: unknown): void {
  if (colorBranchesPanel === undefined || !isWebviewMessage(message)) {
    return
  }
  if (message.command === 'backClicked') {
    colorBranchesPanel.webview.html = renderBranchesHtml(
      extractBranches(currentColorSource)
    )
    return
  }
  const leaves = getBranchLeaves(currentColorSource, message.branch)
  colorBranchesPanel.webview.html = renderLeavesHtml(message.branch, leaves)
}

async function showColorBranches(
  context: vscode.ExtensionContext
): Promise<void> {
  try {
    const sampleUri = vscode.Uri.joinPath(
      context.extensionUri,
      'media',
      'colorCustomizations.sample.json'
    )
    const bytes = await vscode.workspace.fs.readFile(sampleUri)
    currentColorSource = JSON.parse(Buffer.from(bytes).toString('utf8'))
    const branches = extractBranches(currentColorSource)

    if (colorBranchesPanel !== undefined) {
      colorBranchesPanel.reveal(vscode.ViewColumn.One)
    } else {
      colorBranchesPanel = vscode.window.createWebviewPanel(
        'colorBranches',
        'Color Branches',
        vscode.ViewColumn.One,
        { enableScripts: true }
      )
      colorBranchesPanel.onDidDispose((): void => {
        colorBranchesPanel = undefined
      })
      colorBranchesPanel.webview.onDidReceiveMessage(handleWebviewMessage)
    }
    colorBranchesPanel.webview.html = renderBranchesHtml(branches)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await vscode.window.showErrorMessage(
      `Failed to load color branches: ${message}`
    )
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const helloWorld = vscode.commands.registerCommand(
    'workbench-color-customization.helloWorld',
    (): void => {
      vscode.window.showInformationMessage(
        'Hello from workbench-color-customization!'
      )
    }
  )
  context.subscriptions.push(helloWorld)

  const showBranches = vscode.commands.registerCommand(
    'workbench-color-customization.showColorBranches',
    async (): Promise<void> => {
      await showColorBranches(context)
    }
  )
  context.subscriptions.push(showBranches)
}

export function deactivate(): void {}
