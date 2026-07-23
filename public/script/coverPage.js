// Dismiss-on-click for the cover page (see webviewRender/page.ts) — a
// visualization aid, not a production feature. Independent of the loading
// veil: the veil hides itself automatically once branchesView.js/
// leavesView.js finish wiring up (see veil.js), this only ever hides from
// a click, and sits one z-index layer below it (page.css's
// --z-index--max/--z-index--min comment) so the veil still wins if both
// happen to be visible at once.
const coverPage = document.getElementById('cover-page')
if (coverPage) {
  coverPage.addEventListener('click', () => {
    coverPage.classList.add('hidden')
  })
}
