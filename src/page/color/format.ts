import { pageColorByte } from './byte.ts'
import { readPageColorByte } from './byte/read.ts'
import type { PageColorRepresentation } from './representation.ts'
import { convertPageColorRgbToHsl } from './rgb/to/hsl.ts'
import type { PageColorTriple } from './triple.ts'

const alphaIndex = 3
const alphaDecimal = 3
const blueIndex = 2

function writeCall(
  name: 'hsl' | 'rgb',
  channel: readonly string[],
  alpha: number
): string {
  if (alpha === pageColorByte.max) {
    return `${name}(${channel.join(', ')})`
  }
  const fraction = Number((alpha / pageColorByte.max).toFixed(alphaDecimal))
  return `${name}a(${[...channel, String(fraction)].join(', ')})`
}

function writeHsl(rgb: PageColorTriple, alpha: number): string {
  const [hue, saturation, lightness] = convertPageColorRgbToHsl(rgb)
  return writeCall(
    'hsl',
    [
      String(Math.round(hue)),
      `${String(Math.round(saturation))}%`,
      `${String(Math.round(lightness))}%`,
    ],
    alpha
  )
}

export function formatPageColor(
  hex: string,
  representation: PageColorRepresentation
): string {
  if (representation === 'hex') {
    return hex
  }
  const rgb: PageColorTriple = [
    readPageColorByte(hex, 0),
    readPageColorByte(hex, 1),
    readPageColorByte(hex, blueIndex),
  ]
  const alpha = readPageColorByte(hex, alphaIndex)
  if (representation === 'hsl') {
    return writeHsl(rgb, alpha)
  }
  return writeCall('rgb', rgb.map(String), alpha)
}
