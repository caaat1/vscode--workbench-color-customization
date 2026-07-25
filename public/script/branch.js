// Closes (or opens) every <details> in one pass — letter-groups and
// nested branch-details alike, at any depth, since a branch is never
// anything more than a <details> now (see webviewRender/branch.ts).
// Bypasses animateDisclosure below entirely (bulk toggling is instant,
// not animated — every row easing open/closed at once reads as chaos,
// not polish), but still has to clear animatingDetails for anything it
// interrupts mid-animation — otherwise that entry's own pending
// setTimeout is the only thing left to eventually clear it, and a click
// on that same row in the meantime silently does nothing until it does.
const collapseAllButton = document.getElementById('collapse-all')
if (collapseAllButton) {
  collapseAllButton.addEventListener('click', () => {
    document.querySelectorAll('details[open]').forEach((details) => {
      details.removeAttribute('open')
      animatingDetails.delete(details)
    })
  })
}
const expandAllButton = document.getElementById('expand-all')
if (expandAllButton) {
  expandAllButton.addEventListener('click', () => {
    document.querySelectorAll('details:not([open])').forEach((details) => {
      details.setAttribute('open', '')
      animatingDetails.delete(details)
    })
  })
}

// Smooth open/close for every disclosure row (letter-groups and nested
// branch-details alike) — the triangle above already animates its own
// rotation (page.css); this makes the content it reveals ease open/
// closed too, instead of the browser's native instant display flip.
//
// A plain height transition between two concrete pixel values — not the
// newer ::details-content/interpolate-size CSS-only route. That one was
// tried first and had to be reverted: in real testing it didn't just fail
// to animate, it left content permanently stuck closed on any
// script- or click-triggered toggle, even though every individual
// feature it depends on (::details-content, interpolate-size,
// transition-behavior: allow-discrete) independently reported as
// supported. Animating a concrete-to-concrete height, by contrast, needs
// nothing modern in the engine at all — it's been supported for well
// over a decade — so there's no older-engine case to fall back for. If
// this script fails to load or attach for any reason, clicking a summary
// still falls through to the browser's own default instant toggle,
// exactly as it does today.
//
// Cleanup is a plain setTimeout matching the animation's own configured
// duration, not animation.finished — the promise-based signal is the
// more "correct"-looking option, but a duration we chose ourselves is
// something we can already predict exactly, with no dependency on
// however reliably a given engine settles that promise.
const DISCLOSURE_TRANSITION_MS = 100 // keep in sync with --disclosure-transition-duration (page.css)
const animatingDetails = new Set()

function animateDisclosure(details, content, opening) {
  if (animatingDetails.has(details)) {
    return
  }
  animatingDetails.add(details)
  // Closing never races anything — `open` only flips at the very end,
  // once content is already back to 0px, so there's nothing else to
  // clamp first. Opening does: setting details.open = true is what makes
  // previously-hidden content start rendering at all, and if that happens
  // before content is already height-constrained, the browser can paint
  // it at full natural height for a frame before .animate() below gets a
  // chance to apply its own first keyframe — which is exactly what made
  // opening look instant while closing looked smooth. Applying the 0px
  // clamp before flipping `open` means the very first frame this content
  // is ever visible in is already clamped, so there's no full-height
  // frame left to flash.
  content.style.overflow = 'hidden'
  if (opening) {
    content.style.height = '0px'
    details.open = true
  }
  const startHeight = opening ? 0 : content.getBoundingClientRect().height
  const endHeight = opening ? content.scrollHeight : 0
  // fill: 'forwards' is what makes this not twitch — without it, the
  // instant the animation's active phase ends (t=DISCLOSURE_TRANSITION_MS)
  // its effect stops applying and the element reverts to its underlying
  // style, which for opening is still the inline height: 0px set above
  // (not cleaned up until the setTimeout below runs) — a real, if brief,
  // snap back to 0 between "animation logically finished" and "cleanup
  // JS actually executed", not merely a rounding/timing illusion.
  // 'forwards' holds the animation's own last keyframe across that gap
  // instead; animation.cancel() below is what releases that hold once
  // cleanup has taken over via the (now-matching) inline style.
  const animation = content.animate(
    [{ height: `${startHeight}px` }, { height: `${endHeight}px` }],
    { duration: DISCLOSURE_TRANSITION_MS, easing: 'ease-out', fill: 'forwards' }
  )
  setTimeout(() => {
    animation.cancel()
    content.style.overflow = ''
    content.style.height = ''
    if (!opening) {
      details.open = false
    }
    animatingDetails.delete(details)
  }, DISCLOSURE_TRANSITION_MS)
}

for (const summary of document.querySelectorAll(
  '.letter-group > summary, .branch-details > summary'
)) {
  const details = summary.parentElement
  const content = summary.nextElementSibling
  if (!details || !(content instanceof HTMLElement)) {
    continue
  }
  summary.addEventListener('click', (event) => {
    event.preventDefault()
    animateDisclosure(details, content, !details.open)
  })
}
