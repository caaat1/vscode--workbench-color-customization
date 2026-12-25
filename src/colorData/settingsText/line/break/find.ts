const pattern = /\r?\n/gv

export type LineBreak = Readonly<{
  end: number
  start: number
}>

export function findLineBreak(
  text: string,
  offset: number
): LineBreak | undefined {
  const [found] = text.slice(offset).matchAll(pattern)
  if (found === undefined) {
    return undefined
  }
  const { 0: mark, index } = found
  const start = offset + index
  return { end: start + mark.length, start }
}
