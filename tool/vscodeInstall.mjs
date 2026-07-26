import { readdirSync } from 'node:fs'
import path from 'node:path'

// The registry-mining/verification scripts all need to read straight from
// an actually-installed VS Code's own bundled JS — there's no public API
// exposing the real ColorRegistry, so this is the only source of truth.
// VSCODE_INSTALL_DIR overrides the default guess (useful if VS Code isn't
// under the standard per-user Programs folder, or more than one copy is
// installed and the wrong one would get found first).
const DEFAULT_INSTALL_ROOT = path.join(
  process.env.LOCALAPPDATA ?? '',
  'Programs',
  'Microsoft VS Code'
)

function findFileEndingWith(root, suffix) {
  const normalizedSuffix = suffix.replaceAll('\\', '/')
  const stack = [root]
  while (stack.length > 0) {
    const dir = stack.pop()
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        stack.push(full)
      } else if (full.replaceAll('\\', '/').endsWith(normalizedSuffix)) {
        return full
      }
    }
  }
  return undefined
}

/**
 * Locates the files the registry-mining/verification scripts read from an
 * installed VS Code: the desktop workbench bundle (every core
 * registerColor() call), its NLS message table (localized description
 * strings), and the bundled git extension's own package.json (its 11
 * declaratively-contributed colors use a separate mechanism entirely — see
 * media/colorRegistry.json's git/gitDecoration branches). Throws with a
 * message pointing at VSCODE_INSTALL_DIR if nothing is found, rather than a
 * confusing downstream "file not found."
 */
export function findVscodeInstallFiles() {
  const root = process.env.VSCODE_INSTALL_DIR ?? DEFAULT_INSTALL_ROOT
  const bundlePath = findFileEndingWith(
    root,
    'resources/app/out/vs/workbench/workbench.desktop.main.js'
  )
  const nlsPath = findFileEndingWith(
    root,
    'resources/app/out/nls.messages.json'
  )
  const gitPackagePath = findFileEndingWith(
    root,
    'resources/app/extensions/git/package.json'
  )
  if (
    bundlePath === undefined ||
    nlsPath === undefined ||
    gitPackagePath === undefined
  ) {
    throw new Error(
      `Could not find an installed VS Code under "${root}". Set VSCODE_INSTALL_DIR to the correct install folder (the one containing resources/app/...) and try again.`
    )
  }
  return { bundlePath, nlsPath, gitPackagePath }
}
