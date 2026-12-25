import { pageColorByte } from '../byte.ts'
import { readPageColorNumber } from '../number/read.ts'
import { pageColorPercent } from '../percent.ts'
import type { PageColorTriple } from '../triple.ts'

function readChannel(text: string): number | undefined {
  const percent = readPageColorNumber(text, '%')
  if (percent === undefined) {
    return readPageColorNumber(text, '')
  }
  return (percent / pageColorPercent) * pageColorByte.max
}

export function parsePageColorRgb(
  first: string,
  second: string,
  third: string
): PageColorTriple | undefined {
  const red = readChannel(first)
  const green = readChannel(second)
  const blue = readChannel(third)
  if (red === undefined || green === undefined || blue === undefined) {
    return undefined
  }
  return [red, green, blue]
}
