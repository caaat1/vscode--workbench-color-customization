import type { HtmlAttributeMap } from '../attribute.ts'
import { renderHtmlAttribute } from '../attribute/render.ts'

export function renderHtmlElement(
  tag: string,
  attribute: HtmlAttributeMap,
  content: string
): string {
  return `<${tag}${renderHtmlAttribute(attribute)}>${content}</${tag}>`
}
