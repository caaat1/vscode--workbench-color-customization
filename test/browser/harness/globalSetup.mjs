// Runs once in Playwright's own main process before any worker starts —
// registers the same resolution hook test/setup/register.mjs installs for
// `node --test` (bare 'vscode' -> test/fakes/vscode.ts, relative .js ->
// .ts fallback), then renders every fixture page real specs need into
// test/browser/-generated/*.html. Deliberately not done inside a worker
// or a spec file: Playwright's own test/spec-file transform has no
// awareness of either resolution problem, and specs themselves have no
// need to import src/ at all once these static files exist on disk — see
// render.ts's own header comment.
import { register } from 'node:module'

register('../../setup/resolveHooks.mjs', import.meta.url)

const { writeFixturePage } = await import('./render.ts')

export default async function globalSetup() {
  await writeFixturePage('default')
  await writeFixturePage('read-only', {
    isReadOnly: true,
    warningMessage: 'Read-only.',
  })
  await writeFixturePage('empty', { source: {}, registry: [] })
}
