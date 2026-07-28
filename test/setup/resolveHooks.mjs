// Two independent resolution fixes for running src/'s real TypeScript
// directly under `node --test`, registered together since both are
// needed for almost any source file beyond the most trivial:
//
// 1. src/ is written for NodeNext resolution against its own *compiled*
//    output (esbuild.js) — every local import uses a `.js` specifier even
//    though only the `.ts` source exists on disk, which is exactly what
//    tsc/NodeNext resolution expects. Node's own native TypeScript
//    execution doesn't do that remapping — it resolves specifiers
//    literally — so a `.js` import from a `.ts` source file fails to
//    resolve at all when running directly under `node --test`, for any
//    file with its own further local imports (i.e. most of src/).
//
// 2. Several src/ files correctly `import * as vscode from 'vscode'` at
//    runtime (idiomatic — vscode.workspace.fs handles virtual/remote
//    filesystems node:fs can't) — outside the real extension host,
//    that package simply doesn't exist to resolve. Redirected to
//    test/fakes/vscode.ts instead, which implements just the surface
//    this project actually calls.
//
// src/ itself stays untouched either way — this only affects how the
// test runner resolves modules.
const VSCODE_FAKE_URL = new URL('../fakes/vscode.ts', import.meta.url).href

export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'vscode') {
    return nextResolve(VSCODE_FAKE_URL, context)
  }
  try {
    return await nextResolve(specifier, context)
  } catch (error) {
    const isRelativeJs =
      specifier.endsWith('.js') &&
      (specifier.startsWith('./') || specifier.startsWith('../'))
    if (!isRelativeJs) {
      throw error
    }
    return nextResolve(`${specifier.slice(0, -'.js'.length)}.ts`, context)
  }
}
