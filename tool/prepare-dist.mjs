// Ensures dist/vsix exists before vsce writes into it. vsce's own --out flag
// does not create missing directories itself, and fails inconsistently
// depending on which intermediate directories already happen to exist
// (silently writes a misnamed file if the parent exists but not the target;
// throws ENOENT if neither does) — so this runs right after dist:clean has
// cleared any previous .vsix, restoring the empty directory dist:clean's
// own glob-delete leaves behind on a fresh checkout where it never existed.
import { mkdirSync } from 'node:fs'

mkdirSync('dist/vsix', { recursive: true })
