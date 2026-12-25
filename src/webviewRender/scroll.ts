import { renderHtmlElement } from '../html/element/render.ts'
import { message } from '../message.ts'

const {
  page: { scroll: text },
} = message

function renderButton(
  id: string,
  title: string,
  { kind, sign }: Readonly<{ kind: string; sign: string }>
): string {
  return renderHtmlElement(
    'button',
    { 'aria-label': title, class: kind, id, title, type: 'button' },
    sign
  )
}

export function renderScrollHtml(): string {
  const edge = 'scroll-button scroll-edge'
  const page = 'scroll-button'
  const button = [
    renderButton('scroll-top', text.top, { kind: edge, sign: '⤒' }),
    renderButton('scroll-page-up', text.pageUp, { kind: page, sign: '↑' }),
    renderButton('scroll-page-down', text.pageDown, { kind: page, sign: '↓' }),
    renderButton('scroll-bottom', text.bottom, { kind: edge, sign: '⤓' }),
  ]
  return renderHtmlElement(
    'nav',
    { 'aria-label': text.label, class: 'scroll' },
    `\n${button.join('\n')}\n`
  )
}
