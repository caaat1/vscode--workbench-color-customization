import { cutPageColorAlpha } from './alpha/cut.ts'
import { parsePageColorAlpha } from './alpha/parse.ts'
import { writePageColorByte } from './byte/write.ts'
import { parsePageColorHex } from './hex/parse.ts'
import { parsePageColorHsl } from './hsl/parse.ts'
import { parsePageColorRgb } from './rgb/parse.ts'
import type { PageColorTriple } from './triple.ts'

const call = /^(?<kind>hsl|rgb)a?\((?<body>[^\(\)]*)\)$/iv
const channelCount = 3

function parseTriple(
  kind: string,
  channel: readonly string[]
): PageColorTriple | undefined {
  const [first = '', second = '', third = ''] = channel
  if (channel.length !== channelCount) {
    return undefined
  }
  if (kind.toLowerCase() === 'hsl') {
    return parsePageColorHsl(first, second, third)
  }
  return parsePageColorRgb(first, second, third)
}

function parseAlpha(
  alpha: string | undefined,
  fallback: string
): string | undefined {
  if (alpha === undefined) {
    return fallback
  }
  return parsePageColorAlpha(alpha)
}

function parseCall(text: string, fallback: string): string | undefined {
  const { body = '', kind = '' } = call.exec(text)?.groups ?? {}
  const { alpha, channel } = cutPageColorAlpha(body, channelCount)
  const triple = parseTriple(kind, channel)
  const alphaByte = parseAlpha(alpha, fallback)
  if (triple === undefined || alphaByte === undefined) {
    return undefined
  }
  return [...triple.map((each) => writePageColorByte(each)), alphaByte].join('')
}

export function parsePageColor(
  raw: string,
  fallbackAlpha: string
): string | undefined {
  const text = raw.trim()
  return (
    parsePageColorHex(text, fallbackAlpha) ?? parseCall(text, fallbackAlpha)
  )
}
