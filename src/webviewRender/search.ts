import { renderHtmlElement } from '../html/element/render.ts'
import { renderHtmlVoid } from '../html/void/render.ts'
import { message } from '../message.ts'

import { renderSearchIcon } from './icon.ts'

const {
  page: { search: text },
} = message

export function renderSearchHtml(): string {
  const input = renderHtmlVoid('input', {
    class: 'search-input',
    id: 'search-input',
    placeholder: text.placeholder,
    type: 'search',
  })
  const clear = renderHtmlElement(
    'button',
    {
      'aria-label': text.clear,
      class: 'search-clear hidden',
      id: 'search-clear',
      title: text.clear,
      type: 'button',
    },
    '✕'
  )
  const row = renderHtmlElement(
    'span',
    { class: 'search-input-row' },
    `\n${renderSearchIcon()}\n${input}\n${clear}\n`
  )
  const result = renderHtmlElement(
    'p',
    { class: 'search-result-count hidden', id: 'search-result-count' },
    ''
  )
  return renderHtmlElement(
    'div',
    { class: 'search-wrapper' },
    `\n${row}\n${result}\n`
  )
}
