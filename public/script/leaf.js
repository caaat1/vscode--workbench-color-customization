// This page also loads branch.js and veil.js as separate classic
// <script> tags sharing one top-level lexical scope — redeclaring the
// identical top-level const/let in more than one of them throws a
// SyntaxError that silently kills whichever runs second, with no visible
// error at all (this is what broke every interaction in this file, Back
// included, back when branch.js also called acquireVsCodeApi() under
// the same `vscode` name). Named `vscodeApi` here to stay clear of that
// namespace regardless of what any sibling script declares.
const vscodeApi = window.vscode ?? (window.vscode = acquireVsCodeApi())

const colorEditor = document.getElementById('color-editor')
const commitMode = colorEditor.dataset.commitMode
const immediateDebounceMs = Number(colorEditor.dataset.immediateDebounceMs) || 0

// The exact literal colorData/branch.ts's DEFAULT_COLOR_VALUE writes to
// disk — kept as its own constant here since public/ is never bundled with
// src/, so this can't just import that one. Case-insensitive on input,
// same as the server-side re-check in colorBranchesPanel.ts; what actually
// gets posted is always this exact lowercase form.
const DEFAULT_VALUE = 'default'

function isDefaultValue(value) {
  return value.trim().toLowerCase() === DEFAULT_VALUE
}

const isReadOnly = colorEditor.dataset.readOnly === 'true'

if (isReadOnly) {
  document.querySelectorAll('.rgb-input').forEach((input) => {
    input.readOnly = true
  })
  document
    .querySelectorAll('.slider, .default-button, .remove-button')
    .forEach((control) => {
      control.disabled = true
    })
}

const editableInputs = isReadOnly
  ? []
  : [...document.querySelectorAll('.rgb-input')]

editableInputs.forEach((input) => {
  const li = input.closest('li')
  const sliders = li ? [...li.querySelectorAll('.slider')] : []
  const unsetAlpha = input.dataset.unsetAlpha

  // window.parseColorInput (script/services/representation.js — exposed
  // via window.*, not a bare identifier, so ESLint's no-undef doesn't
  // flag it; see that file's own comment) accepts hex, rgb(), or hsl()
  // interchangeably and resolves to a canonical 8-digit lowercase hex
  // string, or null if nothing recognized parses. Hex-shorthand
  // expansion, leading-# stripping, and the no-alpha-yet fallback to
  // this field's own unsetAlpha all live there now — this used to be its
  // own hex-only implementation of exactly that before representation
  // switching needed the identical resolution logic to also accept
  // rgb()/hsl().
  function normalize(value) {
    return window.parseColorInput(value, unsetAlpha)
  }

  // Sliders are rendered R, G, B, A in that order — reading/writing them by
  // position avoids needing a separate channel-lookup attribute.
  const syncSlidersFromHex = () => {
    const parsed = normalize(input.value)
    if (parsed === null) {
      return
    }
    sliders.forEach((slider, index) => {
      const offset = index * 2
      slider.value = String(parseInt(parsed.slice(offset, offset + 2), 16))
    })
  }

  const swatch = li ? li.querySelector('.swatch') : null

  const updatePreview = () => {
    if (input.value === '') {
      // Cleared deliberately, not a malformed value mid-typing — no red
      // border for a legitimate "remove this color" gesture. Rendered the
      // same as a genuinely-unset leaf so it doesn't look half-finished.
      input.classList.remove('invalid')
      if (li) {
        li.classList.remove('default')
        li.classList.add('unset')
      }
      if (swatch) {
        swatch.style.removeProperty('--swatch-color')
      }
      sliders.forEach((slider) => {
        slider.value = '0'
      })
      return false
    }
    if (isDefaultValue(input.value)) {
      // Explicitly set, just to no particular color (see
      // colorData/branch.ts's DEFAULT_COLOR_VALUE) — not dimmed like
      // .unset (this leaf *has* been decided), but no real hex to show
      // either, so the swatch/sliders fall back the same way an unset
      // leaf's do.
      input.classList.remove('invalid')
      if (li) {
        li.classList.remove('unset')
        li.classList.add('default')
      }
      if (swatch) {
        swatch.style.removeProperty('--swatch-color')
      }
      sliders.forEach((slider) => {
        slider.value = '0'
      })
      return true
    }
    const parsed = normalize(input.value)
    const valid = parsed !== null
    input.classList.toggle('invalid', !valid)
    if (!valid) {
      // Nothing resolvable right now — same "no value" preview as a
      // cleared/unset field (the red .invalid border is what distinguishes
      // "malformed" from "deliberately cleared"). Symmetric with the two
      // branches above: this row must be able to *return* to dimmed once a
      // valid or default value has already un-dimmed it, not just leave on
      // the way there.
      if (li) {
        li.classList.remove('default')
        li.classList.add('unset')
      }
      if (swatch) {
        swatch.style.removeProperty('--swatch-color')
      }
      return false
    }
    // A previously-unset/default leaf just got a real value — undim the
    // row rather than waiting for the branch to be reopened to notice.
    if (li) {
      li.classList.remove('unset')
      li.classList.remove('default')
    }
    if (swatch) {
      swatch.style.setProperty('--swatch-color', '#' + parsed)
    }
    return true
  }

  // Rewrites the field's own displayed text into whichever representation
  // is currently active (script/services/representation.js) — only ever
  // called on blur (see the two call sites below), never mid-keystroke,
  // since replacing what someone's actively typing with a differently-
  // formatted string out from under them would be exactly the kind of
  // disruption representation.js's own reformatAllColorInputs already
  // avoids for an in-progress edit by skipping the focused field
  // entirely. Left alone for empty and DEFAULT_VALUE fields — neither is
  // a color there's anything to reformat.
  const reformatDisplay = () => {
    if (input.value === '' || isDefaultValue(input.value)) {
      return
    }
    const parsed = normalize(input.value)
    if (parsed !== null) {
      input.value = window.formatColorForDisplay(
        parsed,
        window.getActiveRepresentation()
      )
    }
  }
  const commit = () => {
    if (input.value === '') {
      updatePreview()
      vscodeApi.postMessage({
        command: 'leafRemoved',
        fullKey: input.dataset.fullKey,
      })
      return
    }
    if (isDefaultValue(input.value)) {
      if (!updatePreview()) {
        return
      }
      vscodeApi.postMessage({
        command: 'leafEdited',
        fullKey: input.dataset.fullKey,
        hex: DEFAULT_VALUE,
      })
      return
    }
    if (!updatePreview()) {
      return
    }
    vscodeApi.postMessage({
      command: 'leafEdited',
      fullKey: input.dataset.fullKey,
      hex: normalize(input.value),
    })
  }
  let debounceTimer
  if (commitMode === 'onBlurOrEnter') {
    // No independent commit trigger here — see the row-level focusout
    // listener below, which treats the field and its sliders as one
    // editing transaction.
    input.addEventListener('input', updatePreview)
  } else {
    // Preview updates instantly regardless of the debounce, so typing never
    // feels laggy even when the actual save is deferred; only the send
    // itself waits for a pause. A drag has no equivalent "pause" to debounce
    // against (see the sliders' own comment below), so this only applies to
    // typed input.
    input.addEventListener('input', () => {
      updatePreview()
      if (immediateDebounceMs <= 0) {
        commit()
        return
      }
      clearTimeout(debounceTimer)
      debounceTimer = setTimeout(commit, immediateDebounceMs)
    })
    // Flush immediately on blur — whether from Enter (see below) or the
    // user simply clicking/tabbing away — so navigating off the field never
    // has to wait out whatever's left of the debounce window. But not if
    // focus only moved to a sibling slider within the same row: revealing
    // the sliders requires the field to have focus first, so grabbing one
    // with the mouse always blurs the field on the way — that's not
    // "leaving," and flushing there double-fires (once here, once more from
    // the slider's own release).
    input.addEventListener('blur', (event) => {
      if (li && li.contains(event.relatedTarget)) {
        return
      }
      clearTimeout(debounceTimer)
      commit()
      reformatDisplay()
    })
  }
  // Keep the sliders following along when the hex field itself is typed
  // into directly, regardless of commit mode.
  input.addEventListener('input', syncSlidersFromHex)

  // Formatted through the active representation, not written as raw hex
  // — a slider drag never focuses the text field itself (it's a passive
  // display while dragging, not something being typed into), so there's
  // no "don't disrupt an in-progress edit" reason to hold off the way
  // reformatDisplay's own blur-only timing does for typed input. Writing
  // raw hex here regardless of representation was the actual bug behind
  // "touch a slider and the field jumps back to hex with no way back
  // except switching the dropdown again" — dragging never went through
  // formatColorForDisplay at all before this.
  const applySlidersToHex = () => {
    const hex = sliders
      .map((slider) => Number(slider.value).toString(16).padStart(2, '0'))
      .join('')
    input.value = window.formatColorForDisplay(
      hex,
      window.getActiveRepresentation()
    )
    updatePreview()
  }
  // Sliders always preview live while dragging (the 'input' event). In
  // immediate mode they also commit on release (the 'change' event) — a
  // single drag fires far more intermediate ticks than a keystroke ever
  // does, and committing every tick would flood live mode with a save (and
  // a backup snapshot) per pixel of drag. In onBlurOrEnter mode, release
  // doesn't commit either — see the row-level focusout listener below.
  sliders.forEach((slider) => {
    slider.addEventListener('input', applySlidersToHex)
    if (commitMode !== 'onBlurOrEnter') {
      slider.addEventListener('change', commit)
    }
    // A slider position is always a legal value (unlike typed text), so no
    // validity gate needed here — just blur, which bubbles into the
    // row-level focusout check below in onBlurOrEnter mode. In immediate
    // mode this is redundant (arrow-key adjustments already commit via
    // 'change' on every press) but harmless.
    slider.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        slider.blur()
      }
    })
  })

  // Same commit-timing split as the sliders just above: immediate mode
  // commits right away (bypassing whatever's left of any pending debounce,
  // same as a slider release), onBlurOrEnter mode only previews here and
  // leaves the actual commit to the row-level focusout listener below,
  // treating this click as part of the same one editing transaction a
  // slider release would be.
  const defaultButton = li ? li.querySelector('.default-button') : null
  if (defaultButton) {
    defaultButton.addEventListener('click', () => {
      input.value = DEFAULT_VALUE
      if (commitMode === 'onBlurOrEnter') {
        updatePreview()
        return
      }
      clearTimeout(debounceTimer)
      commit()
    })
  }

  // Same commit-timing split again — clearing the field is already what
  // typing it down to empty and blurring does (see commit's own leafRemoved
  // branch); this is just a one-click shortcut for that, not a new action.
  const removeButton = li ? li.querySelector('.remove-button') : null
  if (removeButton) {
    // This button sits after .sliders on purpose (see leaf.ts), which means
    // focusing it (the default mousedown behavior) toggles li:focus-within
    // and reveals/hides the sliders right as the click is happening — that
    // layout shift moves this very button out from under the cursor before
    // mouseup, so the click is silently lost on a row that isn't already
    // expanded. Suppressing the default focus-on-mousedown keeps the row's
    // layout stable through the whole gesture; the actual action still
    // fires from the 'click' listener below, so keyboard activation
    // (Tab + Enter/Space, which never fires mousedown at all) is untouched.
    removeButton.addEventListener('mousedown', (event) => {
      event.preventDefault()
    })
    removeButton.addEventListener('click', () => {
      input.value = ''
      if (commitMode === 'onBlurOrEnter') {
        updatePreview()
        return
      }
      clearTimeout(debounceTimer)
      commit()
    })
  }

  // onBlurOrEnter mode treats the field and its sliders as one editing
  // transaction: nothing commits from an individual control's own blur or
  // release, only once focus leaves the row entirely (checked via
  // relatedTarget, same technique as the immediate-mode blur-flush fix
  // above) or Enter is pressed on whichever control currently has focus.
  if (li && commitMode === 'onBlurOrEnter') {
    li.addEventListener('focusout', (event) => {
      if (!li.contains(event.relatedTarget)) {
        commit()
        reformatDisplay()
      }
    })
  }

  const shake = () => {
    input.classList.remove('shake')
    // Force a reflow so re-adding the class restarts the animation even on
    // consecutive rejected Enters, not just the first one.
    void input.offsetWidth
    input.classList.add('shake')
  }
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      // Enter blurs when the value is valid OR empty — reusing
      // updatePreview()'s own check means a malformed field is never
      // abandoned mid-edit (no blur, .invalid styling and cursor position
      // stay put, nothing to tab back to), but a deliberately-cleared field
      // is a complete, legitimate action (remove this color), not an error,
      // so it blurs same as a valid one rather than shaking. When valid or
      // empty: in onBlurOrEnter mode that blur bubbles into the row-level
      // focusout listener above (relatedTarget is null from a bare .blur()
      // call, which reads as "left the row"); in immediate mode the value's
      // already saved from the last keystroke (or is about to be, via the
      // blur-flush above), so blurring is just the natural "done"
      // acknowledgment. Only a non-empty, malformed value shakes — the
      // border was likely already red from typing, so a rejected Enter
      // needs its own momentary feedback or it reads as the keypress being
      // silently ignored.
      if (updatePreview() || input.value === '') {
        input.blur()
      } else {
        shake()
      }
      return
    }
    if (event.key === 'Escape') {
      // input.defaultValue is the HTML value= this field was rendered
      // with — i.e. what it looked like before this viewing session's
      // edits, regardless of commit mode. In onBlurOrEnter mode nothing's
      // been saved yet, so resetting the visible value is enough; in
      // immediate mode earlier keystrokes already saved intermediate
      // values, so the revert has to commit too, to bring the saved state
      // back in sync with what's now shown.
      input.value = input.defaultValue
      syncSlidersFromHex()
      if (commitMode === 'onBlurOrEnter') {
        updatePreview()
      } else {
        clearTimeout(debounceTimer)
        commit()
      }
    }
  })
})
