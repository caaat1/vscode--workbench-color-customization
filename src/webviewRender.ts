import { randomBytes } from 'node:crypto'

import type { CommitMode, LeafColor } from './colorData.js'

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
  .rgb-input { font-family: var(--vscode-editor-font-family, monospace); width: 4.5rem; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border, transparent); border-radius: 2px; padding: 0.1rem 0.3rem; text-transform: lowercase; }
  .rgb-input.invalid { border-color: var(--vscode-inputValidation-errorBorder, #f14c4c); }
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

export function renderBranchesHtml(branches: string[]): string {
  const body =
    branches.length === 0
      ? `<h2>Color Branches</h2>\n<p>No <code>workbench.colorCustomizations</code> found in the current configuration.</p>`
      : `<h2>Color Branches</h2>\n<ul>\n${branches
          .map((branch): string => {
            const escaped = escapeHtml(branch)
            return `<li class="clickable branch" data-branch="${escaped}" tabindex="0" role="button">${escaped}</li>`
          })
          .join('\n')}\n</ul>`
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

function describeCommitMode(commitMode: CommitMode): string {
  return commitMode === 'onBlurOrEnter'
    ? 'saves on blur or Enter'
    : 'saves immediately on every keystroke'
}

/** The wiring that differs by mode; `commit`/`updatePreview` are shared. */
function commitWiring(commitMode: CommitMode): string {
  if (commitMode === 'onBlurOrEnter') {
    return `
    input.addEventListener('input', updatePreview);
    input.addEventListener('change', commit);
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        commit();
      }
    });`
  }
  return `
    input.addEventListener('input', commit);`
}

export function renderLeavesHtml(
  branch: string,
  leaves: LeafColor[],
  commitMode: CommitMode
): string {
  const escapedBranch = escapeHtml(branch)
  const rows = leaves
    .map((leaf): string => {
      const escapedKey = escapeHtml(leaf.key)
      const escapedRgb = escapeHtml(leaf.rgb)
      const escapedAlpha = escapeHtml(leaf.alpha)
      return `<li>
  <span class="swatch" style="background-color: #${escapedRgb}${escapedAlpha};"></span>${escapedKey}:
  <input type="text" class="rgb-input" data-branch="${escapedBranch}" data-key="${escapedKey}" data-alpha="${escapedAlpha}" value="${escapedRgb}" maxlength="6" spellcheck="false" />
</li>`
    })
    .join('\n')
  const body = `<div id="back" class="clickable" tabindex="0" role="button">&larr; Back</div>\n<h2>${escapedBranch}</h2>\n<p><code>commitMode: ${escapeHtml(commitMode)}</code> — ${describeCommitMode(commitMode)}</p>\n<ul>\n${rows}\n</ul>`
  const script = `
  const vscode = acquireVsCodeApi();
  const back = document.getElementById('back');
  const goBack = () => vscode.postMessage({ command: 'backClicked' });
  back.addEventListener('click', goBack);
  back.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      goBack();
    }
  });
  const hexPattern = /^[0-9a-fA-F]{6}$/;
  document.querySelectorAll('.rgb-input').forEach((input) => {
    const updatePreview = () => {
      const valid = hexPattern.test(input.value);
      input.classList.toggle('invalid', !valid);
      if (!valid) {
        return false;
      }
      const li = input.closest('li');
      const swatch = li ? li.querySelector('.swatch') : null;
      if (swatch) {
        swatch.style.backgroundColor = '#' + input.value + input.dataset.alpha;
      }
      return true;
    };
    const commit = () => {
      if (!updatePreview()) {
        return;
      }
      vscode.postMessage({
        command: 'leafEdited',
        branch: input.dataset.branch,
        key: input.dataset.key,
        rgb: input.value,
      });
    };
    ${commitWiring(commitMode)}
  });`
  return renderPage(branch, body, script)
}
