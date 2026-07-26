// State for the two toggle buttons below: every <details> on the page
// (letter-groups and nested branch-details alike, at any depth, since a
// branch is never anything more than a <details> now — see
// webviewRender/branch.ts) is either all collapsed, all expanded, or a
// mix. partialSnapshot remembers the last genuinely mixed configuration
// the user reached by toggling individual rows — null until that's ever
// happened once, a Set of exactly the <details> that were open in it
// from then on, even across later trips back to fully collapsed/
// expanded. Not persisted anywhere more permanent than this variable —
// it only needs to survive as long as the page does.
let partialSnapshot = null

function getAllDetails() {
  return document.querySelectorAll('details')
}

function classifyTreeState() {
  let anyOpen = false
  let anyClosed = false
  for (const details of getAllDetails()) {
    if (details.open) {
      anyOpen = true
    } else {
      anyClosed = true
    }
    if (anyOpen && anyClosed) {
      return 'partial'
    }
  }
  return anyOpen ? 'expanded' : 'collapsed'
}

const toggleButton1 = document.getElementById('toggle-button-1')
const toggleButton2 = document.getElementById('toggle-button-2')

// Called after every point where an individual <details> actually
// finishes opening or closing (both from summary clicks and from a
// toggle button restoring a snapshot) — bulk collapse/expand-all calls
// this too, but only to refresh the buttons, since going to a full
// extreme is never itself a new partial configuration worth remembering.
function onDisclosureSettled() {
  const state = classifyTreeState()
  if (state === 'partial') {
    partialSnapshot = new Set()
    for (const details of getAllDetails()) {
      if (details.open) {
        partialSnapshot.add(details)
      }
    }
  }
  updateToggleButtons(state)
}

// Each button only ever shows one of two labels across all three states
// (see test/sandbox/collapse-expand-buttons-state.json) — toggle-button-1
// reads "Collapse all" except when the tree is already fully collapsed,
// where its job flips to "Expand partially"; toggle-button-2 mirrors that
// against "Expand all" and "Collapse partially". Whichever of those two
// would be a no-op right now (nothing collapsed to expand back to, or no
// mixed configuration ever recorded yet) is hidden entirely rather than
// left clickable-but-inert.
function updateToggleButtons(state) {
  if (!toggleButton1 || !toggleButton2) {
    return
  }
  const hasSnapshot = partialSnapshot !== null
  if (state === 'collapsed') {
    toggleButton1.textContent = 'Expand partially'
    toggleButton1.classList.toggle('hidden', !hasSnapshot)
    toggleButton2.textContent = 'Expand all'
    toggleButton2.classList.remove('hidden')
  } else if (state === 'expanded') {
    toggleButton1.textContent = 'Collapse all'
    toggleButton1.classList.remove('hidden')
    toggleButton2.textContent = 'Collapse partially'
    toggleButton2.classList.toggle('hidden', !hasSnapshot)
  } else {
    toggleButton1.textContent = 'Collapse all'
    toggleButton1.classList.remove('hidden')
    toggleButton2.textContent = 'Expand all'
    toggleButton2.classList.remove('hidden')
  }
}

// Bulk toggling (both the two buttons below and restoring a snapshot)
// never animates individual rows through animateDisclosure — every row
// easing open/closed at once reads as chaos, not polish — but still has
// to clear animatingDetails for anything it interrupts mid-animation,
// otherwise that entry's own pending setTimeout is the only thing left
// to eventually clear it, and a click on that same row in the meantime
// silently does nothing until it does.
//
// What DOES animate is the whole #property-list fading out, the actual
// open/closed flip happening in a single instant while fully invisible,
// then fading back in — one coordinated motion regardless of how many
// rows change, rather than dozens of independently-timed per-row height
// animations racing at once. Flipping while opacity is already 0 sidesteps
// animateDisclosure's own "clamp height before flipping open" concern
// entirely: there's nothing visible to flash, so no frame-ordering care
// is needed here the way there is there.
const BULK_TOGGLE_FADE_MS = 120
const propertyList = document.getElementById('property-list')
let bulkAnimating = false

function animateBulkToggle(applyStateChange) {
  if (!(propertyList instanceof HTMLElement)) {
    applyStateChange()
    onDisclosureSettled()
    return
  }
  // A second click mid-fade is simply ignored rather than queued or
  // interrupted — the whole transition is well under a third of a second,
  // and there's no partial state to reconcile the way animateDisclosure's
  // per-row animatingDetails guard has to.
  if (bulkAnimating) {
    return
  }
  bulkAnimating = true
  const fadeOut = propertyList.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: BULK_TOGGLE_FADE_MS,
    easing: 'ease-out',
    fill: 'forwards',
  })
  setTimeout(() => {
    fadeOut.cancel()
    applyStateChange()
    onDisclosureSettled()
    const fadeIn = propertyList.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: BULK_TOGGLE_FADE_MS,
      easing: 'ease-out',
      fill: 'forwards',
    })
    setTimeout(() => {
      fadeIn.cancel()
      propertyList.style.opacity = ''
      bulkAnimating = false
    }, BULK_TOGGLE_FADE_MS)
  }, BULK_TOGGLE_FADE_MS)
}

if (toggleButton1) {
  toggleButton1.addEventListener('click', () => {
    animateBulkToggle(() => {
      if (classifyTreeState() === 'collapsed') {
        // Expand partially: only reachable while visible, i.e. only once
        // a snapshot exists — open exactly what it remembers. Everything
        // else is already closed, so nothing else needs touching.
        if (partialSnapshot) {
          for (const details of partialSnapshot) {
            details.setAttribute('open', '')
            animatingDetails.delete(details)
          }
        }
      } else {
        for (const details of getAllDetails()) {
          details.removeAttribute('open')
          animatingDetails.delete(details)
        }
      }
    })
  })
}
if (toggleButton2) {
  toggleButton2.addEventListener('click', () => {
    animateBulkToggle(() => {
      if (classifyTreeState() === 'expanded') {
        // Collapse partially: only reachable while visible, i.e. only once
        // a snapshot exists — everything is currently open, so only close
        // whatever the snapshot says wasn't part of it.
        if (partialSnapshot) {
          for (const details of getAllDetails()) {
            if (!partialSnapshot.has(details)) {
              details.removeAttribute('open')
              animatingDetails.delete(details)
            }
          }
        }
      } else {
        for (const details of getAllDetails()) {
          details.setAttribute('open', '')
          animatingDetails.delete(details)
        }
      }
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
    onDisclosureSettled()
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
      onDisclosureSettled()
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
