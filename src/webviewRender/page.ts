import { randomBytes } from 'node:crypto'

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

const NONCE_BYTE_LENGTH = 16

function createNonce(): string {
  return randomBytes(NONCE_BYTE_LENGTH).toString('base64')
}

export function renderPage(
  title: string,
  logoSrc: string,
  cspImageSource: string,
  bodyHtml: string,
  scriptSrcs: string | string[],
  styleSrcs: string | string[]
): string {
  const nonce = createNonce()
  const scripts = (Array.isArray(scriptSrcs) ? scriptSrcs : [scriptSrcs])
    .map((src): string => `<script nonce="${nonce}" src="${src}"></script>`)
    .join('\n')
  // Several nonce'd <link> elements, not one file @import-ing the rest — an
  // @import inside a nonce'd stylesheet has no element of its own to carry
  // a nonce, so style-src-elem below would block it. Multiple <link> tags
  // sharing this same per-render nonce sidestep that entirely, the same way
  // scriptSrcs above already does for multiple scripts.
  const styles = (Array.isArray(styleSrcs) ? styleSrcs : [styleSrcs])
    .map(
      (src): string => `<link rel="stylesheet" nonce="${nonce}" href="${src}">`
    )
    .join('\n')
  // A tiny, self-contained copy of .loading-veil's own covering rules
  // (veil.css) — not the whole rule, just enough to guarantee the veil
  // itself can never be part of the flash it exists to prevent. External
  // <link> stylesheets are fetched as separate webview resources, and
  // that fetch has occasionally been observed to still be in flight for
  // the very first paint or two; an inline <style> has no such fetch to
  // race; it applies as part of parsing this same document. Same
  // .loading-veil selector as veil.css, placed before it in source order,
  // so once the real stylesheet loads it simply wins the tie on every
  // property they share — this block only ever matters for the frames
  // before that. z-index is the one value duplicated as a literal
  // (2147483647) rather than var(--z-index--max) (page.css): that
  // variable is defined by the very stylesheet this block exists to not
  // depend on, so referencing it here would leave the veil's stacking
  // undefined for exactly the window this is trying to close.
  const criticalVeilStyle = `<style nonce="${nonce}">
.loading-veil {
  background-color: var(--vscode-editor-background, oklch(20% 0 0 / 1));
  bottom: 0;
  left: 0;
  position: fixed;
  right: 0;
  top: 0;
  z-index: 2147483647;
}
</style>`
  // body's own data-representation starts at "hex" — representation.js's
  // own activeRepresentation always starts there too (no persistence yet,
  // see its header comment) — so leaf.css's representation-driven
  // .rgb-input width is correct from the very first paint, not just after
  // representation.js's change listener first fires.
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${cspImageSource}; style-src-attr 'unsafe-inline'; style-src-elem 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<title>${escapeHtml(title)}</title>
${criticalVeilStyle}
${styles}
</head>
<body data-representation="hex">
<div id="loading-veil" class="loading-veil" aria-hidden="true"></div>
<div id="cover-page" class="cover-page">
<img class="cover-page-logo" src="${logoSrc}" alt="workbench.colorCustomizations hue-ring logo" />
<p class="cover-page-hint">Click anywhere to continue</p>
</div>
${bodyHtml}
${scripts}
</body>
</html>`
}
