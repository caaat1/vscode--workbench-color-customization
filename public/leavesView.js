const vscode = acquireVsCodeApi()

const back = document.getElementById('back')
const goBack = () => vscode.postMessage({ command: 'backClicked' })
back.addEventListener('click', goBack)
back.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    goBack()
  }
})

const commitMode = document.getElementById('leaves-view').dataset.commitMode
const shorthandPattern = /^[0-9a-fA-F]{3}$/
const fullPattern = /^[0-9a-fA-F]{6}$/

// CSS-style shorthand: 'f0a' means the same color as 'ff00aa'. Only ever
// applied to the value we validate/preview/send, never written back into
// the input while the user might still be mid-keystroke toward a full
// 6-digit value — see leafEdited's handler in colorBranchesPanel.ts for the
// matching expansion on the read side.
function expandShorthand(value) {
  return shorthandPattern.test(value)
    ? [...value].map((digit) => digit + digit).join('')
    : value
}

document.querySelectorAll('.rgb-input').forEach((input) => {
  const updatePreview = () => {
    const expanded = expandShorthand(input.value)
    const valid = fullPattern.test(expanded)
    input.classList.toggle('invalid', !valid)
    if (!valid) {
      return false
    }
    const li = input.closest('li')
    const swatch = li ? li.querySelector('.swatch') : null
    if (swatch) {
      swatch.style.backgroundColor = '#' + expanded + input.dataset.alpha
    }
    return true
  }
  const commit = () => {
    if (!updatePreview()) {
      return
    }
    vscode.postMessage({
      command: 'leafEdited',
      branch: input.dataset.branch,
      key: input.dataset.key,
      rgb: expandShorthand(input.value),
    })
  }
  if (commitMode === 'onBlurOrEnter') {
    input.addEventListener('input', updatePreview)
    input.addEventListener('change', commit)
  } else {
    input.addEventListener('input', commit)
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
      // Enter blurs only when the current value is valid — reusing
      // updatePreview()'s own check means an invalid field is never
      // abandoned mid-edit (no blur, .invalid styling and cursor position
      // stay put, nothing to tab back to). When valid: in onBlurOrEnter
      // mode that blur alone triggers the 'change' listener above (native
      // browser behavior — no need to call commit() separately here, which
      // would double-send); in immediate mode the value's already saved
      // from the last keystroke, so blurring is just the natural "done"
      // acknowledgment. When invalid, shake instead of doing nothing
      // visibly — the border was likely already red from typing, so a
      // rejected Enter needs its own momentary feedback or it reads as the
      // keypress being silently ignored.
      if (updatePreview()) {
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
      if (commitMode === 'onBlurOrEnter') {
        updatePreview()
      } else {
        commit()
      }
    }
  })
})
