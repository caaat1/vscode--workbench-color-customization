import { renderHtmlElement } from '../html/element/render.ts'
import { escapeHtml } from '../html/escape.ts'
import { message } from '../message.ts'

function renderWarning(warning: string | undefined): string {
  if (warning === undefined) {
    return ''
  }
  const text = renderHtmlElement('p', { class: 'warning' }, escapeHtml(warning))
  return `${text}\n`
}

function renderToggleList(hasEntry: boolean): string {
  if (!hasEntry) {
    return ''
  }
  const list = [
    renderHtmlElement(
      'button',
      {
        class: 'toggle-all-button hidden',
        id: 'toggle-button-1',
        type: 'button',
      },
      message.page.tree.expandPartially
    ),
    renderHtmlElement(
      'button',
      { class: 'toggle-all-button', id: 'toggle-button-2', type: 'button' },
      message.page.tree.expandAll
    ),
    renderHtmlElement(
      'span',
      { class: 'letter-jump-buttons', id: 'letter-jump-buttons' },
      ''
    ),
  ]
  return `${list.join('\n')}\n`
}

export function renderMastheadHtml(
  warning: string | undefined,
  hasEntry: boolean
): string {
  const heading = renderHtmlElement('h2', {}, escapeHtml(message.page.heading))
  const auxiliary = renderHtmlElement('div', { class: 'field-auxiliary' }, '')
  const toggle = renderToggleList(hasEntry)
  return renderHtmlElement(
    'header',
    { class: 'page' },
    `\n${renderWarning(warning)}${heading}\n${toggle}${auxiliary}`
  )
}
