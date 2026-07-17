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
const hexPattern = /^[0-9a-fA-F]{6}$/

document.querySelectorAll('.rgb-input').forEach((input) => {
  const updatePreview = () => {
    const valid = hexPattern.test(input.value)
    input.classList.toggle('invalid', !valid)
    if (!valid) {
      return false
    }
    const li = input.closest('li')
    const swatch = li ? li.querySelector('.swatch') : null
    if (swatch) {
      swatch.style.backgroundColor = '#' + input.value + input.dataset.alpha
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
      rgb: input.value,
    })
  }
  if (commitMode === 'onBlurOrEnter') {
    input.addEventListener('input', updatePreview)
    input.addEventListener('change', commit)
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        commit()
      }
    })
  } else {
    input.addEventListener('input', commit)
  }
})
