type TextRange = Readonly<{
  end: number
  start: number
}>

export function spliceText(
  text: string,
  { end, start }: TextRange,
  inserted: string
): string {
  return text.slice(0, start) + inserted + text.slice(end)
}
