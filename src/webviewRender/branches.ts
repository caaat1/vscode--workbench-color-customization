import { BASE_BRANCH } from '../colorData/branches.js'
import type { BranchSummary } from '../colorData.js'

import { escapeHtml, renderPage } from './page.js'

function renderBranchItem({ branch, isSet }: BranchSummary): string {
  const escaped = escapeHtml(branch)
  const liClass = isSet ? 'clickable branch' : 'clickable branch unset'
  return `<li class="${liClass}" data-branch="${escaped}" tabindex="0" role="button">${escaped}</li>`
}

/**
 * Branches arrive pre-sorted (see extractBranches), so same-first-letter
 * entries are already contiguous — a single linear pass groups them
 * without re-sorting.
 */
function groupByFirstLetter(
  branches: BranchSummary[]
): [string, BranchSummary[]][] {
  const groups: [string, BranchSummary[]][] = []
  for (const summary of branches) {
    const letter = summary.branch.charAt(0).toUpperCase()
    const currentGroup = groups.at(-1)
    if (currentGroup?.[0] === letter) {
      currentGroup[1].push(summary)
    } else {
      groups.push([letter, [summary]])
    }
  }
  return groups
}

export function renderBranchesHtml(
  branches: BranchSummary[],
  leafCount: number,
  scriptSrc: string,
  styleSrc: string,
  warningMessage?: string
): string {
  const warningHtml =
    warningMessage === undefined
      ? ''
      : `<p class="warning">${escapeHtml(warningMessage)}</p>\n`
  const coverageHtml = `<p class="coverage-count">${branches.length} branches, ${leafCount} properties covered</p>\n`
  // BASE_BRANCH isn't part of the A-Z alphabetical index it lives alongside
  // (it's a reserved pseudo-branch, not a real one) — grouping it by its
  // literal first character produced a nonsensical "(" letter heading, so it
  // gets its own standalone entry instead, ahead of the lettered groups.
  const baseBranch = branches.find(
    (summary): boolean => summary.branch === BASE_BRANCH
  )
  const lettered = branches.filter(
    (summary): boolean => summary.branch !== BASE_BRANCH
  )
  const baseBranchHtml =
    baseBranch === undefined
      ? ''
      : `<ul class="base-branch">\n${renderBranchItem(baseBranch)}\n</ul>\n`
  const body =
    branches.length === 0
      ? `${warningHtml}<h2>Color Branches</h2>\n<p>No <code>workbench.colorCustomizations</code> found in the current configuration.</p>`
      : `${warningHtml}<h2>Color Branches</h2>\n${coverageHtml}<button type="button" id="collapse-all">Collapse all</button>\n${baseBranchHtml}${groupByFirstLetter(
          lettered
        )
          .map(([letter, group]): string => {
            const items = group.map(renderBranchItem).join('\n')
            return `<details class="letter-group">
<summary>${letter} <span class="count">${group.length}</span></summary>
<ul>
${items}
</ul>
</details>`
          })
          .join('\n')}`
  return renderPage('Color Branches', body, scriptSrc, styleSrc)
}
