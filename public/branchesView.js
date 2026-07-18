const vscode = acquireVsCodeApi()

document.querySelectorAll('.branch').forEach((element) => {
  const handleActivate = () => {
    vscode.postMessage({
      command: 'branchClicked',
      branch: element.dataset.branch,
    })
  }
  element.addEventListener('click', handleActivate)
  element.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      handleActivate()
    }
  })
})
