export function listPageElement<T_Element extends Element>(
  selector: string,
  kind: abstract new () => T_Element,
  parent: Readonly<ParentNode> = document
): readonly T_Element[] {
  return [...parent.querySelectorAll(selector)].filter(
    (each): each is T_Element => each instanceof kind
  )
}
