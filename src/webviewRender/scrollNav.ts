/**
 * Small and unconditional for now, by design — always rendered rather than
 * only appearing once the page is actually tall enough to scroll. Clicking
 * either while already at that end is a harmless no-op (scrollTo clamps to
 * the real range on its own).
 *
 * ⤒/⤓ ("arrow to bar"), not plain ↑/↓ — these two only ever go all the
 * way to one end, never partway, so the glyph itself should read as
 * "hits the wall," leaving the bare arrows free for a future pair of
 * page-at-a-time buttons that actually deserve them.
 */
export function renderScrollNavHtml(): string {
  return `<nav class="scroll-nav" aria-label="Quick scroll">
<button type="button" id="scroll-top" class="scroll-nav-button" title="Scroll to top" aria-label="Scroll to top">⤒</button>
<button type="button" id="scroll-bottom" class="scroll-nav-button" title="Scroll to bottom" aria-label="Scroll to bottom">⤓</button>
</nav>`
}
