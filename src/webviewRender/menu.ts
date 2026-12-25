import type { HtmlAttributeMap } from '../html/attribute.ts'
import { renderHtmlElement } from '../html/element/render.ts'
import { message } from '../message.ts'
import type { WebviewMessage } from '../webviewMessage.ts'

import { renderExportIcon, renderImportIcon } from './icon.ts'

const {
  page: { menu: text },
} = message

function renderItem(
  command: WebviewMessage['command'],
  content: string,
  attribute: HtmlAttributeMap = {}
): string {
  const button = renderHtmlElement(
    'button',
    {
      class: 'menu-item',
      'data-command': command,
      role: 'menuitem',
      type: 'button',
      ...attribute,
    },
    content
  )
  return renderHtmlElement('li', { role: 'none' }, button)
}

function renderSettingsButton(): string {
  return renderHtmlElement(
    'button',
    {
      'aria-label': text.settings,
      class: 'settings-button',
      'data-command': 'settingsRequested',
      id: 'settings-button',
      title: text.settings,
      type: 'button',
    },
    '&#9881;'
  )
}

function renderMenuButton(): string {
  return renderHtmlElement(
    'button',
    {
      'aria-controls': 'menu-dropdown',
      'aria-expanded': 'false',
      'aria-haspopup': 'true',
      class: 'menu-button',
      id: 'menu-button',
      title: text.title,
      type: 'button',
    },
    '☰'
  )
}

function renderDropdown(isReadOnly: boolean): string {
  const item = [
    renderItem('helpRequested', text.help),
    renderItem('importRequested', renderImportIcon() + text.importing, {
      disabled: isReadOnly,
      title: text.importingTitle,
    }),
    renderItem('exportRequested', renderExportIcon() + text.exporting, {
      title: text.exportingTitle,
    }),
    renderItem('aboutRequested', text.about),
  ]
  return renderHtmlElement(
    'ul',
    {
      'aria-label': text.label,
      class: 'menu-dropdown hidden',
      id: 'menu-dropdown',
      role: 'menu',
    },
    `\n${item.join('\n')}\n`
  )
}

export function renderMenuHtml(isReadOnly: boolean): string {
  const menu = renderHtmlElement(
    'span',
    { class: 'menu-wrapper' },
    `\n${renderMenuButton()}\n${renderDropdown(isReadOnly)}\n`
  )
  return `${renderSettingsButton()}\n${menu}`
}
