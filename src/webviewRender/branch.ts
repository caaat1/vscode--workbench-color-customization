import type { Registry } from '@fibber/hwb-workbench/registry'

import type { LeafColor, TierBranch } from '../colorData.js'
import { getTierContents } from '../colorData.js'

import { NON_STANDARD_HINT, renderLeafRow } from './leaf.js'
import { escapeHtml } from './page.js'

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
  registry: Registry,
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
  registry: Registry,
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
  // Trailing "." — a branch is never the last segment of the full dotted
  // key (see getTierContents: anything that terminates right here is a
  // leaf, not a branch), so this is exactly the connecting dot that key
  // would have at this position. Nesting alone already implies it
  // visually, but spelling it out means reading a branch's own name still
  // shows real, if partial, dotted-path syntax rather than requiring the
  // indentation to carry that meaning on its own.
  return `<li><details class="branch-details">
<summary class="${summaryClass}"><span class="entry-name branch"${hintAttr}>${escaped}.</span>${nonStandardHint}</summary>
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
  registry: Registry,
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
 * The property tree itself — the root's letter-indexed list, or the "no
 * customizations" empty state. Root-only: nested branches expand inline
 * instead (see renderBranchNode), so there's only ever one letter-indexed
 * list on the whole page. branches/leaves arrive pre-computed (the same
 * getTierContents([]) result the caller also needs for its own coverage
 * counts) rather than being recomputed here.
 */
export function renderPropertyListHtml(
  source: unknown,
  registry: Registry,
  branches: TierBranch[],
  leaves: LeafColor[]
): string {
  const branchPreviewsByLetter = buildBranchPreviewsByLetter(branches)
  const entries = toEntries(source, registry, [], branches, leaves)
  return entries.length === 0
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
}
