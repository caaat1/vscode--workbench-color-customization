import type { Registry } from '@fibber/hwb-workbench/registry'

import type { TierContents } from '../colorData/tier.ts'
import { renderHtmlElement } from '../html/element/render.ts'
import { escapeHtml } from '../html/escape.ts'
import { message } from '../message.ts'

import { describeCommitMode } from './commit/mode/describe.ts'
import { renderMenuHtml } from './menu.ts'
import type { ColorEditorOption } from './option.ts'
import { renderSearchHtml } from './search.ts'

type FooterOption = Pick<
  ColorEditorOption,
  'commitMode' | 'immediateDebounceMs' | 'isReadOnly' | 'registry'
>

function renderCaption(content: string, kind = ''): string {
  return renderHtmlElement('p', { class: `tier-caption${kind}` }, content)
}

function renderCommitMode({
  commitMode,
  immediateDebounceMs,
}: FooterOption): string {
  const code = renderHtmlElement(
    'code',
    {},
    escapeHtml(`commitMode: ${commitMode}`)
  )
  const description = describeCommitMode(commitMode, immediateDebounceMs)
  return `${renderCaption(`${code} — ${description}`, ' setting')}\n`
}

function renderRepresentation(): string {
  const {
    page: { representation: text },
  } = message
  const option = [
    renderHtmlElement(
      'option',
      { selected: true, value: 'hex' },
      text.choice.hex
    ),
    renderHtmlElement('option', { value: 'rgb' }, text.choice.rgb),
    renderHtmlElement('option', { value: 'hsl' }, text.choice.hsl),
  ]
  const select = renderHtmlElement(
    'select',
    { id: 'representation-select' },
    option.join('')
  )
  const picker = renderHtmlElement(
    'label',
    { class: 'tier-caption setting representation-picker' },
    text.label + select
  )
  return `${picker}\n`
}

function countLeaf(registry: Registry): number {
  return registry.flatMap(([, entry]) => entry).length
}

function writeNonStandard({ branchList, leafList }: TierContents): string {
  const count =
    branchList.filter(({ hasNonStandard }) => hasNonStandard).length +
    leafList.filter(({ isNonStandard }) => isNonStandard).length
  if (count === 0) {
    return ''
  }
  return message.page.coverage.nonStandard(count)
}

function renderCoverage(tier: TierContents, registry: Registry): string {
  const { branchList, leafList } = tier
  if (branchList.length + leafList.length === 0) {
    return ''
  }
  const {
    page: { coverage: text },
  } = message
  const coverage = [
    text.shown(branchList.length, leafList.length),
    writeNonStandard(tier),
    text.known(countLeaf(registry)),
  ]
  return `${renderCaption(coverage.join(''))}\n`
}

function renderSetting(tier: TierContents, option: FooterOption): string {
  if (tier.leafList.length === 0) {
    return ''
  }
  if (option.isReadOnly) {
    return renderRepresentation()
  }
  return renderCommitMode(option) + renderRepresentation()
}

export function renderServicesHtml(
  tier: TierContents,
  option: FooterOption
): string {
  const letter = renderHtmlElement(
    'span',
    { class: 'letter-jump-buttons', id: 'footer-letter-jump-buttons' },
    ''
  )
  const control = renderHtmlElement(
    'div',
    { class: 'services-controls' },
    `\n${renderSearchHtml()}\n${renderMenuHtml(option.isReadOnly)}\n`
  )
  const auxiliary = renderHtmlElement('div', { class: 'field-auxiliary' }, '')
  const coverage = renderCoverage(tier, option.registry)
  const caption = coverage + renderSetting(tier, option)
  return renderHtmlElement(
    'footer',
    { class: 'services' },
    `${auxiliary}\n${letter}\n${caption}${control}\n`
  )
}
