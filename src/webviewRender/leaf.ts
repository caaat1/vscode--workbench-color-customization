import { DEFAULT_COLOR_VALUE } from '../colorData/default.ts'
import type { LeafColor } from '../colorData/leaf.ts'
import { renderHtmlElement } from '../html/element/render.ts'
import { escapeHtml } from '../html/escape.ts'
import { renderHtmlVoid } from '../html/void/render.ts'
import { message } from '../message.ts'

import { renderHint, renderNonStandardHint } from './hint.ts'
import { renderSliderList } from './leaf/slider/list/render.ts'

const opaqueAlpha = 'ff'
const transparentAlpha = '80'
const inputMaxLength = 9
const {
  page: { row: text },
} = message

function readFallbackAlpha({
  defaultAlpha,
  requiresTransparency,
}: LeafColor): string {
  if (requiresTransparency) {
    return defaultAlpha ?? transparentAlpha
  }
  return opaqueAlpha
}

function readValue({ alpha, isDefault, rgb }: LeafColor): string {
  if (isDefault) {
    return DEFAULT_COLOR_VALUE
  }
  return rgb + alpha
}

function readRowClass({ isDefault, isSet }: LeafColor): string {
  if (isDefault) {
    return 'entry leaf default'
  }
  if (isSet) {
    return 'entry leaf'
  }
  return 'entry leaf unset'
}

function renderSwatch(leaf: LeafColor): string {
  if (leaf.isSet && !leaf.isDefault) {
    const style = `--swatch-color: #${readValue(leaf)};`
    return renderHtmlElement('span', { class: 'swatch', style }, '')
  }
  return renderHtmlElement('span', { class: 'swatch' }, '')
}

function renderTransparencyHint({ requiresTransparency }: LeafColor): string {
  if (requiresTransparency) {
    return renderHint('transparent', 'ⓘ', text.transparencyHint)
  }
  return ''
}

function renderDeprecationHint({ deprecationMessage }: LeafColor): string {
  if (deprecationMessage === undefined) {
    return ''
  }
  return renderHint('deprecation', '⚠', deprecationMessage)
}

function renderHintList(leaf: LeafColor): string {
  return [
    renderTransparencyHint(leaf),
    renderDeprecationHint(leaf),
    renderNonStandardHint(leaf.isNonStandard),
    renderHint('hash', '[#]', text.hashHint),
  ].join('')
}

function renderInput(leaf: LeafColor): string {
  return renderHtmlVoid('input', {
    class: 'rgb-input',
    'data-full-key': leaf.fullKey,
    'data-unset-alpha': readFallbackAlpha(leaf),
    maxlength: inputMaxLength,
    placeholder: text.placeholder.hex,
    spellcheck: 'false',
    type: 'text',
    value: readValue(leaf),
  })
}

function renderButton(
  kind: 'default' | 'remove',
  { fullKey }: LeafColor,
  { sign, title }: Readonly<{ sign: string; title: string }>
): string {
  return renderHtmlElement(
    'button',
    {
      class: `${kind}-button`,
      'data-full-key': fullKey,
      title,
      type: 'button',
    },
    sign
  )
}

export function renderLeafRow(leaf: LeafColor): string {
  const { description, fullKey, key } = leaf
  const name = renderHtmlElement(
    'span',
    { class: 'entry-name leaf', title: description },
    `${escapeHtml(key)}:`
  )
  const buttonForDefault = renderButton('default', leaf, {
    sign: '↺',
    title: text.defaultTitle,
  })
  const buttonForRemoval = renderButton('remove', leaf, {
    sign: '✕',
    title: text.removeTitle,
  })
  const field = renderInput(leaf) + buttonForDefault
  return renderHtmlElement(
    'li',
    {
      class: readRowClass(leaf),
      'data-search-text': `${fullKey} ${description ?? ''}`.toLowerCase(),
    },
    `
  ${renderSwatch(leaf)}${name}${renderHintList(leaf)}${field}
  ${renderSliderList(readValue(leaf), readFallbackAlpha(leaf))}
  ${buttonForRemoval}
`
  )
}
