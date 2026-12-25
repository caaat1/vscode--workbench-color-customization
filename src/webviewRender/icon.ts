import { renderHtmlElement } from '../html/element/render.ts'

const board =
  '<rect x="2.8" y="2.3" width="8.4" height="12.2" rx="1.2"></rect>' +
  '<rect x="5.2" y="0.9" width="3.6" height="1.8" rx="0.6"></rect>' +
  '<circle cx="11.6" cy="11.6" r="3.4"></circle>'

const lens = '<circle cx="6.5" cy="6.5" r="4.5"></circle>'
const handle =
  '<line x1="10" y1="10" x2="14" y2="14" stroke-linecap="round"></line>'

const box = {
  'aria-hidden': 'true',
  fill: 'none',
  height: 16,
  stroke: 'currentColor',
  viewBox: '0 0 16 16',
  width: 16,
}

function renderClipboardIcon(arrow: string): string {
  return renderHtmlElement(
    'svg',
    {
      ...box,
      class: 'menu-item-icon',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'stroke-width': '1.1',
    },
    `${board}<path d="${arrow}"></path>`
  )
}

function renderImportIcon(): string {
  return renderClipboardIcon(
    'M 11.6 10 L 11.6 13.2 M 10 11.6 L 11.6 13.2 L 13.2 11.6'
  )
}

function renderExportIcon(): string {
  return renderClipboardIcon(
    'M 11.6 13.2 L 11.6 10 M 10 11.6 L 11.6 10 L 13.2 11.6'
  )
}

function renderSearchIcon(): string {
  return renderHtmlElement(
    'svg',
    { ...box, class: 'search-icon', 'stroke-width': '1.5' },
    lens + handle
  )
}

export { renderExportIcon, renderImportIcon, renderSearchIcon }
