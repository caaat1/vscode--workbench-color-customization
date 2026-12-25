# workbench-color-customization

GUI for editing VS Code's workbench.colorCustomizations.

## Commands

- `pnpm run watch` — esbuild in watch mode (also runs automatically as the F5 pre-launch task)
- `F5` — launch the Extension Development Host ("Run Extension")
- `pnpm run validate` — `validate:static` (every check short of the tests) + `test` (the full suite); must pass before push. `test:browser` needs `pnpm exec playwright install chromium` once. See "## Testing" for what each layer covers.
- `pnpm run validate:static` — `validate:types` + `lint` + `lint:taut` + `lint:css`: everything that never opens a browser.
- `pnpm run validate:types` — `type-check` (extension and unit tests), `type-check:page` (`src/page`) and `type-check:browser-tests` (`test/browser`); the last two run in a browser, so each has its own `tsconfig.json`.
- `pnpm run lint` / `lint:fix` — ESLint with taut, which also formats; `pnpm run lint:taut` checks that each exception in `eslint.config.ts` is still recorded and used.
- `pnpm run test` / `test:unit` / `test:browser` — the test suite, standalone (see "## Testing")
- `pnpm run compile` / `pnpm run compile:production` — one-shot esbuild bundle (dev / minified)
- `pnpm run package:bump` — patch-bump the version (no git commit/tag) then package; use this for every test install so the Extensions view visibly shows which build is running. `pnpm run package` alone (no bump) is for a deliberate release only. Both run `tool/vsix/write/script.ts`, which writes `vsix/<version>.vsix` (and creates the folder, which `vsce` doesn't do itself) and leaves earlier versions' builds in place.
- `pnpm run lint:css` / `pnpm run lint:css:fix` — stylelint over `public/style/**/*.css`, wired into `validate`/`validate:fix` and `lint-staged` (autofix on any staged `.css` file). New `.stylelintrc.json` rules are still added gradually, one at a time, each proven zero-backlog locally before landing — see "## CSS Conventions" below for which of this project's CSS conventions are stylelint-enforced (and which aren't, and can't be).

- `pnpm run stats:general` — a size snapshot of `src/` with codebase-growth, rendered to `stats/general/graph.html`; the pre-commit hook takes one per commit, and `stats:general:check` in `validate` checks that what is rendered matches.

## Color registry

The extension reads VS Code's color ids, descriptions, transparency flags and deprecations from `@fibber/hwb-workbench/registry` (repo `caaat1/npm--workbench-color-customizations--hwb`), a typed module esbuild bundles into `out/extension.cjs`; `registryMeta` there gives the About message its date. For newer colors, run `pnpm run refresh` in that repo, release it, and raise the tag in this `package.json`.

## Conventions

- Text shown to the user sits in `src/message.ts`, never beside its logic.
- Type names use a `T_` prefix (`T_Name`, not `TName`) — the underscore makes `T` a separate word boundary.
- Files and directories starting with `-` are temporary: git-ignored and excluded from tsconfig.
- `pnpm-lock.yaml` is intentionally not committed.
- Keep JSON keys and config lists in ASCII order (`&` < `*` < `-` < `.` < digits < uppercase < lowercase) unless order is load-bearing.
- `verbatimModuleSyntax` is on — use `import type` for type-only imports.
- `moduleDetection: "force"` — every file is a module; global augmentations must use `declare global {}`.
- `"type": "module"` is set (required — `verbatimModuleSyntax` + `NodeNext` forbid `import`/`export` in a file TS treats as CommonJS). The bundled output is still CommonJS at runtime: `tool/bundle/script.ts` emits `out/extension.cjs` (the `.cjs` extension forces CommonJS interpretation regardless of the package's own `"type"`), and `main` points there — the extension host needs a CommonJS entry.
- `tsc` here is type-check only (`noEmit`); `tool/bundle/script.ts` is the sole bundler/emitter: `out/extension.cjs` for the extension host, `out/page/script.js` for the page.
- Relative imports name the `.ts` file (`./app.ts`): Node runs the sources in tests as they are.
- `out/` is transpiled/bundled JS (`tool/bundle/script.ts`'s output); `vsix/` is packaged distributables, one `<version>.vsix` per version — same layout as the sibling extensions. Neither is committed.

## CSS Conventions

All CSS lives flat under `public/style/*.css` (+ `public/style/services/`). A `stylelint` rollout is in progress (`pnpm run lint:css`, wired into `validate`/`validate:fix`/pre-commit — see the Commands entry above) to enforce as many of these mechanically as actually have a rule for it; each is marked below with its current status. `.stylelintrc.json` extends `stylelint-config-standard`, whose own defaults conflict with several of these conventions — each conflicting standard rule is explicitly disabled there rather than silently overridden by a later custom rule.

- **No shorthand properties** (`border`, `margin`, `padding`, `gap`, `background`, `animation`, `outline`, `flex`, `font`, `grid`, `list-style`, ...) — fully unfold into constituent longhands (`border: 1px solid red` → `border-width: 1px; border-style: solid; border-color: red`). **Exceptions: `border-radius`, `border-color`, `border-style`, `border-width`** stay as-is deliberately — `border-radius`'s 4 corners are always conceptually identical, never independently varied, so collapsing to one value loses no real information (closer in spirit to the custom-property-for-coupled-values convention below than to a real shorthand violation); `border-color`/`border-style`/`border-width` each address one single concern across sides rather than bundling independent properties together the way `border` itself does, so unlike `border` there's nothing further to unfold them into. _(Stylelint: `property-disallowed-list` bans the real bundling shorthands; `stylelint-config-standard`'s own `declaration-block-no-redundant-longhand-properties` — the exact opposite rule — is disabled.)_
- **Alphabetical property order within each selector**, unless the order itself conveys meaning (e.g. `@keyframes` percentage steps stay in temporal order). _(Stylelint: `stylelint-order`'s `order/properties-alphabetical-order` — the dedicated boolean rule, not `order/properties-order`'s explicit-list form. The `@keyframes` exception is a separate axis — selector order, not property order — that this rule doesn't touch, so no conflict/exception was needed.)_
- **Zero-unit values drop the unit** (`0`, not `0px`/`0em`) — `<angle>` values are the one exception (`0deg`, not bare `0`; not spec-guaranteed to parse everywhere). _(Stylelint: `length-zero-no-unit` enforces the general ban (including inside custom-property declarations, not just plain properties); the angle-exception half via `stylelint-config-standard`'s own `hue-degree-notation`.)_
- **Colors: `oklch()` always, alpha always explicit, alpha stays fractional** (`/ 1`, `/ 0.5`, `/ 0` — never percentage) — matches the plain `opacity` property's own notation elsewhere in these same files. Never bare hex, never the `transparent` keyword (use `oklch(0% 0 0 / 0)` instead, since `transparent` doesn't demonstrate the alpha slot). _(Stylelint: `color-no-hex` bans the hex half; `stylelint-config-standard`'s `alpha-value-notation` (which wants percentage) is disabled to keep fractional alpha; the explicit-alpha requirement itself isn't mechanically checkable by any rule, stays manual.)_
- **`z-index`: no arbitrary literal integers** — go through the `--z-index--max`/`--z-index--min` custom-property pair defined once at `:root` in `page.css` (`--z-index--max: 2147483647`, the real 32-bit signed-integer ceiling, not a round-looking guess), referenced via `var()` or `calc(var(--z-index--max) - N)`. _(Stylelint: `declaration-property-value-disallowed-list` scoped to `z-index`, banning the bare-integer value shape.)_
- **Custom-property names may use a double-hyphen separator** (`--z-index--max`, `--padding-left--base`) to mark a variant/suffix off a shared family prefix — not plain kebab-case throughout. _(Stylelint: `stylelint-config-standard`'s `custom-property-pattern`, which also flags VS Code's own injected variable names like `--vscode-textLink-activeForeground` as non-kebab-case, is disabled — neither our double-hyphen convention nor VS Code's own naming is a violation to fix.)_
- **No blank line required before a rule, comment, or declaration** — every stylesheet here is written compact, with adjacent rules/comments/declarations back-to-back. _(Stylelint: `stylelint-config-standard`'s `rule-empty-line-before`, `comment-empty-line-before`, and `declaration-empty-line-before` are disabled.)_
- **`em` preferred over `rem`**; `px` reserved for structural constants that shouldn't scale with font-size (border widths/radii, the base-unit system below). _(Not yet part of the stylelint rollout — needs a careful per-property classification pass; may never be added if the false-positive risk doesn't pencil out.)_
- **Heavy custom-property use for conceptually-coupled values** that shouldn't be able to drift independently (e.g. a square swatch's `width`/`height` sharing one custom property), including binding same-value box-model side pairs (`padding-top`/`padding-bottom`) through one _local_ custom property scoped to that selector. _(Not mechanically detectable — contextual judgment, stays manual.)_
- **A single base unit in `px`**, with every other `px`-based constant an explicit multiple of it via `calc()` — never derived from unrelated geometry. _(Not mechanically detectable without heavy false-positive risk, stays manual.)_

## Traps

The code carries no comments. What the code can't show on its own:

- **The page script is a bundle.** `src/page/script.ts` and what it imports become `out/page/script.js`; a change shows after `pnpm run compile` (or under `watch`). The veil is wired first, so that it still lifts when a later part throws.
- **`acquireVsCodeApi()` may be called once per page**; `script.ts` calls it and passes `post` to whatever sends messages.
- **Values written twice** (disclosure duration, the loading veil's rule) are held equal by `test/unit/duplicate.test.ts`. The veil is repeated inline since the stylesheet can arrive after the first paint.
- **The `default` value must be written in lowercase**: VS Code compares it exactly. It means "skip the theme, use VS Code's own default", which differs from leaving the color out.
- **No re-render after one edit**: new HTML would take the focus and the cursor from the field being typed in. Only an import renders again.
- **Animating `<details>`**: `::details-content` with `interpolate-size` left content stuck closed, hence the height animation in `src/page/disclosure.ts`. The height is set to 0 before `open` flips and `fill: 'forwards'` holds the last frame; without either it flashes.
- **Triangle rules select bare `details` and `summary`**: with classes they tie in specificity with the per-context offsets, and the file loaded last wins. `.letter-group > ul` is a child selector for the same reason.
- **`min-height` does nothing on an inline element**, so the letter-jump rows are `inline-block`, with `vertical-align: middle` against a shift when the first button appears.
- **Scroll offsets are measured, never assumed**: the footer's height changes with captions and wrapped rows, and an offset too small lets the scroll buttons cover the menu and take its clicks. The letter-jump rows are not rebuilt while a scroll animation runs.
- **The remove button cancels focus on `mousedown`**: focus would open the sliders and move the button away before the click lands.
- **Hidden menu and scroll buttons keep their layout** (`opacity` and `pointer-events` only), so a test checks the class, not visibility.
- **Browser tests must not import code that needs `vscode`**: Playwright's workers don't get the fake. The renderers and `src/message.ts` are free of it.
- **An hsl value loses precision** by up to 1 in 255 per channel, since it is shown in whole numbers.

## `live` data source

A save edits the settings file's text, one color at a time (`colorData/settingsText.ts`), and never goes through `getConfiguration().update()`, which rewrites the whole `workbench.colorCustomizations` object and drops its comments. `jsonc-parser` only locates the nodes: its own `modify` deletes a neighbour's comment when a property is removed and moves the last one's comment onto a property that is added.

- Only what the user changed is written (`colorData/change.ts` compares the panel's colors before and after the edit), so a color that comes from User settings, or was typed into the file since the panel opened, stays as it is.
- A new color goes to its alphabetical place, the order lint asks of the file's keys; colors already there are never moved.
- Every comment stays, a removed color's own included.
- A file with unsaved changes in an editor, or one that is not valid JSON, is refused with a message and left untouched.
- A single-folder workspace holding a TypeScript palette at hwb-workbench's `palettePath` opens read-only: `npx hwb-workbench write` generates its `settings.json`, so an edit there would be overwritten. The page disables its controls (`data-read-only`), and `saveLiveColorData` refuses as well, for a palette that appears while the panel is open. A palette kept elsewhere (`--palette=<file>`) is not detected.

The safety net: every live save that changes the file writes a timestamped snapshot into `.workbench-color-customization-backup/` (git-ignored, sitting next to the settings file). The very first snapshot ever written there is prefixed `genesis-` and is permanent — pruning always skips it, so "what it looked like before this tool ever touched it" survives no matter how many further edits happen. Every other snapshot is ordinary rolling history, capped at the 3 most recent (oldest pruned automatically). Both live in the same folder rather than a loose file next to settings.json, specifically so there's nothing sitting outside that folder to reappear if deleted — deleting an individual snapshot (including the genesis one) is just gone; only the whole folder's contents are ever recreated, and only on the next live save. This covers "undo my last few edits" without being a full undo/redo stack over arbitrary history; that remains a known, deliberately deferred next step if more than a few restore points turn out to matter.

The settings file itself is resolved per workspace kind: a multi-root window backs up and edits `workspace.workspaceFile` (the `.code-workspace` file); a single-folder window uses that folder's `.vscode/settings.json`. `workbench.colorCustomizations` is `window`-scoped in VS Code's own configuration registry, so it can only live at User or Workspace level, never per-folder — there's no third "which folder" case to handle. User-scope values are a separate, unhandled case: there's no public API for the on-disk path of the active profile's `settings.json`, so `live` mode doesn't back up or write there. Instead, `getColorCustomizationsScope()` uses `getConfiguration().inspect()` to detect when the existing value is User-scope only, and the webview shows a warning rather than silently writing a Workspace-scope override that would shadow it.

## Import/Export

Export (`colorBranchesPanel.ts`'s `exportRequested` case, via `colorData/store/clipboard.ts`'s `exportColorDataToClipboard`) copies `currentColorSource` — the `colorCustomizations` object alone, never a whole `settings.json` — to the system clipboard as pretty-printed JSON. Import (`importRequested`, via `importColorDataFromClipboard`) reads the clipboard back as a plain string and validates it through `colorData/importExport.ts`'s `parseColorCustomizationsJson`: valid JSON, a flat (non-array) object, every value either the literal `"default"` sentinel or an 8-digit `#RRGGBBAA` hex string. A key the color registry doesn't recognize is still accepted (same tolerance `getTierContents` already gives a non-standard key) — only the _value_'s shape is checked.

**Known point of confusion, real and observed**: pasting the contents of an entire `settings.json` (rather than just its `"workbench.colorCustomizations"` sub-object) parses as valid JSON without error, then fails on the first unrelated setting whose value isn't a color string — e.g. `Invalid value for "json.schemas": expected a string, got object.` This reads as if the clipboard itself weren't text, but it is; the failure is `parseColorCustomizationsJson` correctly rejecting one of many _unrelated_ top-level keys a whole settings file carries alongside `workbench.colorCustomizations`. The menu items' own tooltips (`webviewRender/footer.ts`) state this explicitly, and so do their visible labels — "Import from Clipboard"/"Export to Clipboard", not bare "Import"/"Export" — deliberately, for the same reason: there's no auto-detection that extracts `workbench.colorCustomizations` out of a pasted whole settings file, so the label says exactly what the action actually does rather than implying a broader capability that doesn't exist yet. Shorten back to "Import"/"Export" once the scope-picker/file-dialog variant below actually ships and the source/destination is no longer always "the clipboard."

This is deliberately the cheapest version of import/export: a clipboard bridge through the same read/write target `live` mode already has (see above) — no Command Palette entry, no User/profile-scope target, no arbitrary-file target. A scope picker and a real file-dialog flow remain a future, separate step if source and destination ever need to diverge.

## Testing

Two layers, both wired into `validate`/`validate:fix` (and therefore `pre-push`): `pnpm run test:unit` (pure logic + the `vscode`-touching extension-host layer, together) and `pnpm run test:browser` (Playwright, the real webview). `pnpm run test` runs both.

- **`pnpm run test:unit`** — `node --test`, with Node running the TypeScript as it is. `test/setup/register.ts` points the bare `vscode` import at `test/fake/vscode.ts`: the package exists only inside VS Code.
  - `test/unit/` mirrors `src/`: the test of `src/a/b.ts` is `test/unit/a/b.test.ts`.
  - `test/fake/vscode/` holds the parts of the fake, exactly the surface this project calls. Files, settings, messages, commands and panels live in memory, in `FakeState`. A test arranges and reads them through `fake` (`test/fake/vscode/control.ts`) and calls `fake.reset()` after each test, since the tests of one file share a process.
- **`pnpm run test:browser`** — `playwright test`, driving the real webview HTML/CSS/JS in an actual Chromium. It bundles first, since the page loads `out/page/script.js`. Almost every real bug this project has shipped in that layer has been a DOM/layout problem (z-index stacking, baseline alignment, scroll geometry) that jsdom can't catch, since it never computes real layout.
  - One-time local setup: `pnpm exec playwright install chromium` (add `--with-deps` on a fresh machine missing system libraries).
  - `FixturePage` (`test/browser/fixture/page.ts`) renders the page with the real `renderColorEditorHtml` over a small registry of its own and serves it at `https://fixture.test`, a host that exists only inside the test: Playwright answers its requests from memory and from the project's files. It stands in for `acquireVsCodeApi`, dismisses the cover and collects console and page errors, which every test asserts to be none.
  - `test/browser/tsconfig.json` type-checks this folder separately with the `DOM` library added: in the root `tsconfig.json` it would leak browser globals into the type-checking of `src/`.
- `@vscode/test-electron` (real VS Code, higher fidelity, slower) is explicitly deferred — nothing on the extension-host side has actually broken the way the webview layer repeatedly did, so the in-memory `vscode` fake covers it for now.
