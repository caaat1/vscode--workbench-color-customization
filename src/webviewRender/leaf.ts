import type { CommitMode, LeafColor } from '../colorData.js'

import { escapeHtml } from './page.js'

const CHANNEL_HEX_LENGTH = 2
const CHANNEL_RADIX = 16
const CHANNEL_LABELS = ['R', 'G', 'B', 'A']

// Fully-opaque — the same "freshly-activated leaf" default this project has
// always used, for any leaf with no particular transparency expectation.
const OPAQUE_ALPHA = 'ff'

// Half-transparent — the generic fallback for a leaf VS Code requires to
// stay see-through, when its own real shipped default alpha couldn't be
// statically mined (see LeafMeta.defaultAlpha). Starting these at full
// opacity (like any other unset leaf) risked the property quietly ending up
// opaque if only the R/G/B sliders ever got touched; a middle alpha both
// makes that mistake harder to make unnoticed and reads as visually distinct
// from an ordinary opaque default the moment the sliders are revealed.
const GENERIC_TRANSPARENT_ALPHA = '80'

// VS Code's own wording for its needsTransparency flag (confirmed against a
// real hover in the installed IDE) — not per-leaf data, just the fixed
// message VS Code itself shows for any color carrying that flag.
const TRANSPARENCY_HINT =
  'This color must be transparent or it will obscure content'

// Same wording for every leaf's hex input — the leading # a pasted CSS/
// picker value carries is stripped before validation (see leaf.js's
// stripHash), so it's accepted either way, not just tolerated.
const HASH_OPTIONAL_HINT = 'A leading # is optional here'

// Mirrors VS Code's own settings.json completion wording for this exact
// value (see DEFAULT_COLOR_VALUE) — one click commits it immediately (see
// leaf.js), same as dragging a slider, rather than needing a separate
// blur/Enter to confirm.
const SET_TO_DEFAULT_TITLE = 'Set to default'

// The one other way to remove a leaf's customization entirely (see
// leaf.js's commit — clearing the hex field to empty already does this;
// this button just clears it and commits in one click, same reasoning as
// the default-button above). Placed last in the row, deliberately far from
// the hex input/default-button cluster — a destructive, occasional action
// shouldn't compete for attention with the ones actually used while typing.
const REMOVE_TITLE = 'Remove this customization'

// Shown on any leaf/branch not in color/registry.json — real values
// this tool still picks up and lets you edit rather than hiding, since a
// key genuinely being set (the only way one gets here at all, see
// getTierContents) could be a color contributed by some other installed
// extension, a real VS Code color newer than this registry's own last
// mining pass, or a typo. Exported so branch.ts's renderBranchNode can
// show the identical wording on ancestor branch entries.
export const NON_STANDARD_HINT =
  "Not in this tool's known color registry — could be from an installed extension, a newer VS Code version, or a typo"

/**
 * The alpha byte to assume for this leaf whenever no explicit alpha has
 * been typed or set: VS Code's own real default where it was mineable,
 * else a generic middle value for any other transparency-required leaf,
 * else fully opaque. Drives both the sliders' pre-interaction position
 * (for an unset leaf) and the client's own bare-6-digit-hex completion
 * (see data-unset-alpha in the markup below).
 */
function unsetAlphaFor(leaf: LeafColor): string {
  if (!leaf.needsTransparency) {
    return OPAQUE_ALPHA
  }
  return leaf.defaultAlpha ?? GENERIC_TRANSPARENT_ALPHA
}

function hexToChannels(hex: string, unsetFallback: string): number[] {
  const normalized = /^[0-9a-fA-F]{8}$/.test(hex) ? hex : unsetFallback
  return Array.from(CHANNEL_LABELS, (_unused, index): number => {
    const start = index * CHANNEL_HEX_LENGTH
    return Number.parseInt(
      normalized.slice(start, start + CHANNEL_HEX_LENGTH),
      CHANNEL_RADIX
    )
  })
}

export function describeCommitMode(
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
 * One leaf's full editable row (swatch, hex input, R/G/B/A sliders) — used
 * at whichever tier this leaf's dotted key happens to terminate at, since
 * any tier can mix leaf rows and branch buttons side by side (see
 * getTierContents). `leaf.fullKey` — the real, complete settings key,
 * independent of how many tiers of navigation it took to reach this leaf —
 * is what round-trips through leafEdited/leafRemoved; `leaf.key` is only
 * ever this leaf's own bare segment name, for display.
 */
export function renderLeafRow(leaf: LeafColor): string {
  const escapedFullKey = escapeHtml(leaf.fullKey)
  const escapedKey = escapeHtml(leaf.key)
  // The literal sentinel text, not a hex string, for a leaf explicitly set
  // to DEFAULT_COLOR_VALUE — leaf.rgb/alpha are deliberately empty for one
  // (see getTierContents), same as a genuinely unset leaf, so this is the
  // one place the two need to render differently despite that shared shape.
  const escapedHex = leaf.isDefault
    ? 'default'
    : escapeHtml(leaf.rgb + leaf.alpha)
  const liClass = leaf.isDefault
    ? ' class="entry leaf default"'
    : leaf.isSet
      ? ' class="entry leaf"'
      : ' class="entry leaf unset"'
  // isSet alone isn't enough here — a default-value leaf is set, but has no
  // real color to fill the swatch with (--swatch-color: #default would just
  // be an invalid custom-property value, silently ignored). A custom
  // property rather than background-color directly — leaf.css layers this
  // color over a checkerboard (see .entry:not(.unset, .default) .swatch)
  // so a fully- or partially-transparent leaf reads as "a real color is set,
  // it's just see-through" instead of looking identical to unset/default.
  const swatchStyle =
    leaf.isSet && !leaf.isDefault
      ? ` style="--swatch-color: #${escapedHex};"`
      : ''
  const unsetAlpha = unsetAlphaFor(leaf)
  const sliders = hexToChannels(escapedHex, `000000${unsetAlpha}`)
    .map((value, index): string => {
      const label = CHANNEL_LABELS.at(index)
      const channelClass = label?.toLowerCase()
      return `<label>${label}<input type="range" class="slider ${channelClass}" min="0" max="255" value="${value}" /></label>`
    })
    .join('\n    ')
  const transparencyHint = leaf.needsTransparency
    ? `<span class="hint transparent" title="${escapeHtml(TRANSPARENCY_HINT)}">ⓘ</span>`
    : ''
  const deprecationHint =
    leaf.deprecationMessage === undefined
      ? ''
      : `<span class="hint deprecation" title="${escapeHtml(leaf.deprecationMessage)}">⚠</span>`
  const nonStandardHint =
    leaf.isNonStandard === true
      ? `<span class="hint non-standard" title="${escapeHtml(NON_STANDARD_HINT)}">❓</span>`
      : ''
  const hashHint = `<span class="hint hash" title="${escapeHtml(HASH_OPTIONAL_HINT)}">[#]</span>`
  // Always wrapped (even with no description to show) so the name has a
  // stable element to hang the condensed-font styling on; the help cursor
  // itself stays conditional on an actual title via page.css's
  // .entry-name.leaf[title] rule, so a description-less name doesn't
  // imply a tooltip that isn't there.
  const descriptionAttr =
    leaf.description === undefined
      ? ''
      : ` title="${escapeHtml(leaf.description)}"`
  const leafName = `<span class="entry-name leaf"${descriptionAttr}>${escapedKey}:</span>`
  // Baked in once at render time rather than read back off the DOM (title
  // attribute, data-full-key) on every keystroke — see search.js, which
  // just substring-matches the query against this. fullKey alone already
  // covers matching on any ancestor branch segment too, since it's the
  // complete dotted path, not just this leaf's own last segment.
  const searchText = escapeHtml(
    `${leaf.fullKey} ${leaf.description ?? ''}`.toLowerCase()
  )
  return `<li${liClass} data-search-text="${searchText}">
  <span class="swatch"${swatchStyle}></span>${leafName}${transparencyHint}${deprecationHint}${nonStandardHint}${hashHint}<input type="text" class="rgb-input" data-full-key="${escapedFullKey}" data-unset-alpha="${unsetAlpha}" value="${escapedHex}" maxlength="9" spellcheck="false" placeholder="rrggbbaa" /><button type="button" class="default-button" data-full-key="${escapedFullKey}" title="${SET_TO_DEFAULT_TITLE}">↺</button>
  <span class="sliders">
    ${sliders}
  </span>
  <button type="button" class="remove-button" data-full-key="${escapedFullKey}" title="${REMOVE_TITLE}">✕</button>
</li>`
}
