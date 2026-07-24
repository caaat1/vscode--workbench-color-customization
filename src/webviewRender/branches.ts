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

// "editorGroupHeader" -> "editor", "gitDecoration" -> "git". Root-level
// branch segments are always lowerCamelCase by VS Code's own naming
// convention, so the leading run of lowercase/digit characters is exactly
// the first camelCase word — falls back to the whole segment on the rare
// non-standard branch (see TierBranch.hasNonStandard) that doesn't follow
// that convention, rather than showing nothing.
function firstCamelCaseSegment(segment: string): string {
  return /^[a-z0-9]+/.exec(segment)?.[0] ?? segment
}

/**
 * A quick "what's actually in here" preview for each letter-group's
 * summary line, so scanning the collapsed list — before expanding
 * anything — already tells editor from editorError from extension rather
 * than just "E 47". Root-level branches only (see renderColorEditorHtml's
 * caller): leaves are already fully spelled out the moment their own
 * letter group opens, so they don't share this ambiguity the way a
 * branch's own name might hide multiple differently-prefixed children.
 * Deduplicated per letter — checked against the real registry once
 * (2026-07-23): the worst case (S) is 10 short words, comfortably within
 * what a wrapping, muted summary line can hold, so no truncation here.
 *
 * A stem only gets a trailing "…" when it's actually standing in for
 * something longer — either several branches share it ("editor…" for
 * `editor`, `editorError`, `editorGroupHeader`, ...), or the one branch
 * that produces it is itself longer than the stem (a lone `radioGroup`
 * still shows as "radio…", since "radio" alone isn't its real name).
 * When a stem is exactly one branch's complete name and nothing else
 * shares it — `badge`, `tab`, `widget` — it shows bare: it already *is*
 * the whole answer, so implying more would exist is simply wrong, not
 * just imprecise. Checked against the real registry (2026-07-23): roughly
 * half of all stems land in this exact/unique case.
 */
function buildBranchPreviewsByLetter(
  branches: TierBranch[]
): Map<string, string> {
  const segmentsByStem = new Map<string, Set<string>>()
  for (const branch of branches) {
    const stem = firstCamelCaseSegment(branch.segment)
    const segments = segmentsByStem.get(stem) ?? new Set<string>()
    segments.add(branch.segment)
    segmentsByStem.set(stem, segments)
  }
  const wordsByLetter = new Map<string, Set<string>>()
  for (const [stem, segments] of segmentsByStem) {
    const isExactAndUnique = segments.size === 1 && segments.has(stem)
    const letter = stem.charAt(0).toUpperCase()
    const words = wordsByLetter.get(letter) ?? new Set<string>()
    words.add(isExactAndUnique ? stem : `${stem}…`)
    wordsByLetter.set(letter, words)
  }
  return new Map(
    [...wordsByLetter].map(([letter, words]): [string, string] => [
      letter,
      [...words].sort().join(', '),
    ])
  )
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
  { segment, isSet, hasNonStandard, hint }: TierBranch
): string {
  const escaped = escapeHtml(segment)
  const summaryClass = isSet
    ? 'clickable entry branch'
    : 'clickable entry branch unset'
  // Same [title]-gated cursor:help treatment as a leaf's own description
  // (see .entry-name.leaf[title] in leaf.css and its branch.css
  // counterpart) — a branch with no hint shouldn't imply a tooltip that
  // isn't there.
  const hintAttr = hint === undefined ? '' : ` title="${escapeHtml(hint)}"`
  const nonStandardHint =
    hasNonStandard === true
      ? `<span class="hint non-standard" title="${escapeHtml(NON_STANDARD_HINT)}">❓</span>`
      : ''
  const childHtml = renderNodeList(source, registry, [...path, segment])
  return `<li><details class="branch-details">
<summary class="${summaryClass}"><span class="entry-name branch"${hintAttr}>${escaped}</span>${nonStandardHint}</summary>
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
  const branchPreviewsByLetter = buildBranchPreviewsByLetter(branches)
  // .setting, not bare .tier-caption like coverageHtml below — this one
  // reflects an actual configured value (and immediateDebounceMs may
  // join it here later), not just a descriptive fact about the tree, so
  // it earns a subtly different tint tying it to the <code> it contains.
  const commitModeHtml =
    leaves.length === 0
      ? ''
      : `<p class="tier-caption setting"><code>commitMode: ${escapeHtml(commitMode)}</code> — ${describeCommitMode(commitMode, immediateDebounceMs)}</p>\n`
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
      : groupByFirstLetter(entries)
          .map(([letter, group]): string => {
            const items = group.map((entry): string => entry.html).join('\n')
            const preview = branchPreviewsByLetter.get(letter)
            const previewHtml =
              preview === undefined
                ? ''
                : `<span class="preview">(${escapeHtml(preview)})</span>`
            // Wrapped in its own span rather than flexing <summary> itself
            // — <summary>'s native disclosure triangle depends on its
            // default list-item display, so flexing it directly would
            // silently drop that marker (branches dodge this by drawing
            // their own custom triangle; the root letter-groups still
            // rely on the native one). column widths live on page.css's
            // .letter/.count so every letter-group's summary lines up on
            // the same fixed columns, not just internally consistent
            // within its own row.
            return `<details class="letter-group">
<summary><span class="letter-group-header"><span class="letter">${letter}</span><span class="count">${group.length}</span>${previewHtml}</span></summary>
<ul>
${items}
</ul>
</details>`
          })
          .join('\n')
  // Collapse all only when there's actually a list below to collapse —
  // same condition the pre-restructure version gated it on.
  const collapseAllHtml =
    entries.length === 0
      ? ''
      : `<button type="button" id="collapse-all">Collapse all</button>\n`
  // Sticky top strip — heading, the live/User-only warning when present,
  // and Collapse all — stays reachable no matter how far down a long,
  // many-unfolded list you've scrolled, the same reason the scroll-nav
  // buttons and the sticky .service-area footer exist. coverageHtml
  // deliberately isn't here: it's an aside about the data, not a control
  // you need pinned, so it sits with commitModeHtml below instead — two
  // informational asides together (what's covered, how edits behave)
  // rather than split across the top and bottom of the page.
  const mastheadHtml = `<header class="masthead">
${warningHtml}<h2>${escapeHtml(heading)}</h2>
${collapseAllHtml}</header>`
  // Same entries.length gate coverageHtml always had, just applied after
  // the fact now that it's been pulled out of the (also entries.length-
  // gated) collapse-all block above.
  const coverageCaptionHtml = entries.length === 0 ? '' : coverageHtml
  const content = `${mastheadHtml}
${listHtml}`
  // Migrated here from the bottom of the list — the sticky footer is
  // exactly as reachable as the masthead regardless of scroll position,
  // which the two captions' old spot right after the list wasn't. Sits
  // above the search/menu row as its own line, not squeezed into it:
  // both captions can run to a full sentence, which a shared horizontal
  // row with a growing search box has no good way to accommodate.
  //
  // search is a separate end-to-end feature still to come — the input
  // stays disabled until there's real behavior to wire up; Settings and
  // Help are the same story inside the menu below. About is the one item
  // with nothing left to decide (see colorBranchesPanel.ts's
  // getAboutMessage), so it's the only one that isn't.
  const serviceAreaHtml = `<footer class="service-area">
${coverageCaptionHtml}${commitModeHtml}<div class="service-area-controls">
<span class="search-wrapper">
<svg class="search-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="6.5" cy="6.5" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5"></circle><line x1="10" y1="10" x2="14" y2="14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"></line></svg>
<input type="search" class="search-input" placeholder="Search colors… (coming soon)" disabled />
</span>
<span class="menu-wrapper">
<button type="button" id="menu-button" class="menu-button" title="Menu" aria-haspopup="true" aria-expanded="false" aria-controls="menu-dropdown">&#9881;</button>
<ul id="menu-dropdown" class="menu-dropdown hidden" role="menu" aria-label="More options">
<li role="none"><button type="button" class="menu-item" role="menuitem" title="Settings (coming soon)" disabled>Settings</button></li>
<li role="none"><button type="button" class="menu-item" role="menuitem" title="Help (coming soon)" disabled>Help</button></li>
<li role="none"><button type="button" id="menu-about" class="menu-item" role="menuitem">About</button></li>
</ul>
</span>
</div>
</footer>`
  // Small and unconditional for now, by design — always rendered rather
  // than only appearing once the page is actually tall enough to scroll.
  // Clicking either while already at that end is a harmless no-op
  // (scrollTo clamps to the real range on its own).
  const scrollNavHtml = `<nav class="scroll-nav" aria-label="Quick scroll">
<button type="button" id="scroll-top" class="scroll-nav-button" title="Scroll to top" aria-label="Scroll to top">↑</button>
<button type="button" id="scroll-bottom" class="scroll-nav-button" title="Scroll to bottom" aria-label="Scroll to bottom">↓</button>
</nav>`
  const body = `<div id="color-editor" data-commit-mode="${escapeHtml(commitMode)}" data-immediate-debounce-ms="${immediateDebounceMs}">
${content}
</div>
${scrollNavHtml}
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
