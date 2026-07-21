import type { CommitMode, LeafColor } from '../colorData.js'

import { escapeHtml, renderPage } from './page.js'

const CHANNEL_HEX_LENGTH = 2
const CHANNEL_RADIX = 16
const CHANNEL_LABELS = ['R', 'G', 'B', 'A']

// Fully-opaque black — the same "freshly-activated leaf" default this
// project has always used, just spelled out now that alpha has its own
// visible slider instead of living unseen in a data attribute.
const UNSET_HEX = '000000ff'

// VS Code's own wording for its needsTransparency flag (confirmed against a
// real hover in the installed IDE) — not per-leaf data, just the fixed
// message VS Code itself shows for any color carrying that flag.
const TRANSPARENCY_HINT =
  'This color must be transparent or it will obscure content'

function hexToChannels(hex: string): number[] {
  const normalized = /^[0-9a-fA-F]{8}$/.test(hex) ? hex : UNSET_HEX
  return Array.from(CHANNEL_LABELS, (_unused, index): number => {
    const start = index * CHANNEL_HEX_LENGTH
    return Number.parseInt(
      normalized.slice(start, start + CHANNEL_HEX_LENGTH),
      CHANNEL_RADIX
    )
  })
}

function describeCommitMode(
  commitMode: CommitMode,
  immediateDebounceMs: number
): string {
  if (commitMode === 'onBlurOrEnter') {
    return 'saves on blur or Enter'
  }
  return immediateDebounceMs > 0
    ? `saves ${immediateDebounceMs}ms after typing settles, or on slider release`
    : 'saves the instant a keystroke is valid, or on slider release'
}

/**
 * One leaf's full editable row (swatch, hex input, R/G/B/A sliders) —
 * shared between the leaves page (every leaf of a real branch) and the
 * branches page (each (base) leaf renders inline as its own first-tier
 * entry, since it has no second tier to navigate into). `branch` is the
 * value written into `data-branch` for leafEdited/leafRemoved — for a
 * (base) leaf that's BASE_BRANCH, not the leaf's own displayed name, so
 * edits still land on the correct bare (no-dot) settings key.
 */
export function renderLeafRow(branch: string, leaf: LeafColor): string {
  const escapedBranch = escapeHtml(branch)
  const escapedKey = escapeHtml(leaf.key)
  const escapedHex = escapeHtml(leaf.rgb + leaf.alpha)
  const liClass = leaf.isSet ? '' : ' class="unset"'
  const swatchStyle = leaf.isSet
    ? ` style="background-color: #${escapedHex};"`
    : ''
  const sliders = hexToChannels(escapedHex)
    .map((value, index): string => {
      const label = CHANNEL_LABELS.at(index)
      const channelClass = label?.toLowerCase()
      return `<label>${label}<input type="range" class="slider ${channelClass}" min="0" max="255" value="${value}" /></label>`
    })
    .join('\n    ')
  const transparencyHint = leaf.needsTransparency
    ? ` <span class="transparency-hint" title="${escapeHtml(TRANSPARENCY_HINT)}">ⓘ</span>`
    : ''
  const deprecationHint =
    leaf.deprecationMessage === undefined
      ? ''
      : ` <span class="deprecation-hint" title="${escapeHtml(leaf.deprecationMessage)}">⚠</span>`
  const leafName =
    leaf.description === undefined
      ? `${escapedKey}:`
      : `<span class="leaf-name" title="${escapeHtml(leaf.description)}">${escapedKey}:</span>`
  return `<li${liClass}>
  <span class="swatch"${swatchStyle}></span>${leafName}${transparencyHint}${deprecationHint}
  <input type="text" class="rgb-input" data-branch="${escapedBranch}" data-key="${escapedKey}" value="${escapedHex}" maxlength="8" spellcheck="false" />
  <span class="sliders">
    ${sliders}
  </span>
</li>`
}

export function renderLeavesHtml(
  branch: string,
  leaves: LeafColor[],
  commitMode: CommitMode,
  immediateDebounceMs: number,
  scriptSrc: string,
  styleSrc: string
): string {
  const rows = leaves
    .map((leaf): string => renderLeafRow(branch, leaf))
    .join('\n')
  const body = `<div id="color-editor" data-commit-mode="${escapeHtml(commitMode)}" data-immediate-debounce-ms="${immediateDebounceMs}">
<div id="back" class="clickable" tabindex="0" role="button">&larr; Back</div>
<h2>${escapeHtml(branch)}</h2>
<p><code>commitMode: ${escapeHtml(commitMode)}</code> — ${describeCommitMode(commitMode, immediateDebounceMs)}</p>
<ul>
${rows}
</ul>
</div>`
  return renderPage(branch, body, scriptSrc, styleSrc)
}
