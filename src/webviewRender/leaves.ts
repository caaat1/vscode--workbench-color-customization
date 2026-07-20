import type { CommitMode, LeafColor } from '../colorData.js'

import { escapeHtml, renderPage } from './page.js'

const CHANNEL_HEX_LENGTH = 2
const CHANNEL_RADIX = 16
const RGB_CHANNEL_COUNT = 3

function hexToChannels(rgb: string): [number, number, number] {
  const normalized = /^[0-9a-fA-F]{6}$/.test(rgb) ? rgb : '000000'
  const channels = Array.from(
    { length: RGB_CHANNEL_COUNT },
    (_unused, index): number => {
      const start = index * CHANNEL_HEX_LENGTH
      return Number.parseInt(
        normalized.slice(start, start + CHANNEL_HEX_LENGTH),
        CHANNEL_RADIX
      )
    }
  )
  return channels as [number, number, number]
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

export function renderLeavesHtml(
  branch: string,
  leaves: LeafColor[],
  commitMode: CommitMode,
  immediateDebounceMs: number,
  scriptSrc: string,
  styleSrc: string
): string {
  const escapedBranch = escapeHtml(branch)
  const rows = leaves
    .map((leaf): string => {
      const escapedKey = escapeHtml(leaf.key)
      const escapedRgb = escapeHtml(leaf.rgb)
      const escapedAlpha = escapeHtml(leaf.alpha)
      const liClass = leaf.isSet ? '' : ' class="unset"'
      const swatchStyle = leaf.isSet
        ? ` style="background-color: #${escapedRgb}${escapedAlpha};"`
        : ''
      const [r, g, b] = hexToChannels(leaf.rgb)
      return `<li${liClass}>
  <span class="swatch"${swatchStyle}></span>${escapedKey}:
  <input type="text" class="rgb-input" data-branch="${escapedBranch}" data-key="${escapedKey}" data-alpha="${escapedAlpha}" value="${escapedRgb}" maxlength="6" spellcheck="false" />
  <span class="sliders">
    <label>R<input type="range" class="channel-slider" min="0" max="255" value="${r}" /></label>
    <label>G<input type="range" class="channel-slider" min="0" max="255" value="${g}" /></label>
    <label>B<input type="range" class="channel-slider" min="0" max="255" value="${b}" /></label>
  </span>
</li>`
    })
    .join('\n')
  const body = `<div id="leaves-view" data-commit-mode="${escapeHtml(commitMode)}" data-immediate-debounce-ms="${immediateDebounceMs}">
<div id="back" class="clickable" tabindex="0" role="button">&larr; Back</div>
<h2>${escapedBranch}</h2>
<p><code>commitMode: ${escapeHtml(commitMode)}</code> — ${describeCommitMode(commitMode, immediateDebounceMs)}</p>
<ul>
${rows}
</ul>
</div>`
  return renderPage(branch, body, scriptSrc, styleSrc)
}
