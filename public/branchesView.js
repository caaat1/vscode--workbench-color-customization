// Closes every open <details> in one pass — letter-groups and nested
// branch-details alike, at any depth, since a branch is never anything
// more than a <details> now (see webviewRender/branches.ts).
const collapseAllButton = document.getElementById('collapse-all')
if (collapseAllButton) {
  collapseAllButton.addEventListener('click', () => {
    document.querySelectorAll('details[open]').forEach((details) => {
      details.removeAttribute('open')
    })
  })
}
