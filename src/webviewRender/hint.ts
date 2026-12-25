import { escapeHtml } from '../html/escape.ts'
import { renderHtmlElement } from '../html/element/render.ts'
import { message } from '../message.ts'

type HintKind = 'deprecation' | 'hash' | 'non-standard' | 'transparent'

function renderHint(kind: HintKind, sign: string, title: string): string {
  return renderHtmlElement(
    'span',
    { class: `hint ${kind}`, title },
    escapeHtml(sign)
  )
}

function renderNonStandardHint(isNonStandard: boolean): string {
  if (isNonStandard) {
    return renderHint('non-standard', '❓', message.page.row.nonStandardHint)
  }
  return ''
}

export { renderHint, renderNonStandardHint }
