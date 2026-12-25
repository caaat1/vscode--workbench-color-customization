import { getTierContents } from '../colorData/branch.ts'
import { renderHtmlElement } from '../html/element/render.ts'

import { renderPropertyListHtml } from './branch.ts'
import { renderServicesHtml } from './footer.ts'
import { renderMastheadHtml } from './masthead.ts'
import type { ColorEditorOption } from './option.ts'
import { renderPage } from './page.ts'
import { renderScrollHtml } from './scroll.ts'

export function renderColorEditorHtml(option: ColorEditorOption): string {
  const tier = getTierContents(option.source, option.registry, [])
  const hasEntry = tier.branchList.length + tier.leafList.length > 0
  const list = renderHtmlElement(
    'div',
    { id: 'property-list' },
    `\n${renderPropertyListHtml(option)}\n`
  )
  const editor = renderHtmlElement(
    'div',
    {
      'data-commit-mode': option.commitMode,
      'data-immediate-debounce-ms': option.immediateDebounceMs,
      'data-read-only': String(option.isReadOnly),
      id: 'color-editor',
    },
    `\n${renderMastheadHtml(option.warning, hasEntry)}\n${list}\n`
  )
  return renderPage(
    option,
    `${editor}\n${renderScrollHtml()}\n${renderServicesHtml(tier, option)}`
  )
}
