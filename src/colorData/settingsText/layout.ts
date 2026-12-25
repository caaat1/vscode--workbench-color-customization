const defaultUnit = '  '

type TextLayout = Readonly<{
  eol: string
  unit: string
}>

function readEol(text: string): string {
  if (text.includes('\r\n')) {
    return '\r\n'
  }
  return '\n'
}

function readLayout(text: string): TextLayout {
  return {
    eol: readEol(text),
    unit: /^[\t ]+(?=["\}])/mv.exec(text)?.at(0) ?? defaultUnit,
  }
}

export { readLayout }
export type { TextLayout }
