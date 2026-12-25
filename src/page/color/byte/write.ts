import { pageColorByte } from '../byte.ts'
import { clampPageColorNumber } from '../number/clamp.ts'

export function writePageColorByte(value: number): string {
  return clampPageColorNumber(Math.round(value), pageColorByte.max)
    .toString(pageColorByte.radix)
    .padStart(pageColorByte.length, '0')
}
