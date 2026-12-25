import type { HtmlAttributeMap } from '../attribute.ts'
import { escapeHtml } from '../escape.ts'

export function renderHtmlAttribute(attribute: HtmlAttributeMap): string {
  return Object.entries(attribute)
    .map(([name, value]) => {
      if (value === undefined || value === false) {
        return ''
      }
      if (value === true) {
        return ` ${name}`
      }
      return ` ${name}="${escapeHtml(String(value))}"`
    })
    .join('')
}
