import type { BranchSummary } from '../colorData.js'

import { escapeHtml, renderPage } from './page.js'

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
