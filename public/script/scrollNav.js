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
