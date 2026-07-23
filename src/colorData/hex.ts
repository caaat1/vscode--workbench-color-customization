const HEX_WITH_ALPHA_LENGTH = 9 // '#' + 6 rgb digits + 2 alpha digits
const HEX_WITHOUT_ALPHA_LENGTH = 7 // '#' + 6 rgb digits
const HEX_SHORTHAND_WITH_ALPHA_LENGTH = 5 // '#' + 3 rgb digits + 1 alpha digit
const HEX_SHORTHAND_WITHOUT_ALPHA_LENGTH = 4 // '#' + 3 rgb digits
const RGB_LENGTH = 6
const RGB_SHORTHAND_LENGTH = 3
const SHORTHAND_DIGIT_REPEAT = 2 // each shorthand digit expands to two identical hex digits

/**
 * CSS-style shorthand expansion: each digit stands for itself twice, e.g.
 * 'f' -> 'ff', so '#abc' means the same color as '#aabbcc'.
 */
function expandShorthandDigits(digits: string): string {
  return [...digits]
    .map((digit): string => digit.repeat(SHORTHAND_DIGIT_REPEAT))
    .join('')
}

export function splitHex(hex: string): { rgb: string; alpha: string } {
  if (hex.length === HEX_WITH_ALPHA_LENGTH) {
    return {
      rgb: hex.slice(1, 1 + RGB_LENGTH),
      alpha: hex.slice(1 + RGB_LENGTH),
    }
  }
  if (hex.length === HEX_WITHOUT_ALPHA_LENGTH) {
    return { rgb: hex.slice(1), alpha: 'ff' }
  }
  if (hex.length === HEX_SHORTHAND_WITH_ALPHA_LENGTH) {
    return {
      rgb: expandShorthandDigits(hex.slice(1, 1 + RGB_SHORTHAND_LENGTH)),
      alpha: expandShorthandDigits(hex.slice(1 + RGB_SHORTHAND_LENGTH)),
    }
  }
  if (hex.length === HEX_SHORTHAND_WITHOUT_ALPHA_LENGTH) {
    return { rgb: expandShorthandDigits(hex.slice(1)), alpha: 'ff' }
  }
  return { rgb: hex.replace('#', ''), alpha: '' }
}
