const menuButton = document.getElementById('menu-button')
const menuDropdown = document.getElementById('menu-dropdown')

function closeMenu() {
  if (!menuButton || !menuDropdown) {
    return
  }
  menuDropdown.classList.add('hidden')
  menuButton.setAttribute('aria-expanded', 'false')
}

function openMenu() {
  if (!menuButton || !menuDropdown) {
    return
  }
  menuDropdown.classList.remove('hidden')
  menuButton.setAttribute('aria-expanded', 'true')
}

if (menuButton && menuDropdown) {
  menuButton.addEventListener('click', (event) => {
    // Stops the same click from immediately reaching the document-level
    // listener below and closing what this just opened.
    event.stopPropagation()
    const isOpen = menuButton.getAttribute('aria-expanded') === 'true'
    if (isOpen) {
      closeMenu()
    } else {
      openMenu()
    }
  })
  document.addEventListener('click', (event) => {
    if (!menuDropdown.contains(event.target)) {
      closeMenu()
    }
  })
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeMenu()
    }
  })
}

// Not a bare top-level `const vscodeApi` — leavesView.js already declares
// one by that exact name, and these classic <script> tags share one
// lexical scope (see its own comment), so redeclaring it here would throw
// a SyntaxError. Wrapped in a function instead so this file has no
// dependency on script load order at all: whichever of the two scripts
// runs first actually calls acquireVsCodeApi() and stores the result on
// window.vscode; the other just reads it back via the ?? — safe to repeat
// anywhere, since the real acquisition only ever happens once.
function getVscodeApi() {
  return window.vscode ?? (window.vscode = acquireVsCodeApi())
}

// Every action trigger in the service footer — the standalone Settings
// cog and each item inside the dropdown — carries its own webview command
// as data-command, so wiring up a new one (a real Import/Export
// implementation, say) only ever touches the markup, never this loop.
// closeMenu() is a harmless no-op for the cog, which was never open to
// begin with.
for (const trigger of document.querySelectorAll('[data-command]')) {
  trigger.addEventListener('click', () => {
    getVscodeApi().postMessage({ command: trigger.dataset.command })
    closeMenu()
  })
}
