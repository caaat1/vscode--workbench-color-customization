import { DEFAULT_COLOR_VALUE, DEFAULT_VALUE_PATTERN } from './branch.js'

// Unlike leaf.js's own raw hex input (no '#', validated separately in
// colorBranchesPanel.ts's HEX_PATTERN before this project's own code prefixes
// it), a pasted colorCustomizations JSON blob already holds VS Code's real,
// on-disk value shape — hex values carry their own leading '#'.
const IMPORTED_HEX_PATTERN = /^#[0-9a-f]{8}$/i

/**
 * Validates a hand-pasted JSON blob against the exact shape
 * `workbench.colorCustomizations` itself requires — a flat object whose
 * every value is either the `DEFAULT_COLOR_VALUE` sentinel or an 8-digit
 * `#RRGGBBAA` hex string — before it's ever allowed to reach `saveColorData`.
 * Deliberately does not reject a key the color registry doesn't recognize
 * (same tolerance `getTierContents` already gives a non-standard key) —
 * only the *value*'s shape is this function's concern. Throws a single
 * `Error` describing the first problem found, since a fail-fast message the
 * user can act on immediately beats collecting every problem in one blob.
 *
 * `text` must be the `colorCustomizations` object itself, exactly what
 * `exportColorDataToClipboard` (store/clipboard.ts) produces — never a
 * whole `settings.json`. Pasting a full settings file parses as valid JSON
 * (this function's `JSON.parse` step succeeds), but then fails on the
 * first unrelated top-level setting whose value isn't a color string (e.g.
 * `"json.schemas"`, an array/object) — a real, observed point of confusion,
 * see CLAUDE.md's "Import/Export" section.
 */
export function parseColorCustomizationsJson(
  text: string
): Record<string, string> {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`Clipboard content is not valid JSON: ${message}`, {
      cause: error,
    })
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error(
      'Clipboard content must be a JSON object of colorId → value pairs.'
    )
  }
  const entries = Object.entries(parsed as Record<string, unknown>).map(
    ([key, value]): [string, string] => {
      if (typeof value !== 'string') {
        throw new Error(
          `Invalid value for "${key}": expected a string, got ${typeof value}.`
        )
      }
      if (DEFAULT_VALUE_PATTERN.test(value)) {
        return [key, DEFAULT_COLOR_VALUE]
      }
      if (!IMPORTED_HEX_PATTERN.test(value)) {
        throw new Error(
          `Invalid value for "${key}": expected "${DEFAULT_COLOR_VALUE}" or an 8-digit hex color like "#ff0000ff", got "${value}".`
        )
      }
      return [key, value]
    }
  )
  return Object.fromEntries(entries)
}
