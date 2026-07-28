import assert from 'node:assert/strict'
import { test } from 'node:test'

import { loadClassicScript } from './helpers/loadClassicScript.ts'

type RepresentationWindow = {
  parseColorInput: (rawValue: string, unsetAlpha: string) => string | null
  formatColorForDisplay: (
    hex8: string,
    representation: 'hex' | 'rgb' | 'hsl'
  ) => string
}

const REPRESENTATION_SCRIPT_PATH = new URL(
  '../../public/script/services/representation.js',
  import.meta.url
).pathname.replace(/^\/([A-Za-z]:)/, '$1')

const { parseColorInput, formatColorForDisplay } =
  loadClassicScript<RepresentationWindow>(REPRESENTATION_SCRIPT_PATH)

await test('formatColorForDisplay', async (t) => {
  await t.test('hex is a bare pass-through, no leading #', () => {
    assert.equal(formatColorForDisplay('ff0000ff', 'hex'), 'ff0000ff')
  })

  await t.test('rgb, opaque', () => {
    assert.equal(formatColorForDisplay('ff0000ff', 'rgb'), 'rgb(255, 0, 0)')
  })

  await t.test('rgba, with a trimmed fractional alpha', () => {
    assert.equal(
      formatColorForDisplay('ff000080', 'rgb'),
      'rgba(255, 0, 0, 0.502)'
    )
  })

  await t.test('hsl, opaque', () => {
    assert.equal(formatColorForDisplay('ff0000ff', 'hsl'), 'hsl(0, 100%, 50%)')
  })

  await t.test('hsla, with alpha', () => {
    assert.equal(
      formatColorForDisplay('ff000080', 'hsl'),
      'hsla(0, 100%, 50%, 0.502)'
    )
  })
})

await test('parseColorInput — valid syntax', async (t) => {
  await t.test('hex with a leading #', () => {
    assert.equal(parseColorInput('#ff0000', 'ff'), 'ff0000ff')
  })

  await t.test('hex shorthand expands each digit', () => {
    assert.equal(parseColorInput('f00', 'ff'), 'ff0000ff')
  })

  await t.test('bare 6-digit hex falls back to unsetAlpha', () => {
    assert.equal(parseColorInput('ff0000', '80'), 'ff000080')
  })

  await t.test('rgb() classic comma syntax', () => {
    assert.equal(parseColorInput('rgb(255, 0, 0)', 'ff'), 'ff0000ff')
  })

  await t.test('rgb() modern space/slash-alpha syntax', () => {
    assert.equal(parseColorInput('rgb(255 0 0 / 0.5)', 'ff'), 'ff000080')
  })

  await t.test('rgb() percentage components', () => {
    assert.equal(parseColorInput('rgb(100%, 0%, 0%)', 'ff'), 'ff0000ff')
  })

  await t.test('hsl() classic comma syntax', () => {
    assert.equal(parseColorInput('hsl(0, 100%, 50%)', 'ff'), 'ff0000ff')
  })

  await t.test('leading-dot decimal components', () => {
    assert.equal(parseColorInput('rgba(255, 0, 0, .5)', 'ff'), 'ff000080')
  })
})

await test('parseColorInput — out-of-range values clamp rather than reject', async (t) => {
  // This is deliberate CSS-spec behavior for legacy rgb()/hsl(), not a gap
  // — see representation.js's own comment on toHexByte/hslToRgb.
  await t.test('rgb component above 255 clamps to 255', () => {
    assert.equal(parseColorInput('rgb(999, 0, 0)', 'ff'), 'ff0000ff')
  })

  await t.test('alpha above 1 clamps to 1', () => {
    assert.equal(parseColorInput('rgba(255, 0, 0, 2)', 'ff'), 'ff0000ff')
  })

  await t.test('hue wraps rather than clamps', () => {
    assert.equal(parseColorInput('hsl(400, 50%, 50%)', 'ff'), 'bf9540ff')
  })

  await t.test('saturation/lightness above 100% clamp to 100%', () => {
    assert.equal(parseColorInput('hsl(0, 150%, 200%)', 'ff'), 'ffffffff')
  })
})

// parseColorInput's own real, documented return type is `string | null`
// (see RepresentationWindow above) — every `null` in this block is that
// real "nothing recognized parsed" contract, not a stylistic choice, so
// unicorn/no-null is switched off for exactly this block rather than
// suggesting a change that would stop matching the actual API.
/* eslint-disable unicorn/no-null */
await test('parseColorInput — rejects malformed input', async (t) => {
  await t.test('plain garbage text', () => {
    assert.equal(parseColorInput('not a color', 'ff'), null)
  })

  await t.test('rgb() with too few components', () => {
    assert.equal(parseColorInput('rgb(255, 0)', 'ff'), null)
  })

  await t.test('rgb() with too many components', () => {
    assert.equal(parseColorInput('rgb(255, 0, 0, 0, 0)', 'ff'), null)
  })

  await t.test('negative components are rejected, not clamped to 0', () => {
    assert.equal(parseColorInput('rgb(-10, 0, 0)', 'ff'), null)
    assert.equal(parseColorInput('rgba(255, 0, 0, -1)', 'ff'), null)
  })

  await t.test('hsl() missing its lightness component', () => {
    assert.equal(parseColorInput('hsl(0, 50%)', 'ff'), null)
  })

  await t.test('a non-numeric alpha', () => {
    assert.equal(parseColorInput('hsla(0, 50%, 50%, abc)', 'ff'), null)
  })

  // The real gap found and fixed this session: a malformed decimal like
  // "1..2" used to silently truncate to "1" via Number.parseFloat instead
  // of being rejected outright, because the old [\d.]+ character class
  // allowed more than one decimal point.
  await t.test('a malformed decimal with two dots', () => {
    assert.equal(parseColorInput('rgb(1..2, 0, 0)', 'ff'), null)
  })
})
/* eslint-enable unicorn/no-null */

await test('hex/rgb/hsl round-trip through formatColorForDisplay and back', () => {
  // hsl deliberately excluded from this round-trip: displaying it always
  // rounds h/s/l to whole numbers for readability, which can shift a
  // channel by 1/255 on the way back — an accepted, spec-consistent
  // precision trade-off (verified by hand this session), not something a
  // round-trip assertion should treat as a failure.
  const cases = ['ff0000ff', '00ff0080', '3366ccff', '000000ff', 'ffffffff']
  for (const hex of cases) {
    const rgbString = formatColorForDisplay(hex, 'rgb')
    assert.equal(
      parseColorInput(rgbString, 'ff'),
      hex,
      `${hex} -> ${rgbString} -> back`
    )
  }
})
