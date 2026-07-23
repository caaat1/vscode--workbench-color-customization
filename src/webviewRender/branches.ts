import type { CommitMode, LeafColor, TierBranch } from '../colorData.js'

import {
  NON_STANDARD_HINT,
  describeCommitMode,
  renderLeafRow,
} from './leaves.js'
import { escapeHtml, renderPage } from './page.js'

const BREADCRUMB_SEPARATOR = '.'

interface SortableEntry {
  sortKey: string
  html: string
}

function renderBranchItem({
  segment,
  isSet,
  hasNonStandard,
}: TierBranch): string {
  const escaped = escapeHtml(segment)
  const liClass = isSet
    ? 'clickable entry branch'
    : 'clickable entry branch unset'
  const nonStandardHint =
    hasNonStandard === true
      ? ` <span class="non-standard-hint" title="${escapeHtml(NON_STANDARD_HINT)}">❓</span>`
      : ''
  return `<li class="${liClass}" data-segment="${escaped}" tabindex="0" role="button">${escaped}${nonStandardHint}</li>`
}

/**
 * Every tier mixes two kinds of children: a branch button leading one tier
 * deeper, and a leaf row that terminates right here (see getTierContents) —
 * interleaved alphabetically by their own segment/key name, the same
 * treatment `(base)` properties always got at the root, now general to
 * every tier.
 */
function toEntries(
  branches: TierBranch[],
  leaves: LeafColor[]
): SortableEntry[] {
  const branchEntries = branches.map((branch): SortableEntry => ({
    sortKey: branch.segment,
    html: renderBranchItem(branch),
  }))
  const leafEntries = leaves.map((leaf): SortableEntry => ({
    sortKey: leaf.key,
    html: renderLeafRow(leaf),
  }))
  return [...branchEntries, ...leafEntries].sort((a, b): number =>
    a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : 0
  )
}

/**
 * Entries arrive pre-sorted (see toEntries), so same-first-letter entries
 * are already contiguous — a single linear pass groups them without
 * re-sorting. Root-only: deeper tiers are small enough that a flat list
 * reads fine without a letter index.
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

/**
 * The single render entry point for every tier of the property tree, from
 * the root (path []) to however many segments deep a chain like
 * mergeEditor.conflict.handled.border goes. The root gets the full
 * letter-indexed browsing UI (coverage count, collapse-all); any deeper
 * tier gets a `Back` button and a plain alphabetized list instead — its
 * child count is always small enough not to need letter grouping.
 */
export function renderTierHtml(
  path: string[],
  branches: TierBranch[],
  leaves: LeafColor[],
  leafCount: number,
  commitMode: CommitMode,
  immediateDebounceMs: number,
  scriptSrcs: string[],
  styleSrcs: string | string[],
  warningMessage?: string
): string {
  const isRoot = path.length === 0
  // Trailing dot signals this heading is a stem, not a complete key — every
  // entry below it is that stem plus one more dot-joined segment.
  const heading = isRoot
    ? 'Color Branches'
    : `${path.join(BREADCRUMB_SEPARATOR)}${BREADCRUMB_SEPARATOR}`
  const warningHtml =
    warningMessage === undefined
      ? ''
      : `<p class="warning">${escapeHtml(warningMessage)}</p>\n`
  const backHtml = isRoot
    ? ''
    : '<div id="back" class="clickable" tabindex="0" role="button">&larr; Back</div>\n'
  // Gated on "does this tier have any editable leaf," not on isRoot: the
  // generalized tier model lets zero-dot base properties render as real
  // leaf rows right at the root too, and this note describes how editing
  // any leaf row saves — it's just as relevant there as anywhere deeper.
  const commitModeHtml =
    leaves.length === 0
      ? ''
      : `<p class="tier-caption"><code>commitMode: ${escapeHtml(commitMode)}</code> — ${describeCommitMode(commitMode, immediateDebounceMs)}</p>\n`
  // branches.length + leaves.length is what the letter groups below actually
  // sum to (leaves render as their own first-tier rows right alongside
  // branch buttons), but "branches" on its own only ever means real
  // branches — spelling out the base-property count here too so the two
  // figures don't look inconsistent with each other. Both figures already
  // include any non-standard branch/leaf picked up from source (see
  // getTierContents) — nonStandardCount is the same set the ❓ hints below
  // mark, called out here so the union isn't only implicit in the icons.
  const nonStandardCount =
    branches.filter((branch): boolean => branch.hasNonStandard).length +
    leaves.filter((leaf): boolean => leaf.isNonStandard).length
  const nonStandardNote =
    nonStandardCount === 0 ? '' : ` (${nonStandardCount} non-standard)`
  const coverageHtml = isRoot
    ? `<p class="tier-caption">${branches.length} branches + ${leaves.length} base properties${nonStandardNote}, ${leafCount} properties covered</p>\n`
    : ''
  const entries = toEntries(branches, leaves)
  const listHtml =
    entries.length === 0
      ? `<p>No <code>workbench.colorCustomizations</code> found in the current configuration.</p>`
      : isRoot
        ? `${coverageHtml}<button type="button" id="collapse-all">Collapse all</button>\n${groupByFirstLetter(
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
        : `<ul>
${entries.map((entry): string => entry.html).join('\n')}
</ul>`
  const content = `${warningHtml}${backHtml}<h2>${escapeHtml(heading)}</h2>
${listHtml}
${commitModeHtml}`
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
  return renderPage(heading, body, scriptSrcs, styleSrcs)
}
