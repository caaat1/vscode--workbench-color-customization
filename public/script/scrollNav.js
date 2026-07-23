// Fixed, short duration rather than native `scroll-behavior: smooth` —
// native smooth scroll tends to scale its duration with distance, which
// reads as sluggish on a long expanded tree; a fixed fast animation feels
// the same regardless of how far there is to travel.
const SCROLL_DURATION_MS = 300

function smoothScrollTo(targetY) {
  const startY = window.scrollY
  const distance = targetY - startY
  const startTime = performance.now()

  function step(now) {
    const progress = Math.min((now - startTime) / SCROLL_DURATION_MS, 1)
    // Ease-out cubic: fast start, gentle settle, rather than the
    // mechanical feel of a linear scroll over a fixed duration.
    const eased = 1 - (1 - progress) ** 3
    window.scrollTo(0, startY + distance * eased)
    if (progress < 1) {
      requestAnimationFrame(step)
    }
  }
  requestAnimationFrame(step)
}

const scrollTopButton = document.getElementById('scroll-top')
if (scrollTopButton) {
  scrollTopButton.addEventListener('click', () => {
    smoothScrollTo(0)
  })
}

const scrollBottomButton = document.getElementById('scroll-bottom')
if (scrollBottomButton) {
  scrollBottomButton.addEventListener('click', () => {
    // scrollTo always clamps to the real max, so overshooting the target
    // on purpose is safe — no need to subtract the viewport height.
    smoothScrollTo(document.documentElement.scrollHeight)
  })
}

// A few px of slack rather than an exact 0 — avoids both buttons visibly
// flickering in and out right at the boundary from sub-pixel scroll
// rounding.
const SCROLL_EDGE_SLACK_PX = 4

// Each button only shows when there's actually somewhere left for it to
// take you — up stays hidden already at the top, down stays hidden
// already at the bottom, and with nothing to scroll at all (a short,
// mostly-collapsed tree) both stay hidden together.
function updateScrollNavVisibility() {
  const scrollY = window.scrollY
  const maxScrollY = document.documentElement.scrollHeight - window.innerHeight
  if (scrollTopButton) {
    scrollTopButton.classList.toggle('hidden', scrollY <= SCROLL_EDGE_SLACK_PX)
  }
  if (scrollBottomButton) {
    scrollBottomButton.classList.toggle(
      'hidden',
      maxScrollY - scrollY <= SCROLL_EDGE_SLACK_PX
    )
  }
}

if (scrollTopButton || scrollBottomButton) {
  window.addEventListener('scroll', updateScrollNavVisibility, {
    passive: true,
  })
  // Catches every other way the page's height can change that scroll
  // alone wouldn't — a branch expanding/collapsing (including via
  // Collapse all, which toggles many at once without necessarily firing
  // a 'toggle' event per branch), a window resize, content still
  // settling right after load. ResizeObserver doesn't care why the size
  // changed, only that it did, so it covers all of those with one
  // listener instead of hunting down each individual cause.
  new ResizeObserver(updateScrollNavVisibility).observe(
    document.documentElement
  )
  updateScrollNavVisibility()
}
