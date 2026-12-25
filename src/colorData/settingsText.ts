import type { Node, ParseError } from 'jsonc-parser'
import { createScanner, findNodeAtLocation, parseTree } from 'jsonc-parser'

import type { ColorEdit } from './change.js'
import { readLayout, type TextLayout } from './settingsText/layout.js'

const COLON = ':'
const COMMA = ','
const LINE_BREAK = /\r?\n/

export interface SettingsTextOptions {
  readonly edits: readonly ColorEdit[]
  readonly path: readonly string[]
  readonly text: string
}

interface PropertyAddition {
  readonly key: string
  readonly parent: Node
  readonly text: string
  readonly value: unknown
}

function endOf(node: Node): number {
  return node.offset + node.length
}

function splice(
  text: string,
  start: number,
  end: number,
  inserted: string
): string {
  return `${text.slice(0, start)}${inserted}${text.slice(end)}`
}

function parseSettings(text: string): Node {
  const errors: ParseError[] = []
  const root = parseTree(text, errors, { allowTrailingComma: true })
  if (root?.type !== 'object' || errors.length > 0) {
    throw new SyntaxError('The settings are not a valid JSON object.')
  }
  return root
}

function findMark(
  text: string,
  offset: number,
  mark: string
): number | undefined {
  const scanner = createScanner(text, true)
  scanner.setPosition(offset)
  scanner.scan()
  const found = scanner.getTokenOffset()
  return text.startsWith(mark, found) ? found : undefined
}

function findComma(text: string, offset: number): number | undefined {
  return findMark(text, offset, COMMA)
}

function indentAt(text: string, offset: number): string {
  const lineStart = text.lastIndexOf('\n', offset - 1) + 1
  return /^[\t ]*/.exec(text.slice(lineStart, offset))?.[0] ?? ''
}

function writeProperty(
  { key, value }: { key: string; value: unknown },
  indent: string,
  { eol, unit }: TextLayout
): string {
  const json = JSON.stringify(value, undefined, unit)
  return `${JSON.stringify(key)}: ${json.split('\n').join(`${eol}${indent}`)}`
}

function addToEmpty(addition: PropertyAddition, layout: TextLayout): string {
  const { parent, text } = addition
  const outer = indentAt(text, parent.offset)
  const indent = `${outer}${layout.unit}`
  const property = writeProperty(addition, indent, layout)
  const close = endOf(parent) - 1
  const inner = text.slice(parent.offset + 1, close).trimEnd()
  return splice(
    text,
    parent.offset + 1 + inner.length,
    close,
    `${layout.eol}${indent}${property}${layout.eol}${outer}`
  )
}

function addAfterLast(
  addition: PropertyAddition,
  last: Node,
  layout: TextLayout
): string {
  const { parent, text } = addition
  const indent = indentAt(text, last.offset)
  const property = writeProperty(addition, indent, layout)
  const comma = findComma(text, endOf(last))
  const after = comma === undefined ? endOf(last) : comma + 1
  const lineBreak = LINE_BREAK.exec(text.slice(after))
  const lineEnd = after + (lineBreak?.index ?? text.length)
  if (lineEnd >= endOf(parent)) {
    return splice(text, endOf(last), endOf(last), `, ${property}`)
  }
  const beside = text.slice(after, lineEnd)
  const opensBlock = beside.lastIndexOf('/*') > beside.lastIndexOf('*/')
  const position = opensBlock && !beside.includes('//') ? after : lineEnd
  const trailing = comma === undefined ? '' : COMMA
  const added = splice(
    text,
    position,
    position,
    `${layout.eol}${indent}${property}${trailing}`
  )
  return comma === undefined ? splice(added, after, after, COMMA) : added
}

function addProperty(addition: PropertyAddition): string {
  const layout = readLayout(addition.text)
  const last = addition.parent.children?.at(-1)
  return last === undefined
    ? addToEmpty(addition, layout)
    : addAfterLast(addition, last, layout)
}

function removeLine(text: string, offset: number): string {
  const lineStart = text.lastIndexOf('\n', offset - 1) + 1
  const lineBreak = LINE_BREAK.exec(text.slice(offset))
  if (lineBreak === null) {
    return text
  }
  const lineEnd = offset + lineBreak.index
  return text.slice(lineStart, lineEnd).trim() === ''
    ? splice(text, lineStart, lineEnd + lineBreak[0].length, '')
    : `${text.slice(0, offset)}${text.slice(offset).trimStart()}`
}

function readInnerComment(text: string, property: Node): string {
  const [key, value] = property.children ?? []
  if (key === undefined || value === undefined) {
    return ''
  }
  const colon = findMark(text, endOf(key), COLON) ?? endOf(key)
  const beforeColon = text.slice(endOf(key), colon)
  const afterColon = text.slice(colon + COLON.length, value.offset)
  return `${beforeColon}${afterColon}`.trimStart()
}

function removeProperty(text: string, property: Node): string {
  const siblings = property.parent?.children ?? []
  const previous = siblings[siblings.indexOf(property) - 1]
  const own = findComma(text, endOf(property))
  const before =
    own === undefined && previous !== undefined
      ? findComma(text, endOf(previous))
      : undefined
  const withoutOwn = own === undefined ? text : splice(text, own, own + 1, '')
  const removed = splice(
    withoutOwn,
    property.offset,
    endOf(property),
    readInnerComment(text, property)
  )
  const cleaned = removeLine(removed, property.offset)
  return before === undefined
    ? cleaned
    : splice(cleaned, before, before + 1, '')
}

function nest(path: readonly string[], value: unknown): unknown {
  const [segment, ...rest] = path
  return segment === undefined ? value : { [segment]: nest(rest, value) }
}

function setValue(
  text: string,
  path: readonly string[],
  value: unknown
): string {
  let parent = parseSettings(text)
  for (const [index, key] of path.entries()) {
    if (parent.type !== 'object') {
      throw new TypeError(`${path.slice(0, index).join(' > ')} is no object.`)
    }
    const child = findNodeAtLocation(parent, [key])
    if (child === undefined) {
      const nested = nest(path.slice(index + 1), value)
      return addProperty({ key, parent, text, value: nested })
    }
    parent = child
  }
  return splice(text, parent.offset, endOf(parent), JSON.stringify(value))
}

function removeValue(text: string, path: readonly string[]): string {
  const node = findNodeAtLocation(parseSettings(text), [...path])
  return node?.parent === undefined ? text : removeProperty(text, node.parent)
}

export function writeColorEdits({
  edits,
  path,
  text,
}: SettingsTextOptions): string {
  let written = text.trim() === '' ? '{}\n' : text
  for (const { key, value } of edits) {
    const target = [...path, key]
    written =
      value === undefined
        ? removeValue(written, target)
        : setValue(written, target, value)
  }
  return written
}
