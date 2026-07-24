import type { ColorRegistry, CommitMode } from '../colorData.js'
import { getTierContents } from '../colorData.js'

import { renderPropertyListHtml } from './branches.js'
import { renderServiceAreaHtml } from './footer.js'
import { renderMastheadHtml } from './masthead.js'
import { escapeHtml, renderPage } from './page.js'
import { renderScrollNavHtml } from './scrollNav.js'

/**
 * The single render entry point for the whole page. There's only one page
 * now — a branch expands to its own children inline (see branches.ts's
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
  const content = `${mastheadHtml}
${listHtml}`
  const serviceAreaHtml = renderServiceAreaHtml(
    branches,
    leaves,
    leafCount,
    commitMode,
    immediateDebounceMs
  )
  const scrollNavHtml = renderScrollNavHtml()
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
