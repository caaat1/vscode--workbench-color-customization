import type { CommitMode, LeafColor, TierBranch } from '../colorData.js'

import { describeCommitMode } from './leaf.js'
import { escapeHtml } from './page.js'

/**
 * The sticky footer: coverage/commitMode captions, then the search box,
 * the standalone Settings cog, and the Help/Import/Export/About dropdown
 * menu — everything that isn't part of the property tree itself. Split
 * out of branch.ts once this grew past "two captions" into a real
 * control row of its own, on the assumption it keeps growing (real
 * search, real settings, import/export) rather than staying put.
 */
export function renderServicesHtml(
  branches: TierBranch[],
  leaves: LeafColor[],
  leafCount: number,
  commitMode: CommitMode,
  immediateDebounceMs: number
): string {
  // .setting, not bare .tier-caption like coverageHtml below — this one
  // reflects an actual configured value (and immediateDebounceMs may
  // join it here later), not just a descriptive fact about the tree, so
  // it earns a subtly different tint tying it to the <code> it contains.
  const commitModeHtml =
    leaves.length === 0
      ? ''
      : `<p class="tier-caption setting"><code>commitMode: ${escapeHtml(commitMode)}</code> — ${describeCommitMode(commitMode, immediateDebounceMs)}</p>\n`
  // Session-only for now, deliberately — this switches how every leaf's
  // own text field displays/accepts a color (see
  // script/services/representation.js), never what's actually stored
  // (still always plain hex, see colorData/branch.ts), and there's no
  // real, persisted setting for it yet the way commitMode/dataSource
  // are. Revisit as a real one if resetting to hex on every panel reopen
  // turns out to be annoying in practice. Same leaves.length gate as
  // commitModeHtml — no point offering this with nothing to apply it to.
  const representationHtml =
    leaves.length === 0
      ? ''
      : `<label class="tier-caption setting representation-picker">Show colors as <select id="representation-select"><option value="hex" selected>Hex</option><option value="rgb">RGB</option><option value="hsl">HSL</option></select></label>\n`
  // branches.length + leaves.length is what the letter groups above actually
  // sum to (leaves render as their own root-level rows right alongside
  // branch entries), but "branches" on its own only ever means real
  // branches — spelling out the base-property count here too so the two
  // figures don't look inconsistent with each other. Both figures already
  // include any non-standard branch/leaf picked up from source (see
  // getTierContents) — nonStandardCount is the same set the ❓ hints mark,
  // called out here so the union isn't only implicit in the icons.
  const nonStandardCount =
    branches.filter((branch): boolean => branch.hasNonStandard).length +
    leaves.filter((leaf): boolean => leaf.isNonStandard).length
  const nonStandardNote =
    nonStandardCount === 0 ? '' : ` (${nonStandardCount} non-standard)`
  const coverageHtml = `<p class="tier-caption">${branches.length} branches + ${leaves.length} base properties${nonStandardNote}, ${leafCount} properties covered</p>\n`
  // Same "is there anything to show" gate the list above renders against
  // (see renderColorEditorHtml's entries) — branches.length + leaves.length
  // is exactly what that combined, sorted list sums to, so there's no need
  // to receive entries itself just to check whether it's empty.
  const coverageCaptionHtml =
    branches.length + leaves.length === 0 ? '' : coverageHtml
  // Sticky at the bottom, exactly as reachable as the masthead regardless
  // of scroll position — captions sit above the search/menu row as their
  // own line, not squeezed into it: both can run to a full sentence, which
  // a shared horizontal row with a growing search box has no good way to
  // accommodate.
  //
  // search-result-count has moved twice now, each time after real testing
  // surfaced a real problem with the previous spot: inside #property-list
  // next to the tree it reports on (first try) required scrolling all the
  // way through a long result set just to see it; grouped with
  // coverageCaptionHtml/commitModeHtml above (second try) put it in the
  // same tier-caption register as unrelated static facts about the tree,
  // which read as one blended paragraph rather than a result specifically
  // tied to what's currently typed. It lives inside search-input-row
  // (below, deliberately its own nested span rather than a plain sibling
  // of the input) precisely so it can sit directly under the field it's
  // reporting on without its own height throwing off where .search-icon/
  // .search-clear center themselves — those still center against
  // search-input-row's own box (services.css), which is exactly the
  // input's row height regardless of whether this line is showing.
  // Always rendered (unlike coverageCaptionHtml/commitModeHtml, which are
  // conditional on server-side data): its own visibility is entirely
  // client-side, driven by whether a search is active at all (see
  // search.js), not by anything known at render time.
  //
  // search itself is real now (see script/services/search.js) — filters
  // the tree client-side, nothing posted back to the extension host, so
  // it's the one control here with no data-command of its own. Settings,
  // Help, Import, and Export all post a stub webview command instead
  // (see colorBranchesPanel.ts's STUB_FEATURE_LABELS) that just tells the
  // user the feature isn't built yet — every trigger here is genuinely
  // clickable, none are disabled placeholders. About is the one item
  // with real behavior already (see getAboutMessage). Settings is its
  // own standalone cog, not a menu item — the one action common enough
  // (and familiar enough from before the menu existed) to deserve a
  // direct trigger rather than a click-through-the-menu detour; Help,
  // Import, and Export share the dropdown since none of them are that
  // frequent yet.
  //
  // The search icon's width/height="16" attributes duplicate what
  // .search-icon's CSS already sets via --size — deliberately: an <svg>
  // with only a viewBox has no intrinsic size of its own, so if it ever
  // paints even one frame before services.css has applied (webview
  // resource loading occasionally races this), the browser falls back to
  // its own oversized replaced-element default instead. The attributes
  // give it a real intrinsic size from the moment it's parsed, closing
  // that window; real CSS still wins the instant it loads, same as ever.
  //
  // search-clear is its own button, not a reliance on the native
  // <input type="search">'s built-in cancel button (suppressed in
  // services.css) — that native one only shows while the field has focus
  // (or, depending on engine/theme, focus-or-hover), not whenever there's
  // text in it regardless of focus, which is what actually makes it
  // useful here. Starts hidden — search.js shows it the moment the field
  // has any value and hides it again the moment it's empty, independent
  // of the debounced filtering itself.
  //
  // #footer-letter-jump-buttons mirrors #letter-jump-buttons in
  // masthead.ts — starts empty for the same reason: which letter-groups
  // have scrolled down behind this sticky footer is a runtime-only fact
  // (scroll.js populates both). A dedicated element, not
  // .field-auxiliary above — independent of whatever that div's own
  // still-undecided purpose turns out to be.
  return `<footer class="services"><div class="field-auxiliary"></div>
<span id="footer-letter-jump-buttons" class="letter-jump-buttons"></span>
${coverageCaptionHtml}${commitModeHtml}${representationHtml}<div class="services-controls">
<span class="search-wrapper">
<span class="search-input-row">
<svg class="search-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="6.5" cy="6.5" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5"></circle><line x1="10" y1="10" x2="14" y2="14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"></line></svg>
<input type="search" id="search-input" class="search-input" placeholder="Search colors…" />
<button type="button" id="search-clear" class="search-clear hidden" title="Clear search" aria-label="Clear search">✕</button>
</span>
<p id="search-result-count" class="search-result-count hidden"></p>
</span>
<button type="button" id="settings-button" class="settings-button" title="Settings" aria-label="Settings" data-command="settingsRequested">&#9881;</button>
<span class="menu-wrapper">
<button type="button" id="menu-button" class="menu-button" title="Menu" aria-haspopup="true" aria-expanded="false" aria-controls="menu-dropdown">☰</button>
<ul id="menu-dropdown" class="menu-dropdown hidden" role="menu" aria-label="More options">
<li role="none"><button type="button" class="menu-item" role="menuitem" data-command="helpRequested">Help</button></li>
<li role="none"><button type="button" class="menu-item" role="menuitem" data-command="importRequested">Import</button></li>
<li role="none"><button type="button" class="menu-item" role="menuitem" data-command="exportRequested">Export</button></li>
<li role="none"><button type="button" class="menu-item" role="menuitem" data-command="aboutRequested">About</button></li>
</ul>
</span>
</div>
</footer>`
}
