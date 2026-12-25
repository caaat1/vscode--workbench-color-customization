import type { SettingsNode } from '../node.ts'
import { type TextLayout, readLayout } from '../layout.ts'
import { findLineBreak } from '../line/break/find.ts'
import { findLineStart } from '../line/start/find.ts'
import { findTextMark } from '../mark/find.ts'
import { textMark } from '../mark.ts'
import { readNodeEnd } from '../node/end/read.ts'
import { spliceText } from '../splice.ts'

type PropertyAddition = Readonly<{
  key: string
  parent: SettingsNode
  text: string
  value: unknown
}>

function readIndent(text: string, offset: number): string {
  const line = text.slice(findLineStart(text, offset), offset)
  return /^[\t ]*/v.exec(line)?.at(0) ?? ''
}

function writeProperty(
  { key, value }: Pick<PropertyAddition, 'key' | 'value'>,
  indent: string,
  { eol, unit }: TextLayout
): string {
  const json = JSON.stringify(value, undefined, unit)
  return `${JSON.stringify(key)}: ${json.replaceAll('\n', () => eol + indent)}`
}

function addToEmpty(addition: PropertyAddition, layout: TextLayout): string {
  const { parent, text } = addition
  const outer = readIndent(text, parent.offset)
  const indent = outer + layout.unit
  const property = writeProperty(addition, indent, layout)
  const end = readNodeEnd(parent) - 1
  const inner = text.slice(parent.offset + 1, end).trimEnd()
  return spliceText(
    text,
    { end, start: parent.offset + 1 + inner.length },
    layout.eol + indent + property + layout.eol + outer
  )
}

function insertText(text: string, offset: number, inserted: string): string {
  return spliceText(text, { end: offset, start: offset }, inserted)
}

function findLinePosition(
  text: string,
  after: number,
  lineEnd: number
): number {
  const beside = text.slice(after, lineEnd)
  const isBlockOpen = beside.lastIndexOf('/*') > beside.lastIndexOf('*/')
  if (isBlockOpen && !beside.includes('//')) {
    return after
  }
  return lineEnd
}

function addLine(
  text: string,
  lastEnd: number,
  { line, lineEnd }: Readonly<{ line: string; lineEnd: number }>
): string {
  const comma = findTextMark(text, lastEnd, textMark.comma)
  if (comma === undefined) {
    const position = findLinePosition(text, lastEnd, lineEnd)
    const added = insertText(text, position, line)
    return insertText(added, lastEnd, textMark.comma)
  }
  return insertText(
    text,
    findLinePosition(text, comma + 1, lineEnd),
    line + textMark.comma
  )
}

function addAfterLast(
  addition: PropertyAddition,
  last: SettingsNode,
  layout: TextLayout
): string {
  const { parent, text } = addition
  const indent = readIndent(text, last.offset)
  const property = writeProperty(addition, indent, layout)
  const lastEnd = readNodeEnd(last)
  const comma = findTextMark(text, lastEnd, textMark.comma) ?? lastEnd - 1
  const lineEnd = findLineBreak(text, comma + 1)?.start ?? text.length
  if (lineEnd >= readNodeEnd(parent)) {
    return insertText(text, lastEnd, `, ${property}`)
  }
  return addLine(text, lastEnd, {
    line: layout.eol + indent + property,
    lineEnd,
  })
}

export function addProperty(addition: PropertyAddition): string {
  const layout = readLayout(addition.text)
  const last = addition.parent.children?.at(-1)
  if (last === undefined) {
    return addToEmpty(addition, layout)
  }
  return addAfterLast(addition, last, layout)
}
