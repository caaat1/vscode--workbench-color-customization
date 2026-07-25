import { escapeHtml } from './page.js'

/**
 * Sticky top strip — heading, the live/User-only warning when present, and
 * Collapse all/Expand all — stays reachable no matter how far down a
 * long, many-unfolded list you've scrolled, the same reason the
 * scroll-nav buttons and the sticky .service-area footer exist. The
 * coverage/commitMode captions deliberately aren't here: they're an
 * aside about the data, not a control you need pinned, so they live in
 * the footer instead (see footer.ts's renderServiceAreaHtml) — two
 * informational asides together (what's covered, how edits behave)
 * rather than split across the top and bottom of the page.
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
  // Collapse/Expand all only when there's actually a list below to act
  // on — same condition the pre-restructure version gated Collapse all
  // on. Expand all sits to Collapse all's right, matching source order
  // (both are inline-block by default, same shared .toggle-all-button
  // style — see page.css) — no explicit layout needed for that.
  const toggleAllHtml = hasEntries
    ? `<button type="button" id="collapse-all" class="toggle-all-button">Collapse all</button>
<button type="button" id="expand-all" class="toggle-all-button">Expand all</button>
`
    : ''
  return `<header class="masthead">
${warningHtml}<h2>${escapeHtml(heading)}</h2>
${toggleAllHtml}<div class="field-auxiliary"></div></header>`
}
