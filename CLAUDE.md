# workbench-color-customization

GUI for editing VS Code's workbench.colorCustomizations.

## Commands

- `npm run watch` — esbuild in watch mode (also runs automatically as the F5 pre-launch task)
- `F5` — launch the Extension Development Host ("Run Extension")
- `npm run validate` — type-check + lint + format check; must pass before push
- `npm run compile` / `npm run compile:production` — one-shot esbuild bundle (dev / minified)
- `npm run package:bump` — patch-bump the version (no git commit/tag) then package; use this for every test install so the Extensions view visibly shows which build is running. `npm run package` alone (no bump) is for a deliberate release only.
- `npm run lint:src:fix` — lint with autofix over `./src`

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
