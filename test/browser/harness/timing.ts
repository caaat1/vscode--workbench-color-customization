// Named settle margins for this app's own real animation/debounce
// durations — branch.js's BULK_TOGGLE_FADE_MS (two 120ms legs),
// search.js's SEARCH_DEBOUNCE_MS + two SEARCH_FADE_MS legs, scroll.js's
// SCROLL_DURATION_MS and LETTER_JUMP_UPDATE_DEBOUNCE_MS — not arbitrary
// numbers, so a slow CI runner never flakes on a hair-thin margin, and
// each wait documents what it's actually settling.
export const BULK_TOGGLE_SETTLE_MS = 400
export const SEARCH_SETTLE_MS = 400
export const SCROLL_ANIMATION_SETTLE_MS = 500
export const LETTER_JUMP_REBUILD_SETTLE_MS = 150
export const SCROLL_EVENT_SETTLE_MS = 80
