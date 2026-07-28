import { readFileSync } from 'node:fs'
import { runInThisContext } from 'node:vm'

interface ClassicScriptOverrides<T extends Record<string, unknown>> {
  document?: unknown
  window?: T
}

/**
 * Runs a classic (non-module) webview script's source in the current
 * process's global scope and returns the populated `window` — this is how
 * public/script/*.js expose values meant to cross files (see e.g.
 * representation.js's own `window.parseColorInput`), since they're not ES
 * modules and can't be `import`ed directly.
 *
 * Uses `vm.runInThisContext`, not an isolated `vm.createContext` sandbox,
 * deliberately: classic `<script>` tags on the real page share one global
 * scope by design (documented throughout public/script/), and
 * `runInThisContext` is what actually reproduces that — including the same
 * "redeclaring an existing top-level const throws a SyntaxError" behavior a
 * second call in the same process would hit. Load a given script at most
 * once per test *file* — `node --test` isolates each test file into its
 * own process by default, so this doesn't leak across files, only within
 * one.
 */
export function loadClassicScript<T extends Record<string, unknown>>(
  filePath: string,
  overrides: ClassicScriptOverrides<T> = {}
): T {
  const fakeWindow = overrides.window ?? ({} as T)
  const fakeDocument = overrides.document ?? {
    // Matches the real DOM's own Element | null return type for
    // getElementById — not a stylistic choice.
    // eslint-disable-next-line unicorn/no-null
    getElementById: (): null => null,
    querySelectorAll: (): unknown[] => [],
  }
  const globals = globalThis as unknown as Record<string, unknown>
  globals['document'] = fakeDocument
  globals['window'] = fakeWindow
  const source = readFileSync(filePath, 'utf8')
  runInThisContext(source, { filename: filePath })
  return fakeWindow
}
