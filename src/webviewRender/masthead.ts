import { escapeHtml } from './page.js'

/**
 * Sticky top strip — heading, the live/User-only warning when present, and
 * Collapse all/Expand all — stays reachable no matter how far down a
 * long, many-unfolded list you've scrolled, the same reason the
 * scroll-nav buttons and the sticky .services footer exist. The
 * coverage/commitMode captions deliberately aren't here: they're an
 * aside about the data, not a control you need pinned, so they live in
 * the footer instead (see footer.ts's renderServicesHtml) — two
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
  // on. Both are 2-way toggles now (see branch.js), not fixed to one
  // action each — toggle-button-1 reads "Expand partially" once there's
  // a remembered mixed configuration to restore, else "Collapse all";
  // toggle-button-2 mirrors that against "Expand all"/"Collapse
  // partially". A fresh render is always fully collapsed with no
  // configuration remembered yet, so that's the one state hardcoded
  // here — branch.js takes over for every state after this first paint,
  // and starts from exactly what's rendered here, not by guessing.
  //
  // #letter-jump-buttons starts empty on purpose — which letter-groups
  // have scrolled up behind this sticky masthead is a runtime-only fact
  // (scroll.js populates it with one button per hidden letter,
  // rebuilt on every scroll/resize), never known at render time.
  const toggleAllHtml = hasEntries
    ? `<button type="button" id="toggle-button-1" class="toggle-all-button hidden">Expand partially</button>
<button type="button" id="toggle-button-2" class="toggle-all-button">Expand all</button>
<span id="letter-jump-buttons" class="letter-jump-buttons"></span>
`
    : ''
  return `<header class="page">
${warningHtml}<h2>${escapeHtml(heading)}</h2>
${toggleAllHtml}<div class="field-auxiliary"></div></header>`
}
