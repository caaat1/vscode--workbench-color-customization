# workbench-color-customization

GUI for editing VS Code's workbench.colorCustomizations.

## Commands

- `npm run watch` — esbuild in watch mode (also runs automatically as the F5 pre-launch task)
- `F5` — launch the Extension Development Host ("Run Extension")
- `npm run validate` — type-check + lint + format check; must pass before push
- `npm run compile` / `npm run compile:production` — one-shot esbuild bundle (dev / minified)
- `npm run package:bump` — patch-bump the version (no git commit/tag) then package; use this for every test install so the Extensions view visibly shows which build is running. `npm run package` alone (no bump) is for a deliberate release only. Both prune `dist/vsix/` to just the new `.vsix` first (`dist:clean`, then `prepare-dist.mjs` recreates the directory — `vsce`'s own `--out` flag doesn't create a missing directory itself and fails inconsistently if it's absent), so exactly one build is ever present.
- `npm run lint:src:fix` — lint with autofix over `./src`
- `npm run probe:sync` — regenerate `-registry-probe/.vscode/settings.json` from the current `media/colorRegistry.json`; also runs automatically pre-commit (via `lint-staged`) whenever `colorRegistry.json` is staged, so the probe file can't silently drift stale. Preserves any hand-added keys not yet in the registry as a "Pending" section rather than deleting them — see `script/sync-registry-probe.js`.
- `npm run registry:verify` — checks `media/colorRegistry.json` against an installed VS Code's real color-id list in _both_ directions (stale entries no longer real, and real ids the registry is missing), plus re-mines `needsTransparency` and `deprecationMessage` for every key found through the core mechanism and diffs each against what's stored (existing-but-mislabeled, not just missing/extra) — see `script/verify-registry.mjs`. Needs a local VS Code install (auto-discovered under the standard per-user path; override with `VSCODE_INSTALL_DIR` if it's elsewhere); not wired into `validate`/pre-push since it depends on that external, machine-specific install. `script/mine-registry-keys.mjs`, `script/mine-default-alpha.mjs`, `script/mine-git-extension-colors.mjs`, and `script/merge-registry-entries.mjs` are the same bundle-mining/merge toolchain used to fill the registry itself — see the `registry-mining` skill for the end-to-end workflow.

## Conventions

- Type names use a `T_` prefix (`T_Name`, not `TName`) — the underscore makes `T` a separate word boundary.
- Files and directories starting with `-` are temporary: git-ignored and excluded from tsconfig.
- `package-lock.json` is intentionally not committed.
- Keep JSON keys and config lists in ASCII order (`&` < `*` < `-` < `.` < digits < uppercase < lowercase) unless order is load-bearing.
- `verbatimModuleSyntax` is on — use `import type` for type-only imports.
- `moduleDetection: "force"` — every file is a module; global augmentations must use `declare global {}`.
- `"type": "module"` is set (required — `verbatimModuleSyntax` + `NodeNext` forbid `import`/`export` in a file TS treats as CommonJS). The bundled output is still CommonJS at runtime: `esbuild.js` emits `out/extension.cjs` (the `.cjs` extension forces CommonJS interpretation regardless of the package's own `"type"`), and `main` points there — the extension host needs a CommonJS entry.
- `tsc` here is type-check only (`noEmit`); `esbuild.js` is the sole bundler/emitter.
- `out/` is transpiled/bundled JS (`esbuild.js`'s output); `dist/vsix/` is packaged `.vsix` distributables (`vsce package`'s output) — same split as `lock-all-groups`. Neither is committed.

## `live` data source — known limitation

`getConfiguration('workbench').update('colorCustomizations', ...)` rewrites the whole object as freshly-serialized JSON every time it's called. **Any inline comments on keys inside `workbench.colorCustomizations` are lost the moment `live` mode saves — not just on the edited key, the entire object loses its comments on every save.** This is a structural property of the configuration API, not a bug to fix.

The safety net: every live save writes a timestamped snapshot into `.workbench-color-customization-backup/` (git-ignored, sitting next to the settings file). The very first snapshot ever written there is prefixed `genesis-` and is permanent — pruning always skips it, so "what it looked like before this tool ever touched it" survives no matter how many further edits happen. Every other snapshot is ordinary rolling history, capped at the 3 most recent (oldest pruned automatically). Both live in the same folder rather than a loose file next to settings.json, specifically so there's nothing sitting outside that folder to reappear if deleted — deleting an individual snapshot (including the genesis one) is just gone; only the whole folder's contents are ever recreated, and only on the next live save. This covers "undo my last few edits" without being a full undo/redo stack over arbitrary history; that remains a known, deliberately deferred next step if more than a few restore points turn out to matter.

The settings file itself is resolved per workspace kind: a multi-root window backs up and edits `workspace.workspaceFile` (the `.code-workspace` file); a single-folder window uses that folder's `.vscode/settings.json`. `workbench.colorCustomizations` is `window`-scoped in VS Code's own configuration registry, so it can only live at User or Workspace level, never per-folder — there's no third "which folder" case to handle. User-scope values are a separate, unhandled case: there's no public API for the on-disk path of the active profile's `settings.json`, so `live` mode doesn't back up or write there. Instead, `getColorCustomizationsScope()` uses `getConfiguration().inspect()` to detect when the existing value is User-scope only, and the webview shows a warning rather than silently writing a Workspace-scope override that would shadow it.
