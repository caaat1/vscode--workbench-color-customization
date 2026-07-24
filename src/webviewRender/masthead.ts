import { escapeHtml } from './page.js'

/**
 * Sticky top strip — heading, the live/User-only warning when present, and
 * Collapse all — stays reachable no matter how far down a long,
 * many-unfolded list you've scrolled, the same reason the scroll-nav
 * buttons and the sticky .service-area footer exist. The coverage/
 * commitMode captions deliberately aren't here: they're an aside about the
 * data, not a control you need pinned, so they live in the footer instead
 * (see footer.ts's renderServiceAreaHtml) — two informational asides
 * together (what's covered, how edits behave) rather than split across the
 * top and bottom of the page.
 */
export function renderMastheadHtml(
  heading: string,
  warningMessage: string | undefined,
  hasEntries: boolean
): string {
  const warningHtml =
    warningMessage === undefined
      ? ''
      : `<p class="warning">${escapeHtml(warningMessage)}</p>\n`
  // Collapse all only when there's actually a list below to collapse —
  // same condition the pre-restructure version gated it on.
  const collapseAllHtml = hasEntries
    ? `<button type="button" id="collapse-all">Collapse all</button>\n`
    : ''
  return `<header class="masthead">
${warningHtml}<h2>${escapeHtml(heading)}</h2>
${collapseAllHtml}<div class="field-auxiliary"></div></header>`
}
