// Loaded last (see colorBranchesPanel.ts's scriptSrcs order) so
// branchesView.js and leavesView.js have already finished attaching their
// listeners by the time this fires — the veil only lifts once the page is
// actually interactive, not just painted. Re-runs on every navigation too,
// since webview.html is replaced wholesale on each tier change (see
// renderCurrentTier), not a one-time page load.
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('loading-veil').classList.add('hidden')
})
