// Fixed, short duration rather than native `scroll-behavior: smooth` —
// native smooth scroll tends to scale its duration with distance, which
// reads as sluggish on a long expanded tree; a fixed fast animation feels
// the same regardless of how far there is to travel.
const SCROLL_DURATION_MS = 300

// Takes a function, not a plain number — re-reading the target on every
// frame rather than freezing it at the start matters specifically for
// scroll-to-bottom: the footer's letter-jump row can change how many
// buttons it holds (and, if it wraps, how many lines that takes) as you
// approach the bottom, changing the page's real scrollHeight mid-flight.
// A frozen target left the eased curve heading for a stale destination,
// so the final frame(s) visibly corrected to wherever scrollTo's own
// clamping actually landed instead of where the curve predicted —
// reading as an abrupt stop. scroll-to-top has no equivalent problem (0
// never moves), but takes the same function shape for one consistent
// call site below.
//
// Re-reading the target alone isn't enough on its own, though — it stops
// the animation from landing short, but a target that jumps *mid-flight*
// (the instant the debounced letter-jump rebuild fires) still makes the
// eased position jump with it, which reads as a bounce rather than a
// stop. activeScrollAnimations is what actually prevents that: while an
// animation is in flight, handleScrollOrResize below skips scheduling
// that rebuild entirely, so the target genuinely cannot move mid-flight
// from that cause. reserveLetterJumpRowHeight (further down) has since
// closed the single most common way this used to bite — the row
// collapsing to zero height the instant its last button disappears,
// which used to be exactly what "changed the page's real scrollHeight"
// above — so in the ordinary case the eventual rebuild below no longer
// changes anything at all. What's left for this suppression to actually
// guard against is narrower but still real: a row that's wrapped onto a
// second line shrinking back to one (still a real height change past
// what's reserved), and anything else entirely unrelated to letter-jump
// buttons that might resize the page mid-animation — a window resize, a
// keyboard-driven branch expand/collapse. One authoritative rebuild runs
// once the count returns to 0, covering whatever got skipped while
// animating.
let activeScrollAnimations = 0

function smoothScrollTo(getTargetY) {
  activeScrollAnimations++
  const startY = window.scrollY
  const startTime = performance.now()

  function step(now) {
    const progress = Math.min((now - startTime) / SCROLL_DURATION_MS, 1)
    // Ease-out cubic: fast start, gentle settle, rather than the
    // mechanical feel of a linear scroll over a fixed duration.
    const eased = 1 - (1 - progress) ** 3
    const distance = getTargetY() - startY
    window.scrollTo(0, startY + distance * eased)
    if (progress < 1) {
      requestAnimationFrame(step)
      return
    }
    activeScrollAnimations--
    if (activeScrollAnimations === 0) {
      updateMastheadLetterJumpButtons()
      updateFooterLetterJumpButtons()
      // The rebuild just above can still, on occasion, change the page's
      // height — reserveLetterJumpRowHeight means arriving at the true
      // bottom (nothing left below the footer to point at) no longer
      // shrinks the row to nothing, but a row easing back from two lines
      // to one still can. Were that to land *after* the final scrollTo
      // above already set the resting position against the taller,
      // pre-shrink page, the browser would auto-clamp the now-too-large
      // scrollY to whatever the new, shorter scrollHeight allows — a
      // bounce that can leave the real bottom short of fully in view. One
      // more, plain (not eased — there's nothing left to animate toward,
      // just a resting position to correct) scrollTo against the
      // now-current target closes that gap on the rare occasion it's
      // still needed, and is a harmless no-op the rest of the time.
      window.scrollTo(0, getTargetY())
    }
  }
  requestAnimationFrame(step)
}

const scrollTopButton = document.getElementById('scroll-top')
if (scrollTopButton) {
  scrollTopButton.addEventListener('click', () => {
    smoothScrollTo(() => 0)
  })
}

const scrollBottomButton = document.getElementById('scroll-bottom')
if (scrollBottomButton) {
  scrollBottomButton.addEventListener('click', () => {
    // scrollTo always clamps to the real max, so overshooting the target
    // on purpose is safe — no need to subtract the viewport height.
    smoothScrollTo(() => document.documentElement.scrollHeight)
  })
}

// A "page" is deliberately less than a full viewport height, not exactly
// one — a little overlap with what was already visible keeps the reader's
// place recognizable across the jump, the same reason native PageUp/
// PageDown don't scroll a full viewport either. Computed fresh on each
// click (window.innerHeight can change between clicks, e.g. a resize),
// but frozen for the duration of any one animation — unlike scroll-to-
// bottom's target, a page step doesn't depend on content that can grow or
// shrink mid-flight, so there's no equivalent staleness risk to guard
// against here.
const PAGE_SCROLL_FRACTION = 0.85

const scrollPageUpButton = document.getElementById('scroll-page-up')
if (scrollPageUpButton) {
  scrollPageUpButton.addEventListener('click', () => {
    const target = window.scrollY - window.innerHeight * PAGE_SCROLL_FRACTION
    smoothScrollTo(() => target)
  })
}

const scrollPageDownButton = document.getElementById('scroll-page-down')
if (scrollPageDownButton) {
  scrollPageDownButton.addEventListener('click', () => {
    const target = window.scrollY + window.innerHeight * PAGE_SCROLL_FRACTION
    smoothScrollTo(() => target)
  })
}

// A few px of slack rather than an exact 0 — avoids both buttons visibly
// flickering in and out right at the boundary from sub-pixel scroll
// rounding.
const SCROLL_EDGE_SLACK_PX = 4

// Each button only shows when there's actually somewhere left for it to
// take you — the top-bound pair (scroll-top, scroll-page-up) stay hidden
// already at the top, the bottom-bound pair (scroll-bottom, scroll-page-
// down) stay hidden already at the bottom, and with nothing to scroll at
// all (a short, mostly-collapsed tree) all four stay hidden together.
function updateScrollNavVisibility() {
  const scrollY = window.scrollY
  const maxScrollY = document.documentElement.scrollHeight - window.innerHeight
  const atTop = scrollY <= SCROLL_EDGE_SLACK_PX
  const atBottom = maxScrollY - scrollY <= SCROLL_EDGE_SLACK_PX
  if (scrollTopButton) {
    scrollTopButton.classList.toggle('hidden', atTop)
  }
  if (scrollPageUpButton) {
    scrollPageUpButton.classList.toggle('hidden', atTop)
  }
  if (scrollBottomButton) {
    scrollBottomButton.classList.toggle('hidden', atBottom)
  }
  if (scrollPageDownButton) {
    scrollPageDownButton.classList.toggle('hidden', atBottom)
  }
}

// One jump button per letter-group whose own header has scrolled up
// behind the sticky masthead, or down behind the sticky footer —
// appended into masthead.ts's #letter-jump-buttons and footer.ts's
// #footer-letter-jump-buttons respectively. letterGroups is built once,
// up front, and shared by both: DOM order already matches alphabetical
// order (see branch.ts's groupByFirstLetter), so no separate sorting is
// needed either here or when either row of buttons renders.
const letterJumpContainer = document.getElementById('letter-jump-buttons')
const footerLetterJumpContainer = document.getElementById(
  'footer-letter-jump-buttons'
)
const masthead = document.querySelector('.page')
const footer = document.querySelector('.services')

// .scroll's own `bottom` (scroll.css) starts as a static fallback, but
// needs to actually clear the sticky footer's real height, not guess it —
// that height varies (whether the commitMode/coverage captions render,
// whether the footer's own letter-jump row has wrapped to more than one
// line) and .scroll carries an explicit z-index that always paints above
// .services regardless of DOM order (.services relies on merely being
// last in the DOM for its own stacking — see its own comment in
// page.css — which only wins against other z-index:auto siblings, not
// one like .scroll with an explicit value). Undershoot this and the
// scroll buttons — real and clickable even while "hidden" only means
// opacity/pointer-events off, see .scroll-button.hidden — sit on top of
// the footer's own settings/menu buttons, silently swallowing their
// clicks for as long as the page stays tall enough to be scrollable.
const SCROLL_NAV_FOOTER_GAP_PX = 8
const scrollNav = document.querySelector('.scroll')

function updateScrollNavOffset() {
  if (!(scrollNav instanceof HTMLElement) || !footer) {
    return
  }
  // The footer's real top edge relative to the viewport right now, not
  // its height — height alone only works if the footer is genuinely
  // flush against the true viewport bottom (sticky fully engaged, no
  // other offset in play), and assuming that turned out wrong in
  // practice (confirmed in real testing: a height-derived offset left
  // .scroll overlapping the footer's entire height, not just falling
  // short by some margin). Reading the footer's own top position instead
  // has no such assumption baked in — it's correct regardless of why the
  // footer ends up where it does.
  const footerTop = footer.getBoundingClientRect().top
  scrollNav.style.bottom = `${window.innerHeight - footerTop + SCROLL_NAV_FOOTER_GAP_PX}px`
}

// Observing footer directly (not just relying on the documentElement
// ResizeObserver further down, which fires for this too, since the
// footer's own growth is a real document-height change) — belt and
// braces, and it means this offset self-corrects the moment the footer's
// own content changes for any reason, independent of scroll/resize
// timing. Not called yet here, though — see the comment at its actual
// first call, near the bottom of this file, on why.
if (scrollNav && footer) {
  new ResizeObserver(updateScrollNavOffset).observe(footer)
}

const letterGroups = []
for (const details of document.querySelectorAll('.letter-group')) {
  const summary = details.querySelector(':scope > summary')
  if (summary) {
    letterGroups.push({
      summary,
      letter: details.querySelector('.letter')?.textContent ?? '',
    })
  }
}

// Measured once, synchronously, right at this script's own initial
// setup — not reactively the first time a real button happens to appear
// (tried first). A reactive measurement left exactly one transition
// unprotected: page load's still-collapsed tree revealing its very first
// hidden letter, whether via "Expand all" or a single row's own
// disclosure, had nothing yet reserved to prevent it, so that first
// appearance still jerked. A throwaway probe button, briefly appended
// into whichever container exists then immediately removed — all
// synchronously, so nothing ever actually paints with it present —
// gets the real number up front instead. The container's own rect, not
// the probe's — .toggle-all-button carries a real margin-bottom
// (page.css), which getBoundingClientRect never includes for the button
// itself but does contribute to the container's own rendered footprint
// whenever a button is actually in it; measuring the button alone would
// undershoot by exactly that margin, leaving a smaller but still real
// residual jerk. Same "read the actual geometry rather than assume it"
// approach updateScrollNavOffset already uses elsewhere in this file.
// Shared across both the masthead's and the footer's own row — same
// button class, same real height either way, so one measurement covers
// both; reserving it on the masthead's row too is harmless even though
// nothing there ever collapses on its own (that row also always holds
// the Collapse/Expand-all toggle buttons).
let letterJumpButtonRowHeight = null

function measureLetterJumpButtonRowHeight() {
  if (letterGroups.length === 0) {
    return
  }
  const container = footerLetterJumpContainer ?? letterJumpContainer
  if (!container) {
    return
  }
  const probe = document.createElement('button')
  probe.type = 'button'
  probe.className = 'toggle-all-button letter-jump-button'
  probe.textContent = 'A'
  container.append(probe)
  letterJumpButtonRowHeight = container.getBoundingClientRect().height
  probe.remove()
  if (letterJumpContainer) {
    letterJumpContainer.style.minHeight = `${letterJumpButtonRowHeight}px`
  }
  if (footerLetterJumpContainer) {
    footerLetterJumpContainer.style.minHeight = `${letterJumpButtonRowHeight}px`
  }
}

// Shared by both the masthead and footer rows below — only the "is this
// one hidden" test and the scroll target differ between the two, so
// those are the only two things each caller passes in. Rebuilt from
// scratch on every check rather than diffed against whatever's already
// there: the list is at most a couple dozen buttons, cheap enough to
// just recreate outright, and it means this never needs a second
// state-tracking scheme alongside the geometry check itself.
function buildLetterJumpButtons(container, isHidden, computeScrollTarget) {
  if (!container || letterGroups.length === 0) {
    return
  }
  container.replaceChildren()
  for (const { summary, letter } of letterGroups) {
    // A search-filtered-out letter-group (search.js) is display: none, so
    // its own rect collapses to all-zero — a zero rect can accidentally
    // satisfy either isHidden test below even though nothing was ever
    // actually scrolled, producing a jump button whose computed target
    // (from that same zero rect) lands back near wherever the page
    // already is, reading as a no-op. summary.parentElement is the
    // .letter-group <details> itself (see letterGroups above), the exact
    // element search.js toggles this class on. Skipping it here treats a
    // filtered-out group as if it weren't in the tree at all for jump-
    // button purposes, which is also the behavior that actually makes
    // sense: jumping to a letter search has already ruled out isn't a
    // real destination.
    if (summary.parentElement?.classList.contains('search-hidden')) {
      continue
    }
    const summaryRect = summary.getBoundingClientRect()
    if (!isHidden(summaryRect)) {
      continue
    }
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'toggle-all-button letter-jump-button'
    button.textContent = letter
    button.title = `Jump to ${letter}`
    button.addEventListener('click', () => {
      // smoothScrollTo expects a function it can call fresh on every
      // frame (see its own comment), not a pre-computed number — calling
      // computeScrollTarget eagerly here handed it a number instead,
      // which threw "getTargetY is not a function" the instant the
      // animation's first frame tried to call it.
      smoothScrollTo(() => computeScrollTarget(summary.getBoundingClientRect()))
    })
    container.append(button)
  }
}

// Adding a letter-jump button can itself grow the bar it's added to
// (wrapping onto another line), which can hide more letters, which can
// need more buttons. Left alone, that growth is exactly the kind of
// resize the ResizeObserver below reacts to, so it converges eventually
// — but only across however many further, asynchronous callbacks that
// takes, which measurably let a click land mid-settle: confirmed by
// tracing an actual run where the bar's own height was still climbing
// across three separate callback firings (116px, then 174px, then
// 203px) before stabilizing, and a click landing in that window
// computed a real, wrong scroll target from a stale height. Iterating
// here to a fixed point synchronously means a call to this always
// returns fully converged, with nothing left to settle later.
const MAX_LETTER_JUMP_ITERATIONS = 5

function updateLetterJumpButtonsUntilStable(bar, rebuild) {
  if (!bar) {
    return
  }
  let previousHeight = null
  for (let i = 0; i < MAX_LETTER_JUMP_ITERATIONS; i++) {
    const height = bar.getBoundingClientRect().height
    if (height === previousHeight) {
      return
    }
    previousHeight = height
    rebuild()
  }
}

// Both bars' buttons land here — a footer button doesn't just barely
// reveal its letter-group above the footer, it brings it all the way up
// to the same reading position a masthead button would, right below the
// masthead. Which letters get a button in which bar still depends on
// that bar's own geometry (see the two isHidden tests below); only the
// destination once you click is shared and always the top of the list.
function computeTopOfListScrollTarget(summaryRect) {
  const mastheadHeight = masthead ? masthead.getBoundingClientRect().height : 0
  return summaryRect.top + window.scrollY - mastheadHeight
}

function updateMastheadLetterJumpButtons() {
  updateLetterJumpButtonsUntilStable(masthead, () => {
    const mastheadRect = masthead.getBoundingClientRect()
    buildLetterJumpButtons(
      letterJumpContainer,
      (summaryRect) => summaryRect.bottom <= mastheadRect.bottom,
      computeTopOfListScrollTarget
    )
  })
}

function updateFooterLetterJumpButtons() {
  updateLetterJumpButtonsUntilStable(footer, () => {
    const footerRect = footer.getBoundingClientRect()
    buildLetterJumpButtons(
      footerLetterJumpContainer,
      (summaryRect) => summaryRect.top >= footerRect.top,
      computeTopOfListScrollTarget
    )
  })
}

// Rebuilding either letter-jump row on every single 'scroll' event
// (rather than the settled position only) looks fine for an ordinary
// scroll, but smoothScrollTo above fires a fresh 'scroll' event on every
// rAF tick of its own ~300ms animation, and the set of hidden letters
// genuinely does change continuously as that plays out — rebuilding a
// whole row every ~16ms reads as a rapid-fire blink instead of one clean
// update. This debounce is what keeps each rebuild to a single pass,
// once scrolling has actually stopped, rather than trying to make one
// running the whole time look smooth. updateScrollNavVisibility doesn't
// need the same treatment: it only toggles a class on four already-
// existing elements, nothing is ever created or destroyed, so there's no
// flicker to debounce.
const LETTER_JUMP_UPDATE_DEBOUNCE_MS = 50
let letterJumpUpdateTimer = null

function scheduleLetterJumpUpdate() {
  if (letterJumpUpdateTimer !== null) {
    clearTimeout(letterJumpUpdateTimer)
  }
  letterJumpUpdateTimer = setTimeout(() => {
    letterJumpUpdateTimer = null
    updateMastheadLetterJumpButtons()
    updateFooterLetterJumpButtons()
  }, LETTER_JUMP_UPDATE_DEBOUNCE_MS)
}

function handleScrollOrResize() {
  updateScrollNavVisibility()
  updateScrollNavOffset()
  // Skipped while an animated scroll is in flight — see
  // activeScrollAnimations at smoothScrollTo, which runs one authoritative
  // rebuild itself once the animation actually settles instead.
  if (activeScrollAnimations === 0) {
    scheduleLetterJumpUpdate()
  }
}

if (
  scrollTopButton ||
  scrollPageUpButton ||
  scrollPageDownButton ||
  scrollBottomButton ||
  letterJumpContainer ||
  footerLetterJumpContainer
) {
  window.addEventListener('scroll', handleScrollOrResize, {
    passive: true,
  })
  // Catches every other way the page's height can change that scroll
  // alone wouldn't — a branch expanding/collapsing (including via a
  // bulk toggle-all action, which toggles many at once without
  // necessarily firing a 'toggle' event per branch), a window resize,
  // content still settling right after load. ResizeObserver doesn't
  // care why the size changed, only that it did, so it covers all of
  // those with one listener instead of hunting down each individual
  // cause — and doubles as exactly the trigger the letter-jump buttons
  // need too, since a branch resizing is the same thing that moves
  // letter-group headers in and out from behind the masthead or footer.
  new ResizeObserver(handleScrollOrResize).observe(document.documentElement)
  // Initial paint bypasses the debounce entirely — there's no rapid-fire
  // scroll event stream to protect against yet, just a one-time correct
  // starting state to establish immediately.
  updateScrollNavVisibility()
  // Ahead of the two calls below, deliberately — the whole point is
  // having the row's height already reserved before either one ever
  // builds a real button for the first time, not after.
  measureLetterJumpButtonRowHeight()
  updateMastheadLetterJumpButtons()
  updateFooterLetterJumpButtons()
  // Deliberately last, not alongside updateScrollNavVisibility() above —
  // on a tall enough tree, even at the initial scroll position, most of
  // the alphabet already qualifies as "behind the footer" (see
  // updateFooterLetterJumpButtons' own isHidden test), so that call can
  // populate #footer-letter-jump-buttons with enough buttons to wrap onto
  // a second line, growing the footer *after* an earlier measurement
  // would have already snapshotted its height. Reading the footer's
  // height only once every contributor to it has already run for this
  // first paint is what makes this correct from frame one, rather than
  // depending on the footer ResizeObserver's own (correct, but
  // asynchronous) catch-up firing before anyone tries to click through
  // the gap it would otherwise leave open.
  updateScrollNavOffset()
}
