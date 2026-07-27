import type { ColorRegistry, CommitMode } from '../colorData.js'
import { getTierContents } from '../colorData.js'

import { renderPropertyListHtml } from './branch.js'
import { renderServicesHtml } from './footer.js'
import { renderMastheadHtml } from './masthead.js'
import { escapeHtml, renderPage } from './page.js'
import { renderScrollHtml } from './scroll.js'

/**
 * The single render entry point for the whole page. There's only one page
 * now — a branch expands to its own children inline (see branch.ts's
 * renderBranchNode) rather than navigating anywhere — so this just wires
 * each region's own render function together (masthead, property list,
 * scroll-nav, footer) and hands the assembled body to page.ts's renderPage
 * for the outer document shell. No rendering logic of its own belongs
 * here: a new region gets its own file and one more call below, not a
 * block of markup inlined into this function.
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
  const { branches, leaves } = getTierContents(source, registry, [])
  const hasEntries = branches.length + leaves.length > 0
  const mastheadHtml = renderMastheadHtml(heading, warningMessage, hasEntries)
  const listHtml = renderPropertyListHtml(source, registry, branches, leaves)
  // Its own wrapper (not just #color-editor, which also contains the
  // masthead) so branch.js's bulk collapse/expand-all fade has a target
  // covering exactly the tree — not the heading, toggle buttons, or
  // warning banner sitting alongside it.
  //
  // search-no-matches lives inside this same wrapper, not the footer where
  // the search box itself sits — the empty result is about the tree right
  // above it, so the message appears where the eye already is. Hidden by
  // default (see search.js); .tier-caption for the same muted "aside about
  // the tree" register the coverage/commitMode captions use, not a new look.
  const content = `${mastheadHtml}
<div id="property-list">
${listHtml}
</div>
<p id="search-no-matches" class="tier-caption search-no-matches hidden">No colors match your search.</p>`
  const servicesHtml = renderServicesHtml(
    branches,
    leaves,
    leafCount,
    commitMode,
    immediateDebounceMs
  )
  const scrollHtml = renderScrollHtml()
  const body = `<div id="color-editor" data-commit-mode="${escapeHtml(commitMode)}" data-immediate-debounce-ms="${immediateDebounceMs}">
${content}
</div>
${scrollHtml}
${servicesHtml}`
  return renderPage(
    heading,
    logoSrc,
    cspImageSource,
    body,
    scriptSrcs,
    styleSrcs
  )
}
