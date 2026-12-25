import type { SettingsNode } from '../node.ts'
import { type TextLayout, readLayout } from '../layout.ts'
import { findLineBreak } from '../line/break/find.ts'
import { findLineStart } from '../line/start/find.ts'
import { findTextMark } from '../mark/find.ts'
import { textMark } from '../mark.ts'
import { readNodeEnd } from '../node/end/read.ts'
import { spliceText } from '../splice.ts'

const commentOnLine = /\/\*.*?\*\/|\/\/.*/gv

type PropertyAddition = Readonly<{
  key: string
  parent: SettingsNode
  previous: SettingsNode | undefined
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
  const beside = text.slice(after, lineEnd).replaceAll(commentOnLine, '')
  if (beside.includes('/*')) {
    return after
  }
  return lineEnd
}

function addLine(
  text: string,
  previousEnd: number,
  { line, lineEnd }: Readonly<{ line: string; lineEnd: number }>
): string {
  const comma = findTextMark(text, previousEnd, textMark.comma)
  if (comma === undefined) {
    const position = findLinePosition(text, previousEnd, lineEnd)
    const added = insertText(text, position, line)
    return insertText(added, previousEnd, textMark.comma)
  }
  return insertText(
    text,
    findLinePosition(text, comma + 1, lineEnd),
    line + textMark.comma
  )
}

function readNextStart(parent: SettingsNode, { offset }: SettingsNode): number {
  const next = parent.children?.find((child) => child.offset > offset)
  return next?.offset ?? readNodeEnd(parent)
}

function addAfter(
  addition: PropertyAddition,
  previous: SettingsNode,
  layout: TextLayout
): string {
  const { parent, text } = addition
  const indent = readIndent(text, previous.offset)
  const property = writeProperty(addition, indent, layout)
  const end = readNodeEnd(previous)
  const comma = findTextMark(text, end, textMark.comma) ?? end - 1
  const lineEnd = findLineBreak(text, comma + 1)?.start ?? text.length
  if (lineEnd >= readNextStart(parent, previous)) {
    return insertText(text, end, `, ${property}`)
  }
  return addLine(text, end, {
    line: layout.eol + indent + property,
    lineEnd,
  })
}

function addFirst(
  addition: PropertyAddition,
  { offset }: SettingsNode,
  layout: TextLayout
): string {
  const { parent, text } = addition
  const indent = readIndent(text, offset)
  const property = writeProperty(addition, indent, layout) + textMark.comma
  const start = parent.offset + 1
  const lineEnd = findLineBreak(text, start)?.start ?? text.length
  if (lineEnd >= offset) {
    return insertText(text, offset, `${property} `)
  }
  return insertText(
    text,
    findLinePosition(text, start, lineEnd),
    layout.eol + indent + property
  )
}

export function addProperty(addition: PropertyAddition): string {
  const layout = readLayout(addition.text)
  const { parent, previous } = addition
  const first = parent.children?.at(0)
  if (first === undefined) {
    return addToEmpty(addition, layout)
  }
  if (previous === undefined) {
    return addFirst(addition, first, layout)
  }
  return addAfter(addition, previous, layout)
}
