import { pageColorByte } from '../../byte.ts'
import { pageColorHue } from '../../hue.ts'
import { clampPageColorNumber } from '../../number/clamp.ts'
import { pageColorPercent } from '../../percent.ts'
import type { PageColorTriple } from '../../triple.ts'

const sextantCount = 6
const half = 0.5
const thirdCount = 3
const third = 1 / thirdCount
const sixth = 1 / sextantCount
const twoThird = third + third

function readHigh(saturation: number, lightness: number): number {
  if (lightness < half) {
    return lightness * (1 + saturation)
  }
  return lightness + saturation - lightness * saturation
}

function wrapTurn(turn: number): number {
  if (turn < 0) {
    return turn + 1
  }
  if (turn > 1) {
    return turn - 1
  }
  return turn
}

function readChannel(low: number, high: number, turn: number): number {
  const wrapped = wrapTurn(turn)
  if (wrapped < sixth) {
    return low + (high - low) * sextantCount * wrapped
  }
  if (wrapped < half) {
    return high
  }
  if (wrapped < twoThird) {
    return low + (high - low) * (twoThird - wrapped) * sextantCount
  }
  return low
}

function readFraction(percent: number): number {
  return clampPageColorNumber(percent, pageColorPercent) / pageColorPercent
}

export function convertPageColorHslToRgb([
  hue,
  saturation,
  lightness,
]: PageColorTriple): PageColorTriple {
  const turn = (hue % pageColorHue.full) / pageColorHue.full
  const light = readFraction(lightness)
  const high = readHigh(readFraction(saturation), light)
  const low = light + light - high
  return [
    readChannel(low, high, turn + third) * pageColorByte.max,
    readChannel(low, high, turn) * pageColorByte.max,
    readChannel(low, high, turn - third) * pageColorByte.max,
  ]
}
