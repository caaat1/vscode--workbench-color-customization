import { pageColorByte } from '../byte.ts'

export function readPageColorByte(hex: string, index: number): number {
  const start = index * pageColorByte.length
  return Number.parseInt(
    hex.slice(start, start + pageColorByte.length),
    pageColorByte.radix
  )
}
