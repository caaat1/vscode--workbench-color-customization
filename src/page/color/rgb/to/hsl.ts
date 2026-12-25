import { pageColorByte } from '../../byte.ts'
import { pageColorHue } from '../../hue.ts'
import { pageColorPercent } from '../../percent.ts'
import type { PageColorTriple } from '../../triple.ts'

const double = 2
const half = 0.5
const sextant = { blue: 4, green: 2, whole: 6 }

function readHue(
  [red, green, blue]: PageColorTriple,
  max: number,
  range: number
): number {
  if (max === red) {
    const offset = (green - blue) / range
    if (green < blue) {
      return offset + sextant.whole
    }
    return offset
  }
  if (max === green) {
    return (blue - red) / range + sextant.green
  }
  return (red - green) / range + sextant.blue
}

function readSaturation(max: number, min: number): number {
  const sum = max + min
  if (sum / double > half) {
    return (max - min) / (double - max - min)
  }
  return (max - min) / sum
}

export function convertPageColorRgbToHsl([
  red,
  green,
  blue,
]: PageColorTriple): PageColorTriple {
  const channel: PageColorTriple = [
    red / pageColorByte.max,
    green / pageColorByte.max,
    blue / pageColorByte.max,
  ]
  const max = Math.max(...channel)
  const min = Math.min(...channel)
  const lightness = ((max + min) / double) * pageColorPercent
  if (max === min) {
    return [0, 0, lightness]
  }
  return [
    readHue(channel, max, max - min) * pageColorHue.sextant,
    readSaturation(max, min) * pageColorPercent,
    lightness,
  ]
}
