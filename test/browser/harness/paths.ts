import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

// Deliberately has zero relative imports of its own beyond node: builtins
// — every spec file needs fixturePageUrl(), but spec files run inside
// Playwright's own worker processes, which never get test/setup/
// resolveHooks.mjs's bare-'vscode' / .js->.ts resolution fixes registered
// (only globalSetup.mjs's single main-process run does). Anything a spec
// imports has to resolve under Playwright's own plain TS transform alone,
// so this file — and render.ts's actual src/ imports — must stay strictly
// separate from what specs pull in. See render.ts's own header comment.
export const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url))
export const GENERATED_DIR = join(REPO_ROOT, 'test', 'browser', '-generated')

export function fixturePageUrl(name: string): string {
  return pathToFileURL(join(GENERATED_DIR, `${name}.html`)).href
}
