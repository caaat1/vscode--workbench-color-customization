import { renderHtmlElement } from '../../../../html/element/render.ts'
import { renderHtmlVoid } from '../../../../html/void/render.ts'

const channelList = ['R', 'G', 'B', 'A']
const hexPattern = /^[\da-f]{8}$/iv
const maxByte = 255

function readHex(value: string, fallbackAlpha: string): string {
  if (hexPattern.test(value)) {
    return value
  }
  return `000000${fallbackAlpha}`
}

function renderSlider(channel: string, byte: string): string {
  const slider = renderHtmlVoid('input', {
    class: `slider ${channel.toLowerCase()}`,
    max: maxByte,
    min: 0,
    type: 'range',
    value: Number(`0x${byte}`),
  })
  return renderHtmlElement('label', {}, channel + slider)
}

export function renderSliderList(value: string, fallbackAlpha: string): string {
  const byteList = readHex(value, fallbackAlpha).match(/[\da-f]{2}/giv) ?? []
  const slider = channelList
    .map((channel, index) => renderSlider(channel, byteList.at(index) ?? ''))
    .join('\n    ')
  return renderHtmlElement('span', { class: 'sliders' }, `\n    ${slider}\n  `)
}
