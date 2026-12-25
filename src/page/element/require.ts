import { message } from '../../message.ts'

import { findPageElement } from './find.ts'

export function requirePageElement<T_Element extends Element>(
  selector: string,
  kind: abstract new () => T_Element,
  parent: Readonly<ParentNode> = document
): T_Element {
  const found = findPageElement(selector, kind, parent)
  if (found === undefined) {
    throw new Error(message.page.problem.elementMissing(selector))
  }
  return found
}
