const DEFAULT_UNIT = '  '

export interface TextLayout {
  readonly eol: string
  readonly unit: string
}

export function readLayout(text: string): TextLayout {
  return {
    eol: text.includes('\r\n') ? '\r\n' : '\n',
    unit: /^[\t ]+(?=["}])/m.exec(text)?.[0] ?? DEFAULT_UNIT,
  }
}
