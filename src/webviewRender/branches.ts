import type {
  CommitMode,
  ColorRegistry,
  LeafColor,
  TierBranch,
} from '../colorData.js'
import { getTierContents } from '../colorData.js'

import {
  NON_STANDARD_HINT,
  describeCommitMode,
  renderLeafRow,
} from './leaves.js'
import { escapeHtml, renderPage } from './page.js'

interface SortableEntry {
  sortKey: string
  html: string
}

/**
 * One level's worth of already-sorted <li> markup, no wrapping <ul> of its
 * own — the caller (either the root's letter-groups or a branch's own
 * <ul>) owns the wrapping element. Calling getTierContents here (rather
 * than receiving pre-shaped data) means this render layer now owns the
 * recursive tree walk itself, not just presentation of a single tier.
 */
function renderNodeList(
  source: unknown,
  registry: ColorRegistry,
  path: string[]
): string {
  const { branches, leaves } = getTierContents(source, registry, path)
  return toEntries(source, registry, path, branches, leaves)
    .map((entry): string => entry.html)
    .join('\n')
}

/**
 * A branch is a nested <details>, expanding inline to its own children the
 * exact same way the root's letter-groups already expand — never a
 * navigation trigger. The custom-marker/no-native-marker split lives in
 * page.css; this only ever emits the class, not the glyph.
 */
function renderBranchNode(
  source: unknown,
  registry: ColorRegistry,
  path: string[],
  { segment, isSet, hasNonStandard }: TierBranch
): string {
  const escaped = escapeHtml(segment)
  const summaryClass = isSet
    ? 'clickable entry branch'
    : 'clickable entry branch unset'
  const nonStandardHint =
    hasNonStandard === true
      ? ` <span class="hint non-standard" title="${escapeHtml(NON_STANDARD_HINT)}">❓</span>`
      : ''
  const childHtml = renderNodeList(source, registry, [...path, segment])
  return `<li><details class="branch-details">
<summary class="${summaryClass}"><span class="entry-name branch">${escaped}</span>${nonStandardHint}</summary>
<ul>
${childHtml}
</ul>
</details></li>`
}

/**
 * Every level mixes two kinds of children: a branch expanding to its own
 * nested level, and a leaf row that terminates right here (see
 * getTierContents) — interleaved alphabetically by their own segment/key
 * name, the same treatment `(base)` properties always got at the root, now
 * general to every level.
 */
function toEntries(
  source: unknown,
  registry: ColorRegistry,
  path: string[],
  branches: TierBranch[],
  leaves: LeafColor[]
): SortableEntry[] {
  const branchEntries = branches.map((branch): SortableEntry => ({
    sortKey: branch.segment,
    html: renderBranchNode(source, registry, path, branch),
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
 * re-sorting. Root-only: nested branches expand inline instead, so there's
 * only ever one letter-indexed list on the whole page.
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
 * The single render entry point for the whole property tree. There's only
 * one page now — a branch expands to its own children inline (see
 * renderBranchNode) rather than navigating anywhere, so this only ever
 * renders the root level's own letter-indexed browsing UI (coverage count,
 * collapse-all); everything below it is reached by expanding, not paging.
 */
export function renderColorEditorHtml(
  source: unknown,
  registry: ColorRegistry,
  leafCount: number,
  commitMode: CommitMode,
  immediateDebounceMs: number,
  logoSrc: string,
  cspImageSource: string,
  scriptSrcs: string[],
  styleSrcs: string | string[],
  warningMessage?: string
): string {
  const heading = 'workbench.colorCustomizations'
  const warningHtml =
    warningMessage === undefined
      ? ''
      : `<p class="warning">${escapeHtml(warningMessage)}</p>\n`
  const { branches, leaves } = getTierContents(source, registry, [])
  const commitModeHtml =
    leaves.length === 0
      ? ''
      : `<p class="tier-caption"><code>commitMode: ${escapeHtml(commitMode)}</code> — ${describeCommitMode(commitMode, immediateDebounceMs)}</p>\n`
  // branches.length + leaves.length is what the letter groups below actually
  // sum to (leaves render as their own root-level rows right alongside
  // branch entries), but "branches" on its own only ever means real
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
  const coverageHtml = `<p class="tier-caption">${branches.length} branches + ${leaves.length} base properties${nonStandardNote}, ${leafCount} properties covered</p>\n`
  const entries = toEntries(source, registry, [], branches, leaves)
  const listHtml =
    entries.length === 0
      ? `<p>No <code>workbench.colorCustomizations</code> found in the current configuration.</p>`
      : `${coverageHtml}<button type="button" id="collapse-all">Collapse all</button>\n${groupByFirstLetter(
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
  const content = `${warningHtml}<h2>${escapeHtml(heading)}</h2>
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
  return renderPage(
    heading,
    logoSrc,
    cspImageSource,
    body,
    scriptSrcs,
    styleSrcs
  )
}
