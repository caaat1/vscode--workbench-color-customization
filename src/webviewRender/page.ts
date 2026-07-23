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
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${cspImageSource}; style-src-attr 'unsafe-inline'; style-src-elem 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<title>${escapeHtml(title)}</title>
${styles}
</head>
<body>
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
