import { BASE_BRANCH } from '../colorData/branches.js'
import type { BranchSummary, CommitMode, LeafColor } from '../colorData.js'

import { renderLeafRow } from './leaves.js'
import { escapeHtml, renderPage } from './page.js'

interface SortableEntry {
  sortKey: string
  html: string
}

function renderBranchItem({ branch, isSet }: BranchSummary): string {
  const escaped = escapeHtml(branch)
  const liClass = isSet ? 'clickable branch' : 'clickable branch unset'
  return `<li class="${liClass}" data-branch="${escaped}" tabindex="0" role="button">${escaped}</li>`
}

/**
 * BASE_BRANCH itself never appears in the list — it has no second tier to
 * navigate into, so each of its leaves becomes its own first-tier entry
 * instead (via renderLeafRow, the same swatch/input/sliders row leaves get
 * on a real branch's page), sorted alongside real branches by its own name
 * rather than clustered together under one "(base)" heading.
 */
function toEntries(
  branches: BranchSummary[],
  baseLeaves: LeafColor[]
): SortableEntry[] {
  const branchEntries = branches
    .filter((summary): boolean => summary.branch !== BASE_BRANCH)
    .map((summary): SortableEntry => ({
      sortKey: summary.branch,
      html: renderBranchItem(summary),
    }))
  const baseLeafEntries = baseLeaves.map((leaf): SortableEntry => ({
    sortKey: leaf.key,
    html: renderLeafRow(BASE_BRANCH, leaf),
  }))
  return [...branchEntries, ...baseLeafEntries].sort((a, b): number =>
    a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : 0
  )
}

/**
 * Entries arrive pre-sorted (see toEntries), so same-first-letter entries
 * are already contiguous — a single linear pass groups them without
 * re-sorting.
 */
function groupByFirstLetter(
  entries: SortableEntry[]
): [string, SortableEntry[]][] {
  const groups: [string, SortableEntry[]][] = []
  for (const entry of entries) {
    const letter = entry.sortKey.charAt(0).toUpperCase()
    const currentGroup = groups.at(-1)
    if (currentGroup?.[0] === letter) {
      currentGroup[1].push(entry)
    } else {
      groups.push([letter, [entry]])
    }
  }
  return groups
}

export function renderBranchesHtml(
  branches: BranchSummary[],
  baseLeaves: LeafColor[],
  leafCount: number,
  commitMode: CommitMode,
  immediateDebounceMs: number,
  scriptSrcs: string[],
  styleSrc: string,
  warningMessage?: string
): string {
  const warningHtml =
    warningMessage === undefined
      ? ''
      : `<p class="warning">${escapeHtml(warningMessage)}</p>\n`
  const realBranchCount = branches.filter(
    (summary): boolean => summary.branch !== BASE_BRANCH
  ).length
  // realBranchCount + baseLeaves.length is what the letter groups below
  // actually sum to (base leaves render as their own first-tier rows), but
  // "branches" on its own only ever means real branches — spelling out the
  // base-property count here too so the two figures don't look inconsistent
  // with each other.
  const coverageHtml = `<p class="coverage-count">${realBranchCount} branches + ${baseLeaves.length} base properties, ${leafCount} properties covered</p>\n`
  const entries = toEntries(branches, baseLeaves)
  const content =
    entries.length === 0
      ? `${warningHtml}<h2>Color Branches</h2>\n<p>No <code>workbench.colorCustomizations</code> found in the current configuration.</p>`
      : `${warningHtml}<h2>Color Branches</h2>\n${coverageHtml}<button type="button" id="collapse-all">Collapse all</button>\n${groupByFirstLetter(
          entries
        )
          .map(([letter, group]): string => {
            const items = group.map((entry): string => entry.html).join('\n')
            return `<details class="letter-group">
<summary>${letter} <span class="count">${group.length}</span></summary>
<ul>
${items}
</ul>
</details>`
          })
          .join('\n')}`
  // Same #color-editor wrapper renderLeavesHtml uses — leavesView.js reads
  // commit-mode settings from whichever page's copy of it is present, since
  // (base) leaves are now edited right here rather than needing a second
  // tier to carry them.
  // Placeholders only — search is a separate end-to-end feature still to
  // come, and the settings menu's contents haven't been decided yet. Both
  // controls stay disabled until there's real behavior to wire up; the
  // sticky footer itself is the actual decision being made now, so a long
  // letter list never scrolls these out of reach.
  const serviceAreaHtml = `<footer class="service-area">
<span class="search-wrapper">
<svg class="search-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="6.5" cy="6.5" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5"></circle><line x1="10" y1="10" x2="14" y2="14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"></line></svg>
<input type="search" class="search-input" placeholder="Search colors… (coming soon)" disabled />
</span>
<button type="button" class="settings-button" title="Settings (coming soon)" disabled>&#9881;</button>
</footer>`
  const body = `<div id="color-editor" data-commit-mode="${escapeHtml(commitMode)}" data-immediate-debounce-ms="${immediateDebounceMs}">
${content}
</div>
${serviceAreaHtml}`
  return renderPage('Color Branches', body, scriptSrcs, styleSrc)
}
