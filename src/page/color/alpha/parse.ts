import { pageColorByte } from '../byte.ts'
import { writePageColorByte } from '../byte/write.ts'
import { clampPageColorNumber } from '../number/clamp.ts'
import { readPageColorNumber } from '../number/read.ts'
import { pageColorPercent } from '../percent.ts'

function readFraction(text: string): number | undefined {
  const percent = readPageColorNumber(text, '%')
  if (percent === undefined) {
    return readPageColorNumber(text, '')
  }
  return percent / pageColorPercent
}

export function parsePageColorAlpha(text: string): string | undefined {
  const fraction = readFraction(text)
  if (fraction === undefined) {
    return undefined
  }
  return writePageColorByte(
    clampPageColorNumber(fraction, 1) * pageColorByte.max
  )
}
