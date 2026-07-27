// Free-text filter over the whole property tree — matches the query
// against each leaf's data-search-text (baked in at render time, see
// leaf.ts: the leaf's full dotted key plus its description, already
// lowercased), hides whatever doesn't match, and force-opens any
// branch/letter-group that still contains a visible match. Bypasses
// animateDisclosure entirely (branch.js) — same reasoning as that file's
// own bulk toggle-all: a per-keystroke height animation on every affected
// row would read as chaos, not polish, so this flips `open` directly.
const searchInput = document.getElementById('search-input')
// Not `propertyList` — branch.js already declares a top-level const by
// that exact name, and every classic <script> tag on this page shares one
// global lexical scope (see menu.js's own comment on the same gotcha,
// re: vscodeApi), so reusing it here would throw a SyntaxError and this
// entire script would fail to run a single statement.
const searchPropertyList = document.getElementById('property-list')
const noMatchesMessage = document.getElementById('search-no-matches')

// Cheap enough to run on every keystroke unfiltered, but a short debounce
// avoids doing a full tree pass on every single one during a fast paste
// or a held backspace — same idea as scroll.js's own
// LETTER_JUMP_UPDATE_DEBOUNCE_MS, just for this feature's own trigger.
const SEARCH_DEBOUNCE_MS = 100

// The open/closed state of every <details> right before the very first
// non-empty query this search box has seen since it was last cleared —
// restored exactly when the box empties again. Same snapshot/restore idea
// branch.js's own partialSnapshot uses for "expand partially"/"collapse
// partially", just keyed to search start/end instead of a toggle click.
let preSearchSnapshot = null
let searchActive = false

// Not `getAllDetails` — same shared-global-scope collision risk as
// `propertyList` above; branch.js already has a function by this name.
function collectAllDetails() {
  return document.querySelectorAll('details')
}

function beginSearch() {
  searchActive = true
  preSearchSnapshot = new Set()
  for (const details of collectAllDetails()) {
    if (details.open) {
      preSearchSnapshot.add(details)
    }
  }
}

function endSearch() {
  searchActive = false
  if (searchPropertyList) {
    for (const hidden of searchPropertyList.querySelectorAll(
      '.search-hidden'
    )) {
      hidden.classList.remove('search-hidden')
    }
  }
  if (preSearchSnapshot) {
    for (const details of collectAllDetails()) {
      details.open = preSearchSnapshot.has(details)
    }
  }
  preSearchSnapshot = null
  if (noMatchesMessage) {
    noMatchesMessage.classList.add('hidden')
  }
}

// One leaf or branch <li> (see branch.ts's toEntries, which interleaves
// the two under one shared parent <ul>) — returns whether it, or anything
// beneath it, still matches. A branch never carries its own
// data-search-text (nothing in it would be more specific than the union
// of its own children's), so its visibility is purely a function of
// whether any child survived.
function filterEntry(li, query) {
  if (li.classList.contains('leaf')) {
    const matches = (li.dataset.searchText ?? '').includes(query)
    li.classList.toggle('search-hidden', !matches)
    return matches
  }
  const details = li.querySelector(':scope > details.branch-details')
  const ul = details?.querySelector(':scope > ul')
  const anyVisible = ul ? filterList(ul, query) : false
  li.classList.toggle('search-hidden', !anyVisible)
  if (anyVisible) {
    details.open = true
  }
  return anyVisible
}

function filterList(ul, query) {
  let anyVisible = false
  for (const li of ul.children) {
    if (filterEntry(li, query)) {
      anyVisible = true
    }
  }
  return anyVisible
}

// Same fade-instead-of-jump technique branch.js's own bulk toggle-all
// uses, and for the same reason: a query can change how much of the tree
// is visible all at once (many rows appearing/disappearing together),
// and animating that height directly the way a single row's own
// disclosure does would mean tracking a height transition across however
// many rows changed at once — reads as chaos, not polish. Fading
// #property-list out, flipping every visibility class while invisible,
// then fading back in sidesteps that entirely, exactly like
// animateBulkToggle does — not reused directly, though: that function
// carries its own click-specific concerns (the toggle buttons' own
// label refresh, a bulkAnimating flag that just ignores a second call
// outright), neither of which fits search firing repeatedly while
// typing. A later call arriving mid-fade here cancels whatever's in
// flight and restarts cleanly instead — search's debounce (below) can
// still let two calls land close enough to overlap on a natural typing
// pause, and unlike a discrete click, silently ignoring the newer one
// would mean the box no longer matches what's actually shown.
const SEARCH_FADE_MS = 120
let searchFadeAnimation = null
let searchFadeGeneration = 0

function animateSearchApply(applyFilter) {
  if (!(searchPropertyList instanceof HTMLElement)) {
    applyFilter()
    return
  }
  searchFadeAnimation?.cancel()
  const generation = ++searchFadeGeneration
  searchFadeAnimation = searchPropertyList.animate(
    [{ opacity: 1 }, { opacity: 0 }],
    { duration: SEARCH_FADE_MS, easing: 'ease-out', fill: 'forwards' }
  )
  setTimeout(() => {
    // A newer call already took over — its own timeout owns finishing
    // this from here, so stop rather than double-apply or race it.
    if (generation !== searchFadeGeneration) {
      return
    }
    searchFadeAnimation?.cancel()
    applyFilter()
    searchFadeAnimation = searchPropertyList.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: SEARCH_FADE_MS, easing: 'ease-out', fill: 'forwards' }
    )
    setTimeout(() => {
      if (generation !== searchFadeGeneration) {
        return
      }
      searchFadeAnimation?.cancel()
      searchPropertyList.style.opacity = ''
      searchFadeAnimation = null
    }, SEARCH_FADE_MS)
  }, SEARCH_FADE_MS)
}

function applySearch(rawQuery) {
  if (!searchPropertyList) {
    return
  }
  animateSearchApply(() => {
    const query = rawQuery.trim().toLowerCase()
    if (query === '') {
      if (searchActive) {
        endSearch()
      }
      return
    }
    if (!searchActive) {
      beginSearch()
    }
    let anyMatch = false
    for (const letterGroup of searchPropertyList.querySelectorAll(
      ':scope > details.letter-group'
    )) {
      const ul = letterGroup.querySelector(':scope > ul')
      const visible = ul ? filterList(ul, query) : false
      letterGroup.classList.toggle('search-hidden', !visible)
      if (visible) {
        letterGroup.open = true
        anyMatch = true
      }
    }
    if (noMatchesMessage) {
      noMatchesMessage.classList.toggle('hidden', anyMatch)
    }
  })
}

if (searchInput && searchPropertyList) {
  let debounceTimer = null
  searchInput.addEventListener('input', () => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer)
    }
    const value = searchInput.value
    debounceTimer = setTimeout(() => {
      debounceTimer = null
      applySearch(value)
    }, SEARCH_DEBOUNCE_MS)
  })
}
