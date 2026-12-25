import type { HtmlAttributeMap } from '../attribute.ts'
import { renderHtmlAttribute } from '../attribute/render.ts'

export function renderHtmlVoid(
  tag: 'img' | 'input' | 'link' | 'meta',
  attribute: HtmlAttributeMap
): string {
  return `<${tag}${renderHtmlAttribute(attribute)}>`
}
