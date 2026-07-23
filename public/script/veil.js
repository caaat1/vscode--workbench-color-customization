// Loaded last (see colorBranchesPanel.ts's scriptSrcs order) so
// branchesView.js and leavesView.js have already finished attaching their
// listeners by the time this fires — the veil only lifts once the page is
// actually interactive, not just painted. Fires once per panel open (or
// full command re-invocation, see renderColorEditor) — there's no more
// per-navigation re-render to repeat this for.
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('loading-veil').classList.add('hidden')
})
