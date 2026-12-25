import { createScanner } from 'jsonc-parser'

export function findTextMark(
  text: string,
  offset: number,
  mark: string
): number | undefined {
  const scanner = createScanner(text, true)
  scanner.setPosition(offset)
  scanner.scan()
  const found = scanner.getTokenOffset()
  if (text.startsWith(mark, found)) {
    return found
  }
  return undefined
}
