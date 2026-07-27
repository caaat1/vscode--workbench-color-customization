const menuButton = document.getElementById('menu-button')
const menuDropdown = document.getElementById('menu-dropdown')
// Not `masthead` — scroll.js already declares a top-level const by that
// exact name, and every classic <script> tag on this page shares one
// global lexical scope (see search.js's own comment on the same gotcha).
const menuMasthead = document.querySelector('.page')

function closeMenu() {
  if (!menuButton || !menuDropdown) {
    return
  }
  menuDropdown.classList.add('hidden')
  menuButton.setAttribute('aria-expanded', 'false')
}

// Opening upward (menu.css's default bottom: 100%) is normally the only
// direction that makes sense for a trigger sitting in the sticky footer —
// but with the tree collapsed down to nothing (e.g. a zero-result
// search), the footer can end up close enough to the sticky masthead that
// there's no longer room above to open into, and no z-index can rescue an
// element positioned off the top of the viewport entirely. Measured
// against menuDropdown's own current (unflipped) rect — safe to read even
// while still .hidden, since that class only touches opacity/pointer-
// events, never display, so layout is already real.
function shouldFlipMenuDown() {
  if (!menuDropdown) {
    return false
  }
  menuDropdown.classList.remove('flip-down')
  const mastheadBottom = menuMasthead
    ? menuMasthead.getBoundingClientRect().bottom
    : 0
  return menuDropdown.getBoundingClientRect().top < mastheadBottom
}

function openMenu() {
  if (!menuButton || !menuDropdown) {
    return
  }
  menuDropdown.classList.toggle('flip-down', shouldFlipMenuDown())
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

// Not a bare top-level `const vscodeApi` — leaf.js already declares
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
