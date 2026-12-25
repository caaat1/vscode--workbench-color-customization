import { findLineBreak } from '../line/break/find.ts'
import { findLineStart } from '../line/start/find.ts'
import { findTextMark } from '../mark/find.ts'
import { textMark } from '../mark.ts'
import type { SettingsNode } from '../node.ts'
import { readNodeEnd } from '../node/end/read.ts'
import { spliceText } from '../splice.ts'

function removeLine(text: string, offset: number): string {
  const lineBreak = findLineBreak(text, offset)
  if (lineBreak === undefined) {
    return text
  }
  const start = findLineStart(text, offset)
  if (text.slice(start, lineBreak.start).trim() === '') {
    return spliceText(text, { end: lineBreak.end, start }, '')
  }
  return text.slice(0, offset) + text.slice(offset).trimStart()
}

function removeMark(text: string, offset: number | undefined): string {
  if (offset === undefined) {
    return text
  }
  return spliceText(text, { end: offset + 1, start: offset }, '')
}

function readInnerComment(
  text: string,
  { children = [] }: SettingsNode
): string {
  const [key, value] = children
  if (key === undefined || value === undefined) {
    return ''
  }
  const keyEnd = readNodeEnd(key)
  const colon = findTextMark(text, keyEnd, textMark.colon) ?? keyEnd
  const afterColon = text.slice(colon + textMark.colon.length, value.offset)
  return (text.slice(keyEnd, colon) + afterColon).trimStart()
}

function findCommaBefore(
  text: string,
  property: SettingsNode
): number | undefined {
  const previous = property.parent?.children?.findLast(
    ({ offset }) => offset < property.offset
  )
  if (previous === undefined) {
    return undefined
  }
  return findTextMark(text, readNodeEnd(previous), textMark.comma)
}

export function removeProperty(text: string, property: SettingsNode): string {
  const end = readNodeEnd(property)
  const { offset: start } = property
  const comma = findTextMark(text, end, textMark.comma)
  const removed = spliceText(
    removeMark(text, comma),
    { end, start },
    readInnerComment(text, property)
  )
  const cleaned = removeLine(removed, start)
  if (comma === undefined) {
    return removeMark(cleaned, findCommaBefore(text, property))
  }
  return cleaned
}
