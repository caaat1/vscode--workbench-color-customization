import { randomBytes } from 'node:crypto'

import type { BranchSummary, CommitMode, LeafColor } from './colorData.js'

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
  scriptSrc: string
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
  .rgb-input { font-family: var(--vscode-editor-font-family, monospace); width: 4.5rem; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border, transparent); border-radius: 2px; padding: 0.1rem 0.3rem; text-transform: lowercase; }
  .rgb-input.invalid { border-color: var(--vscode-inputValidation-errorBorder, #f14c4c); }
  .rgb-input.shake { animation: rgbInputShake 0.3s; }
  .warning { border: 1px solid var(--vscode-inputValidation-warningBorder, #cca700); background: var(--vscode-inputValidation-warningBackground, transparent); padding: 0.5rem 0.75rem; border-radius: 2px; }
  li.unset { opacity: 0.5; }
  @keyframes rgbInputShake {
    10%, 90% { transform: translateX(-1px); }
    20%, 80% { transform: translateX(2px); }
    30%, 50%, 70% { transform: translateX(-3px); }
    40%, 60% { transform: translateX(3px); }
  }
</style>
</head>
<body>
${bodyHtml}
<script nonce="${nonce}" src="${scriptSrc}"></script>
</body>
</html>`
}

export function renderBranchesHtml(
  branches: BranchSummary[],
  scriptSrc: string,
  warningMessage?: string
): string {
  const warningHtml =
    warningMessage === undefined
      ? ''
      : `<p class="warning">${escapeHtml(warningMessage)}</p>\n`
  const body =
    branches.length === 0
      ? `${warningHtml}<h2>Color Branches</h2>\n<p>No <code>workbench.colorCustomizations</code> found in the current configuration.</p>`
      : `${warningHtml}<h2>Color Branches</h2>\n<ul>\n${branches
          .map(({ branch, isSet }): string => {
            const escaped = escapeHtml(branch)
            const liClass = isSet
              ? 'clickable branch'
              : 'clickable branch unset'
            return `<li class="${liClass}" data-branch="${escaped}" tabindex="0" role="button">${escaped}</li>`
          })
          .join('\n')}\n</ul>`
  return renderPage('Color Branches', body, scriptSrc)
}

function describeCommitMode(commitMode: CommitMode): string {
  return commitMode === 'onBlurOrEnter'
    ? 'saves on blur or Enter'
    : 'saves immediately on every keystroke'
}

export function renderLeavesHtml(
  branch: string,
  leaves: LeafColor[],
  commitMode: CommitMode,
  scriptSrc: string
): string {
  const escapedBranch = escapeHtml(branch)
  const rows = leaves
    .map((leaf): string => {
      const escapedKey = escapeHtml(leaf.key)
      const escapedRgb = escapeHtml(leaf.rgb)
      const escapedAlpha = escapeHtml(leaf.alpha)
      const liClass = leaf.isSet ? '' : ' class="unset"'
      const swatchStyle = leaf.isSet
        ? ` style="background-color: #${escapedRgb}${escapedAlpha};"`
        : ''
      return `<li${liClass}>
  <span class="swatch"${swatchStyle}></span>${escapedKey}:
  <input type="text" class="rgb-input" data-branch="${escapedBranch}" data-key="${escapedKey}" data-alpha="${escapedAlpha}" value="${escapedRgb}" maxlength="6" spellcheck="false" />
</li>`
    })
    .join('\n')
  const body = `<div id="leaves-view" data-commit-mode="${escapeHtml(commitMode)}">
<div id="back" class="clickable" tabindex="0" role="button">&larr; Back</div>
<h2>${escapedBranch}</h2>
<p><code>commitMode: ${escapeHtml(commitMode)}</code> — ${describeCommitMode(commitMode)}</p>
<ul>
${rows}
</ul>
</div>`
  return renderPage(branch, body, scriptSrc)
}
