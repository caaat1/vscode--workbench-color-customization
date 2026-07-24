/**
 * Small and unconditional for now, by design — always rendered rather than
 * only appearing once the page is actually tall enough to scroll. Clicking
 * either while already at that end is a harmless no-op (scrollTo clamps to
 * the real range on its own).
 */
export function renderScrollNavHtml(): string {
  return `<nav class="scroll-nav" aria-label="Quick scroll">
<button type="button" id="scroll-top" class="scroll-nav-button" title="Scroll to top" aria-label="Scroll to top">↑</button>
<button type="button" id="scroll-bottom" class="scroll-nav-button" title="Scroll to bottom" aria-label="Scroll to bottom">↓</button>
</nav>`
}
