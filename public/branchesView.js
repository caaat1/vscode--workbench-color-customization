// The branches page also loads leavesView.js (for (base) leaves' inline
// editing), and acquireVsCodeApi() throws if called more than once per
// webview — whichever of the two scripts runs first wins the real call,
// the other reuses it via window.
const vscode = window.vscode ?? (window.vscode = acquireVsCodeApi())

const collapseAllButton = document.getElementById('collapse-all')
if (collapseAllButton) {
  collapseAllButton.addEventListener('click', () => {
    document.querySelectorAll('.letter-group[open]').forEach((details) => {
      details.removeAttribute('open')
    })
  })
}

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
