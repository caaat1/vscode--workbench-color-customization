/**
 * Small and unconditional for now, by design — always rendered rather than
 * only appearing once the page is actually tall enough to scroll. Clicking
 * any of these four while already at that end is a harmless no-op (scrollTo
 * clamps to the real range on its own).
 *
 * ⤒/⤓ ("arrow to bar") for the jump-to-extreme pair, plain ↑/↓ for the
 * page-at-a-time pair in between — these two only ever go all the way to
 * one end, never partway, so the glyph itself should read as "hits the
 * wall," distinct from the page buttons' "moves, but doesn't necessarily
 * arrive." The jump-to-extreme pair also renders larger (.scroll-edge,
 * see scroll.css) — bookending the more frequently used page pair, and
 * keeping ⤒/⤓'s extra bar-beneath-the-arrowhead stroke legible at a size
 * a plain arrow doesn't need.
 */
export function renderScrollHtml(): string {
  return `<nav class="scroll-nav" aria-label="Quick scroll">
<button type="button" id="scroll-top" class="scroll-nav-button scroll-edge" title="Scroll to top" aria-label="Scroll to top">⤒</button>
<button type="button" id="scroll-page-up" class="scroll-nav-button" title="Scroll up a page" aria-label="Scroll up a page">↑</button>
<button type="button" id="scroll-page-down" class="scroll-nav-button" title="Scroll down a page" aria-label="Scroll down a page">↓</button>
<button type="button" id="scroll-bottom" class="scroll-nav-button scroll-edge" title="Scroll to bottom" aria-label="Scroll to bottom">⤓</button>
</nav>`
}
