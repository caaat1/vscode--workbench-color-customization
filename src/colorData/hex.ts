const opaqueAlpha = 'ff'
const rgbLength = 6
const rgbaLength = 8
const shorthandPattern = /^.{3,4}$/sv

type HexPart = Readonly<{
  alpha: string
  rgb: string
}>

function expandShorthand(digit: string): string {
  if (shorthandPattern.test(digit)) {
    return digit.replaceAll(/./gsv, (each) => each + each)
  }
  return digit
}

export function splitHex(hex: string): HexPart {
  const digit = expandShorthand(hex.slice(1))
  if (digit.length === rgbaLength) {
    return { alpha: digit.slice(rgbLength), rgb: digit.slice(0, rgbLength) }
  }
  if (digit.length === rgbLength) {
    return { alpha: opaqueAlpha, rgb: digit }
  }
  return { alpha: '', rgb: hex.replace('#', '') }
}
