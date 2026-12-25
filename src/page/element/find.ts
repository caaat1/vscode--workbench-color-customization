export function findPageElement<T_Element extends Element>(
  selector: string,
  kind: abstract new () => T_Element,
  parent: Readonly<ParentNode> = document
): T_Element | undefined {
  const found = parent.querySelector(selector)
  if (found instanceof kind) {
    return found
  }
  return undefined
}
