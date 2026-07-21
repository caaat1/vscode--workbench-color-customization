// Every tier page also loads leavesView.js (for whichever leaves terminate
// right at this tier), and acquireVsCodeApi() throws if called more than
// once per webview — whichever of the two scripts runs first wins the real
// call, the other reuses it via window.
const vscode = window.vscode ?? (window.vscode = acquireVsCodeApi())

const collapseAllButton = document.getElementById('collapse-all')
if (collapseAllButton) {
  collapseAllButton.addEventListener('click', () => {
    document.querySelectorAll('.letter-group[open]').forEach((details) => {
      details.removeAttribute('open')
    })
  })
}

// A branch button only ever carries its own immediate next segment, not the
// accumulated path — the extension host tracks how deep navigation already
// went and appends this segment to it (see colorBranchesPanel.ts).
document.querySelectorAll('.branch').forEach((element) => {
  const handleActivate = () => {
    vscode.postMessage({
      command: 'nodeClicked',
      segment: element.dataset.segment,
    })
  }
  element.addEventListener('click', handleActivate)
  element.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      handleActivate()
    }
  })
})
