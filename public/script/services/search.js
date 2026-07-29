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
const searchResultCount = document.getElementById('search-result-count')
const searchClearButton = document.getElementById('search-clear')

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

// Wraps the literal, case-insensitive occurrence of `query` inside
// `element`'s own text in a <mark> — resets back to plain text whenever
// the query no longer matches there (including an empty query), so this
// is safe to call unconditionally on every name span on every filter
// pass rather than needing to track "was this previously highlighted"
// separately. element.textContent already flattens any previous <mark>
// wrapping back into one plain string, which is what makes this
// idempotent regardless of prior state. Returns whether it actually found
// (and highlighted) an occurrence — filterEntry below uses that to tell a
// "by name" match (something in the visible path is actually highlighted)
// from a "by description" one (nothing on the row explains why it's
// there, since a description is never rendered as visible text at all).
function highlightText(element, query) {
  const text = element.textContent ?? ''
  const index = query === '' ? -1 : text.toLowerCase().indexOf(query)
  if (index === -1) {
    element.textContent = text
    return false
  }
  const mark = document.createElement('mark')
  mark.className = 'search-match'
  mark.textContent = text.slice(index, index + query.length)
  element.replaceChildren(
    document.createTextNode(text.slice(0, index)),
    mark,
    document.createTextNode(text.slice(index + query.length))
  )
  return true
}

function endSearch() {
  searchActive = false
  if (searchPropertyList) {
    for (const hidden of searchPropertyList.querySelectorAll(
      '.search-hidden'
    )) {
      hidden.classList.remove('search-hidden')
    }
    for (const descriptionMatch of searchPropertyList.querySelectorAll(
      '.search-description-match'
    )) {
      descriptionMatch.classList.remove('search-description-match')
    }
    for (const nameSpan of searchPropertyList.querySelectorAll('.entry-name')) {
      highlightText(nameSpan, '')
    }
  }
  if (preSearchSnapshot) {
    for (const details of collectAllDetails()) {
      details.open = preSearchSnapshot.has(details)
    }
  }
  preSearchSnapshot = null
  if (searchResultCount) {
    searchResultCount.classList.add('hidden')
  }
}

// One leaf or branch <li> (see branch.ts's toEntries, which interleaves
// the two under one shared parent <ul>) — returns { total, byName }: how
// many *leaves* it contains that still match, and how many of those are
// explained by something actually highlighted somewhere in their own
// visible path (as opposed to a match that only exists in a leaf's
// description, never rendered as visible text at all — see highlightText).
// A leaf itself contributes { total: 1, byName: 0 or 1 }; a branch's own
// counts are purely the sum of its children's, since it never carries its
// own data-search-text (nothing in it would be more specific than the
// union of its own children's).
//
// ancestorNameMatched carries down whether some ancestor branch's own
// name span already got highlighted for this query — a leaf's visible
// name is only its own last segment (e.g. "foreground"), never the full
// dotted key data-search-text matched against below, so a query like
// "editor.foreground" only highlights the leaf's own span for its own
// half; "editor." only ever highlights an ancestor branch's span instead.
// Either one, anywhere in the path down to a given leaf, is what makes
// that leaf's own match a "by name" one rather than a silent
// "by description" one.
function filterEntry(li, query, ancestorNameMatched) {
  const nameSpan = li.querySelector('.entry-name')
  const ownNameMatched = nameSpan ? highlightText(nameSpan, query) : false
  const pathNameMatched = ancestorNameMatched || ownNameMatched
  if (li.classList.contains('leaf')) {
    const matches = (li.dataset.searchText ?? '').includes(query)
    li.classList.toggle('search-hidden', !matches)
    // Independent of pathNameMatched deliberately — tests the description
    // text itself (the name span's own title attribute, leaf.ts's
    // descriptionAttr) rather than inferring "must be description-only"
    // from "name didn't match." A leaf whose query matches both its name
    // and its description gets both the <mark> (from highlightText above)
    // and this row-level tint — the two are shown independent of each
    // other, not one instead of the other.
    const descriptionMatched = (nameSpan?.title ?? '')
      .toLowerCase()
      .includes(query)
    li.classList.toggle(
      'search-description-match',
      matches && descriptionMatched
    )
    if (!matches) {
      return { byName: 0, total: 0 }
    }
    return { byName: pathNameMatched ? 1 : 0, total: 1 }
  }
  const details = li.querySelector(':scope > details.branch-details')
  const ul = details?.querySelector(':scope > ul')
  const counts = ul
    ? filterList(ul, query, pathNameMatched)
    : { byName: 0, total: 0 }
  const anyVisible = counts.total > 0
  li.classList.toggle('search-hidden', !anyVisible)
  if (anyVisible) {
    details.open = true
  }
  return counts
}

function filterList(ul, query, ancestorNameMatched) {
  let total = 0
  let byName = 0
  for (const li of ul.children) {
    const counts = filterEntry(li, query, ancestorNameMatched)
    total += counts.total
    byName += counts.byName
  }
  return { byName, total }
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
    let totalMatches = 0
    let totalByName = 0
    for (const letterGroup of searchPropertyList.querySelectorAll(
      ':scope > details.letter-group'
    )) {
      const ul = letterGroup.querySelector(':scope > ul')
      // false — a letter-group heading (just a letter + a count + an
      // optional preview) is never itself a name span a query could
      // highlight, so there's no ancestor match to seed this with.
      const counts = ul ? filterList(ul, query, false) : { byName: 0, total: 0 }
      const visible = counts.total > 0
      letterGroup.classList.toggle('search-hidden', !visible)
      if (visible) {
        letterGroup.open = true
      }
      totalMatches += counts.total
      totalByName += counts.byName
    }
    if (searchResultCount) {
      const matchWord = totalMatches === 1 ? 'match' : 'matches'
      const byDescriptionOnly = totalMatches - totalByName
      // The breakdown only earns its keep when there's actually something
      // to explain — a plain count already says everything when every
      // match is visibly highlighted somewhere in its own path.
      searchResultCount.textContent =
        byDescriptionOnly > 0 && totalMatches > 0
          ? `${totalMatches} ${matchWord} (${totalByName} by name, ${byDescriptionOnly} by description)`
          : `${totalMatches} ${matchWord}`
      searchResultCount.classList.remove('hidden')
    }
  })
}

if (searchInput && searchPropertyList) {
  let debounceTimer = null

  // Tracks the field's own value, not the debounced filtering — showing
  // whenever there's text at all, regardless of focus, is the whole
  // reason this replaces the native cancel button (see services.css) in
  // the first place, so it can't be tied to that same debounce without
  // reintroducing a lag the native button never had either.
  function updateSearchClearVisibility() {
    if (searchClearButton) {
      searchClearButton.classList.toggle('hidden', searchInput.value === '')
    }
  }

  updateSearchClearVisibility()
  searchInput.addEventListener('input', () => {
    updateSearchClearVisibility()
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer)
    }
    const value = searchInput.value
    debounceTimer = setTimeout(() => {
      debounceTimer = null
      applySearch(value)
    }, SEARCH_DEBOUNCE_MS)
  })

  if (searchClearButton) {
    searchClearButton.addEventListener('click', () => {
      searchInput.value = ''
      updateSearchClearVisibility()
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer)
        debounceTimer = null
      }
      applySearch('')
      searchInput.focus()
    })
  }
}
