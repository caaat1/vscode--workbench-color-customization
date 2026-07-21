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
  scriptSrcs: string | string[],
  styleSrc: string
): string {
  const nonce = createNonce()
  const scripts = (Array.isArray(scriptSrcs) ? scriptSrcs : [scriptSrcs])
    .map((src): string => `<script nonce="${nonce}" src="${src}"></script>`)
    .join('\n')
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src-attr 'unsafe-inline'; style-src-elem 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<title>${escapeHtml(title)}</title>
<link rel="stylesheet" nonce="${nonce}" href="${styleSrc}">
</head>
<body>
${bodyHtml}
${scripts}
</body>
</html>`
}
