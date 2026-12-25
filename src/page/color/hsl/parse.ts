import { readPageColorNumber } from '../number/read.ts'
import type { PageColorTriple } from '../triple.ts'

import { convertPageColorHslToRgb } from './to/rgb.ts'

export function parsePageColorHsl(
  first: string,
  second: string,
  third: string
): PageColorTriple | undefined {
  const hue =
    readPageColorNumber(first, 'deg') ?? readPageColorNumber(first, '')
  const saturation = readPageColorNumber(second, '%')
  const lightness = readPageColorNumber(third, '%')
  if (
    hue === undefined ||
    saturation === undefined ||
    lightness === undefined
  ) {
    return undefined
  }
  return convertPageColorHslToRgb([hue, saturation, lightness])
}
