import { randomBytes } from 'node:crypto'

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

const NONCE_BYTE_LENGTH = 16

function createNonce(): string {
  return randomBytes(NONCE_BYTE_LENGTH).toString('base64')
}

export function renderPage(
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
  .sliders { display: none; margin-left: 0.5rem; gap: 0.5rem; }
  li:focus-within .sliders { display: inline-flex; }
  .sliders label { display: inline-flex; align-items: center; gap: 0.2rem; font-size: 0.75rem; color: var(--vscode-descriptionForeground, #999); }
  .channel-slider { width: 4rem; accent-color: var(--vscode-button-background, #0e639c); }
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
