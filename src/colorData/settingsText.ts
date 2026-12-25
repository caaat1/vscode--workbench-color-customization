import { message } from '../message.ts'
import type { UnknownRecord } from '../record.ts'

import type { ColorEdit } from './change.ts'
import type { SettingsNode } from './settingsText/node.ts'
import { readNodeEnd } from './settingsText/node/end/read.ts'
import { parseSettingsNode } from './settingsText/node/parse.ts'
import { findPropertyNodeBefore } from './settingsText/node/property/before/find.ts'
import { findPropertyNode } from './settingsText/node/property/find.ts'
import { addProperty } from './settingsText/property/add.ts'
import { removeProperty } from './settingsText/property/remove.ts'
import { spliceText } from './settingsText/splice.ts'

type SettingsTextOptions = Readonly<{
  edits: readonly ColorEdit[]
  path: readonly string[]
  text: string
}>

type SettingsValue = Readonly<{
  key: string
  path: readonly string[]
  value: unknown
}>

type FoundParent = Readonly<{
  missing: readonly string[]
  node: SettingsNode
}>

function findParent(text: string, path: readonly string[]): FoundParent {
  let node = parseSettingsNode(text)
  for (const [index, key] of path.entries()) {
    const child = findPropertyNode(node, key)?.children?.at(1)
    if (child === undefined) {
      return { missing: path.slice(index), node }
    }
    if (child.type !== 'object') {
      const parentPath = path.slice(0, index + 1).join(' > ')
      throw new TypeError(message.error.settingsPathNoObject(parentPath))
    }
    node = child
  }
  return { missing: [], node }
}

function nestValue(
  path: readonly string[],
  { key, value }: SettingsValue
): UnknownRecord {
  let nested: UnknownRecord = { [key]: value }
  for (const segment of path.toReversed()) {
    nested = { [segment]: nested }
  }
  return nested
}

function setValue(text: string, target: SettingsValue): string {
  const { missing, node } = findParent(text, target.path)
  const [first, ...rest] = missing
  if (first !== undefined) {
    return addProperty({
      key: first,
      parent: node,
      previous: node.children?.at(-1),
      text,
      value: nestValue(rest, target),
    })
  }
  const { key, value } = target
  const old = findPropertyNode(node, key)?.children?.at(1)
  if (old === undefined) {
    const previous = findPropertyNodeBefore(node, key)
    return addProperty({ key, parent: node, previous, text, value })
  }
  return spliceText(
    text,
    { end: readNodeEnd(old), start: old.offset },
    JSON.stringify(value)
  )
}

function removeValue(
  text: string,
  path: readonly string[],
  key: string
): string {
  let node: SettingsNode | undefined = parseSettingsNode(text)
  for (const segment of path) {
    node = findPropertyNode(node, segment)?.children?.at(1)
  }
  const property = findPropertyNode(node, key)
  if (property === undefined) {
    return text
  }
  return removeProperty(text, property)
}

function fillEmpty(text: string): string {
  if (text.trim() === '') {
    return '{}\n'
  }
  return text
}

export function writeColorEdits({
  edits,
  path,
  text,
}: SettingsTextOptions): string {
  let written = fillEmpty(text)
  for (const { key, value } of edits) {
    if (value === undefined) {
      written = removeValue(written, path, key)
    } else {
      written = setValue(written, { key, path, value })
    }
  }
  return written
}
