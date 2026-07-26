---
name: registry-mining
description: Mine new workbench.colorCustomizations keys from an installed VS Code's bundle and merge them into media/colorRegistry.json, or verify the registry has no stale/missing entries or mislabeled needsTransparency/deprecationMessage fields. Use whenever the user reports new probe-file entries to fold in, asks to check the registry for drift/irrelevant entries or whether transparency/deprecation metadata is still correct, or a new VS Code version might have added/renamed/removed/deprecated colors.
---

# Registry mining and verification

`media/colorRegistry.json` is a hand-maintained snapshot of VS Code's real
`ColorRegistry` — there's no public extension API that exposes it, so every
entry has to be mined from an actually-installed VS Code's own bundled JS.
The toolchain for this lives in `tool/` and is fully generic (no
per-letter or per-branch hardcoding), reused across every batch this
registry has ever grown by.

## The three registration mechanisms

Every real VS Code color is registered one of exactly three ways. All three
were discovered the hard way (a script reporting "NOT FOUND" and then
digging into _why_) — don't assume a NOT FOUND result means the key is
wrong; it may just need a different miner.

1. **Core `registerColor()` calls** — the vast majority: `oe("id",
defaultsArg, descArg, transparencyArg?, deprecationArg?)`, where `oe` is
   the workbench bundle's own minified alias for `registerColor()`. Mined
   by `tool/mine-registry-keys.mjs`.
2. **The bundled git extension's own `package.json`** — 11 colors
   (`git.blame.*`, `gitDecoration.*`) contributed declaratively via
   `contributes.colors`, with descriptions as `%nlsKey%` placeholders
   resolved through that extension's own `package.nls.json`, not the core
   `nls.messages.json`. No `needsTransparency`/`deprecationMessage` support
   in this schema at all. Mined by `tool/mine-git-extension-colors.mjs`.
3. **`terminal.ansi*`** — the 16 ANSI terminal colors, registered through a
   data-table loop (`for (let s in eHt) oe(s, o.defaults, d(18211,null,e))`)
   rather than individual literal-string `oe("terminal.ansi...",` calls, so
   they never match mechanism 1's pattern. The description is a template
   (`"'{0}' ANSI color in the terminal."`, nls index 18211) with the color's
   own name substituted in (`s.substring(13)`, e.g. `"Black"` for
   `terminal.ansiBlack`) — build these 16 entries by hand rather than
   trying to mine them.

`tool/verify-registry.mjs` already knows all three and hardcodes the 16
ANSI ids directly, so it needs no per-run input. Beyond key existence, it
also re-mines `needsTransparency` and `deprecationMessage` for every key
found through the core mechanism and diffs each against what's stored —
confirmed once already to independently match a full by-hand re-check with
zero mismatches in any direction (stored-but-shouldn't-be,
should-be-but-isn't, or — for deprecation — present on both sides but with
different wording).

## Workflow: folding in new keys

1. **Get the definitive new-key list.** Don't trust reported line numbers
   in the `registry-probe/<letter>/.vscode/settings.json` shards — hand
   edits there are error-prone (a stray trailing comma breaks the JSON
   parse; fix that first if `npm run probe:sync` throws). Instead run
   `npm run probe:sync` and read its "Pending" warning output, or compute
   it directly against the merged view (`npm run probe:merge` recombines
   every shard back into one object):

   ```
   node -e "
   const { execSync } = require('child_process');
   const fs = require('fs');
   const registry = JSON.parse(fs.readFileSync('media/colorRegistry.json', 'utf8'));
   const known = new Set();
   for (const [b, leaves] of Object.entries(registry))
     for (const l of leaves) known.add(b === '(base)' ? l.name : b + '.' + l.name);
   const merged = JSON.parse(execSync('node tool/merge-registry-probe.mjs', { encoding: 'utf8' }));
   const pending = Object.keys(merged['workbench.colorCustomizations']).filter((k) => !known.has(k));
   console.log(pending.sort().join('\n'));
   "
   ```

   This is the actual diff regardless of how the probe shards' hand-added
   entries are laid out, or which shard they were (mis)added to.

2. **Mine.** Write the key list to a scratch file (one full dotted key per
   line — outside the repo, e.g. the session scratchpad), then:

   ```
   node tool/mine-registry-keys.mjs keys.txt > mined.json
   ```

   Check for `"error": "NOT FOUND"` entries — for each, work out which of
   the other two mechanisms applies (check the bundle directly, e.g.
   `bundle.indexOf('theKeyName')`, to see how it's actually registered)
   rather than assuming it's wrong. Run `mine-git-extension-colors.mjs` for
   git-extension keys; hand-build ANSI entries per the template above.

3. **Mine transparency defaults**, for any key `mine-registry-keys.mjs`
   flagged `needsTransparency: true`:

   ```
   node tool/mine-default-alpha.mjs transparency-keys.txt > alpha.json
   ```

   Most will resolve to `{}` (no `defaultAlpha`) — the default is a runtime
   color-transform call (`li(...)`, `Imi(...)`, etc.), not a literal hex,
   and that's correct, not a gap. Merge any resolved `defaultAlpha` values
   into the corresponding entries in `mined.json` by hand before the next
   step (or run this same script against _every_ pre-existing
   `needsTransparency` leaf occasionally — it caught 2 previously-missed
   real defaults once after a bug fix; see the "review" note below).

4. **Review before merging** — this step is what makes the mining
   trustworthy; don't skip it. Read through the mined descriptions for
   anything that looks copy-pasted or mismatched (VS Code's own source has
   at least one real duplicate-description bug —
   `mergeEditor.conflict.handled.minimapOverViewRuler` and
   `mergeEditor.conflict.unhandled.minimapOverViewRuler` share one wrong
   localized string upstream; verified by checking the `nls.messages.json`
   index is genuinely reused, not a parsing artifact — the fix there is to
   _preserve_ it faithfully, not silently correct VS Code's own doc typo).
   Also check for an empty-string description (`""` is a real, deliberate
   registerColor() argument for some deprecated aliases, e.g.
   `quickInput.list.focusBackground`) — `merge-registry-entries.mjs`
   already omits the field rather than storing `""`, but double check any
   manually-built entries (git extension, ANSI) do the same.

5. **Merge**:

   ```
   node tool/merge-registry-entries.mjs mined.json
   ```

   Purely mechanical — preserves existing branch order (including the
   deliberate non-ASCII exceptions noted in CLAUDE.md), splices new
   branches into correct position, keeps the `defaultAlpha` /
   `deprecationMessage` / `description` / `name` / `needsTransparency`
   field order.

6. **Regenerate and validate**:
   ```
   npm run probe:sync   # should report 0 pending
   npm run registry:verify   # should report 0 stale, 0 missing, 0 metadata mismatches
   npm run validate
   ```

## Workflow: just checking for drift

If nothing new is being added — e.g. after a VS Code update, or the user
asks "is the registry still accurate" — just run `npm run registry:verify`.
It rebuilds the full canonical id list from all three mechanisms and diffs
it against the registry both ways, so it independently confirms (or
refutes) whatever a manual IntelliSense letter-by-letter test in the probe
file would show, without needing a human to actually type every letter. It
also re-mines `needsTransparency` and `deprecationMessage` for every
existing key and diffs each against what's stored — useful when the
question is "is this specific field still right," not just "are the right
keys present." A deprecation mismatch can mean any of three things: the
registry marks something deprecated that VS Code no longer flags, VS Code
newly deprecated something the registry hasn't caught up to, or both sides
have a message but the wording itself changed.

## Gotchas already hit once — don't reintroduce these

- **Argument-splitting must be bracket-depth-aware.** A naive comma-split
  breaks on any `defaultsArg` that's an object literal
  (`{dark:"#...",...}`) or nested call. `splitCallArgs` in both mining
  scripts handles this; don't simplify it back to a plain split.
- **`splitCallArgs`'s starting index is `openParenIndex + 1`, not
  `openParenIndex`.** Starting at the paren itself double-counts its own
  depth increment and produces garbled multi-call results.
- **The one-hop alias lookup's paren offset is `marker.length - 1`, not
  `identifier.length + 1`.** The marker is `` `${identifier}=oe(` ``; the
  shorter offset lands 2 characters short of the real `(`, on the `o` of
  `oe`, and silently returns wrong/empty results instead of erroring. This
  exact bug shipped once in a scratch script for a full mining pass before
  being caught (`endsWith` sanity comment is in `mine-default-alpha.mjs`).
