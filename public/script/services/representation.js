// Picker-side color representation switching — the R/G/B/A sliders and
// the actual stored value (always a plain hex string, see
// colorData/branch.ts) never change; only how each leaf's own text field
// displays and accepts a color changes, and only for this session (no
// persistence yet — every fresh panel open starts back at hex). The
// single authority both this file's own switcher and leaf.js's per-row
// wiring lean on: parseColorInput accepts hex/rgb()/hsl() interchangeably
// regardless of which representation is currently active (so pasting a
// hex value while in RGB mode still works), and formatColorForDisplay
// renders a resolved value back out in whichever representation is
// currently selected.

const HEX_SHORTHAND_PATTERN = /^[0-9a-fA-F]{3,4}$/
const HEX_BARE_RGB_PATTERN = /^[0-9a-fA-F]{6}$/
const HEX_FULL_PATTERN = /^[0-9a-fA-F]{8}$/
const HEX_LEADING_HASH_PATTERN = /^#/

// Accepts both the classic comma-separated syntax and the modern space/
// slash-alpha syntax — pasted values increasingly come from browser
// devtools defaulting to the latter, and there's no reason to reject one
// over the other. deg on hue is optional and ignored either way.
//
// Each number component is (?:\d+(?:\.\d+)?|\.\d+) — a CSS-syntax
// unsigned number: digits with an optional .digits tail ("123",
// "123.45"), or a leading-dot decimal (".45"). Deliberately not the
// looser [\d.]+ this used to be, which happily matched something like
// "1..2" as if it were one real number — Number.parseFloat then silently
// truncates at the second dot instead of erroring, so a malformed
// decimal was quietly accepted as "1" rather than rejected outright.
const RGB_PATTERN =
  /^rgba?\(\s*((?:\d+(?:\.\d+)?|\.\d+)%?)\s*[,\s]\s*((?:\d+(?:\.\d+)?|\.\d+)%?)\s*[,\s]\s*((?:\d+(?:\.\d+)?|\.\d+)%?)\s*(?:[,/]\s*((?:\d+(?:\.\d+)?|\.\d+)%?)\s*)?\)$/i
const HSL_PATTERN =
  /^hsla?\(\s*((?:\d+(?:\.\d+)?|\.\d+))(?:deg)?\s*[,\s]\s*((?:\d+(?:\.\d+)?|\.\d+))%\s*[,\s]\s*((?:\d+(?:\.\d+)?|\.\d+))%\s*(?:[,/]\s*((?:\d+(?:\.\d+)?|\.\d+)%?)\s*)?\)$/i

// Not `DEFAULT_VALUE`/`isDefaultValue` — leaf.js already declares those,
// and every classic <script> tag on this page shares one global lexical
// scope (see search.js's own comment on the same gotcha), so reusing
// those exact names here would throw a SyntaxError. Duplicated rather
// than referenced across files on purpose — the check is one line, and a
// documented duplicate is safer here than an undocumented cross-file
// reliance on leaf.js's own internal naming staying stable.
const REPRESENTATION_DEFAULT_VALUE = 'default'

function isRepresentationDefaultValue(value) {
  return value.trim().toLowerCase() === REPRESENTATION_DEFAULT_VALUE
}

function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function toHexByte(value) {
  return clampNumber(Math.round(value), 0, 255).toString(16).padStart(2, '0')
}

// A raw rgb() component is either a plain 0-255 number or a CSS
// percentage ("50%") — both real syntax, and a pasted value could use
// either.
function parseRgbComponent(raw) {
  return raw.endsWith('%')
    ? (Number.parseFloat(raw) / 100) * 255
    : Number.parseFloat(raw)
}

// A raw alpha component is either 0-1 ("0.5") or a percentage ("50%") —
// same reasoning as parseRgbComponent above.
function parseAlphaComponent(raw) {
  return raw.endsWith('%')
    ? Number.parseFloat(raw) / 100
    : Number.parseFloat(raw)
}

function hueToRgbComponent(p, q, tRaw) {
  let t = tRaw
  if (t < 0) {
    t += 1
  }
  if (t > 1) {
    t -= 1
  }
  if (t < 1 / 6) {
    return p + (q - p) * 6 * t
  }
  if (t < 1 / 2) {
    return q
  }
  if (t < 2 / 3) {
    return p + (q - p) * (2 / 3 - t) * 6
  }
  return p
}

// Standard HSL-to-RGB conversion — h in degrees (any range, wrapped),
// s/l in 0-100. Returns [r, g, b] each 0-255.
function hslToRgb(h360, s100, l100) {
  const h = (((h360 % 360) + 360) % 360) / 360
  const s = clampNumber(s100, 0, 100) / 100
  const l = clampNumber(l100, 0, 100) / 100
  if (s === 0) {
    const gray = l * 255
    return [gray, gray, gray]
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  return [
    hueToRgbComponent(p, q, h + 1 / 3) * 255,
    hueToRgbComponent(p, q, h) * 255,
    hueToRgbComponent(p, q, h - 1 / 3) * 255,
  ]
}

// Standard RGB-to-HSL conversion — r/g/b each 0-255. Returns
// [h, s, l] as [0-360, 0-100, 0-100].
function rgbToHsl(r255, g255, b255) {
  const r = r255 / 255
  const g = g255 / 255
  const b = b255 / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) {
    return [0, 0, l * 100]
  }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h
  if (max === r) {
    h = (g - b) / d + (g < b ? 6 : 0)
  } else if (max === g) {
    h = (b - r) / d + 2
  } else {
    h = (r - g) / d + 4
  }
  return [h * 60, s * 100, l * 100]
}

function parseHexColor(value, unsetAlpha) {
  const stripped = value.replace(HEX_LEADING_HASH_PATTERN, '')
  const expanded = HEX_SHORTHAND_PATTERN.test(stripped)
    ? [...stripped].map((digit) => digit + digit).join('')
    : stripped
  const withAlpha = HEX_BARE_RGB_PATTERN.test(expanded)
    ? expanded + unsetAlpha
    : expanded
  return HEX_FULL_PATTERN.test(withAlpha) ? withAlpha.toLowerCase() : null
}

function parseRgbColor(value, unsetAlpha) {
  const match = RGB_PATTERN.exec(value)
  if (!match) {
    return null
  }
  const [, rRaw, gRaw, bRaw, aRaw] = match
  const r = parseRgbComponent(rRaw)
  const g = parseRgbComponent(gRaw)
  const b = parseRgbComponent(bRaw)
  if ([r, g, b].some((component) => Number.isNaN(component))) {
    return null
  }
  const alphaByte =
    aRaw === undefined
      ? unsetAlpha
      : toHexByte(clampNumber(parseAlphaComponent(aRaw), 0, 1) * 255)
  return toHexByte(r) + toHexByte(g) + toHexByte(b) + alphaByte
}

function parseHslColor(value, unsetAlpha) {
  const match = HSL_PATTERN.exec(value)
  if (!match) {
    return null
  }
  const [, hRaw, sRaw, lRaw, aRaw] = match
  const h = Number.parseFloat(hRaw)
  const s = Number.parseFloat(sRaw)
  const l = Number.parseFloat(lRaw)
  if ([h, s, l].some((component) => Number.isNaN(component))) {
    return null
  }
  const [r, g, b] = hslToRgb(h, s, l)
  const alphaByte =
    aRaw === undefined
      ? unsetAlpha
      : toHexByte(clampNumber(parseAlphaComponent(aRaw), 0, 1) * 255)
  return toHexByte(r) + toHexByte(g) + toHexByte(b) + alphaByte
}

// The single authority for "what canonical 8-digit lowercase hex, if
// any, does this arbitrary typed/pasted text resolve to" — tried in this
// order since hex is the common case and cheapest to check. unsetAlpha
// is always this specific field's own data-unset-alpha (leaf.ts's
// unsetAlphaFor), used whenever a value carries no alpha of its own (a
// bare 6-digit hex, or an rgb()/hsl() with no fourth argument) —
// deliberately format-agnostic: parsing never depends on which
// representation happens to be active, only on what the text itself
// actually looks like.
function parseColorInput(rawValue, unsetAlpha) {
  const value = rawValue.trim()
  return (
    parseHexColor(value, unsetAlpha) ??
    parseRgbColor(value, unsetAlpha) ??
    parseHslColor(value, unsetAlpha)
  )
}

// Trims to at most 3 decimals and drops float noise (e.g. the raw
// division for 0x7f/255 is 0.4980392156862745) — matches how a
// hand-written CSS alpha value would actually look.
function formatAlphaFraction(alphaByte) {
  const fraction = Number.parseInt(alphaByte, 16) / 255
  return Number(fraction.toFixed(3)).toString()
}

function formatRgbColor(hex8) {
  const r = Number.parseInt(hex8.slice(0, 2), 16)
  const g = Number.parseInt(hex8.slice(2, 4), 16)
  const b = Number.parseInt(hex8.slice(4, 6), 16)
  const alphaByte = hex8.slice(6, 8)
  return alphaByte === 'ff'
    ? `rgb(${r}, ${g}, ${b})`
    : `rgba(${r}, ${g}, ${b}, ${formatAlphaFraction(alphaByte)})`
}

function formatHslColor(hex8) {
  const r = Number.parseInt(hex8.slice(0, 2), 16)
  const g = Number.parseInt(hex8.slice(2, 4), 16)
  const b = Number.parseInt(hex8.slice(4, 6), 16)
  const alphaByte = hex8.slice(6, 8)
  const [h, s, l] = rgbToHsl(r, g, b)
  const hRounded = Math.round(h)
  const sRounded = Math.round(s)
  const lRounded = Math.round(l)
  return alphaByte === 'ff'
    ? `hsl(${hRounded}, ${sRounded}%, ${lRounded}%)`
    : `hsla(${hRounded}, ${sRounded}%, ${lRounded}%, ${formatAlphaFraction(alphaByte)})`
}

// hex representation is a plain pass-through, not `#${hex8}` — the
// existing convention throughout this project (leaf.ts's own rendered
// value, the [#] hint explaining a leading # is optional) is bare hex by
// default, so "hex" mode has to mean exactly what already renders today,
// not a new, different-looking default.
function formatColorForDisplay(hex8, representation) {
  if (representation === 'rgb') {
    return formatRgbColor(hex8)
  }
  if (representation === 'hsl') {
    return formatHslColor(hex8)
  }
  return hex8
}

const REPRESENTATION_PLACEHOLDERS = {
  hex: 'rrggbbaa',
  hsl: 'hsl(h, s%, l%)',
  rgb: 'rgb(r, g, b)',
}

// The one piece of state actually meant to cross files — both this
// switcher and every leaf row's own blur handler need to agree on which
// representation is currently active. Exposed to leaf.js as
// window.getActiveRepresentation() below, not read as a bare identifier.
let activeRepresentation = 'hex'

// Every .rgb-input still holding a real, resolved value gets reformatted
// into whichever representation is now active — a field currently
// focused is skipped so an in-progress edit is never clobbered out from
// under the person typing it. Placeholders update unconditionally
// (empty fields have no value to disturb), so an empty field always
// hints at the syntax actually expected right now.
function reformatAllColorInputs() {
  // Drives .rgb-input's own representation-specific width (leaf.css) —
  // body carries this rather than each field individually, since every
  // field switches representation together, in lockstep, never one at a
  // time.
  document.body.dataset.representation = activeRepresentation
  const placeholder = REPRESENTATION_PLACEHOLDERS[activeRepresentation]
  for (const input of document.querySelectorAll('.rgb-input')) {
    input.placeholder = placeholder
    if (document.activeElement === input) {
      continue
    }
    const value = input.value
    if (value === '' || isRepresentationDefaultValue(value)) {
      continue
    }
    const parsed = parseColorInput(value, input.dataset.unsetAlpha)
    if (parsed !== null) {
      input.value = formatColorForDisplay(parsed, activeRepresentation)
    }
  }
  // "A leading # is optional here" (leaf.ts) is specifically about hex
  // syntax and means nothing for rgb()/hsl() — those already explain
  // themselves via the placeholder swap just above instead.
  const hideHashHint = activeRepresentation !== 'hex'
  for (const hint of document.querySelectorAll('.hint.hash')) {
    hint.classList.toggle('hidden', hideHashHint)
  }
}

const representationSelect = document.getElementById('representation-select')
if (representationSelect) {
  representationSelect.addEventListener('change', () => {
    activeRepresentation = representationSelect.value
    reformatAllColorInputs()
  })
}

// Exposed via window.* explicitly, not as bare identifiers — this
// codebase's own established pattern for a value one classic <script>
// tag needs from another (window.vscode/vscodeApi is the existing
// example), and the only way ESLint's no-undef can tell these are
// genuinely meant to be shared rather than flagging leaf.js's own call
// sites as unresolved globals. getActiveRepresentation is a function
// rather than a raw window.activeRepresentation property so every one of
// these three has the same "call a function to reach this file's state"
// shape, not two different access patterns for what's conceptually the
// same kind of dependency.
window.parseColorInput = parseColorInput
window.formatColorForDisplay = formatColorForDisplay
window.getActiveRepresentation = () => activeRepresentation
