const doubled = 2
const shorthand = /^[\da-f]{3,4}$/iv
const opaque = /^[\da-f]{6}$/iv
const full = /^[\da-f]{8}$/iv
const leadingHash = /^#/v

function expandShorthand(digit: string): string {
  if (shorthand.test(digit)) {
    return Array.from(digit, (each) => each.repeat(doubled)).join('')
  }
  return digit
}

function addAlpha(digit: string, fallbackAlpha: string): string {
  if (opaque.test(digit)) {
    return digit + fallbackAlpha
  }
  return digit
}

export function parsePageColorHex(
  text: string,
  fallbackAlpha: string
): string | undefined {
  const hex = addAlpha(
    expandShorthand(text.replace(leadingHash, '')),
    fallbackAlpha
  )
  if (full.test(hex)) {
    return hex.toLowerCase()
  }
  return undefined
}
