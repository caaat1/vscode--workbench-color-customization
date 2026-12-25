import { readPageColorByte } from '../color/byte/read.ts'
import { writePageColorByte } from '../color/byte/write.ts'
import { formatPageColor } from '../color/format.ts'
import type { PageColorRepresentation } from '../color/representation.ts'
import { listPageElement } from '../element/list.ts'
import { requirePageElement } from '../element/require.ts'

import { readPageRowPlaceholder } from './placeholder/read.ts'
import type { PageRowValue } from './value.ts'
import { readPageRowValue } from './value/read.ts'

export class PageRowField {
  readonly #hashHint: HTMLElement

  readonly #input: HTMLInputElement

  readonly #item: HTMLElement

  #representation: PageColorRepresentation = 'hex'

  readonly #slider: readonly HTMLInputElement[]

  readonly #swatch: HTMLElement

  public constructor(item: HTMLElement) {
    this.#item = item
    this.#hashHint = requirePageElement('.hint.hash', HTMLElement, item)
    this.#input = requirePageElement('.rgb-input', HTMLInputElement, item)
    this.#slider = listPageElement('.slider', HTMLInputElement, item)
    this.#swatch = requirePageElement('.swatch', HTMLElement, item)
  }

  public copySlider(): undefined {
    const hex = this.#slider
      .map(({ value }) => writePageColorByte(Number(value)))
      .join('')
    this.#input.value = formatPageColor(hex, this.#representation)
    this.showValue()
  }

  public format(): undefined {
    const value = this.readValue()
    if (value.kind === 'set') {
      this.#input.value = formatPageColor(value.hex, this.#representation)
    }
  }

  public readValue(): PageRowValue {
    return readPageRowValue(
      this.#input.value,
      this.#input.dataset['unsetAlpha'] ?? ''
    )
  }

  public shake(): undefined {
    this.#input.classList.remove('shake')
    this.#input.getBoundingClientRect()
    this.#input.classList.add('shake')
  }

  public showRepresentation(
    representation: PageColorRepresentation
  ): undefined {
    this.#representation = representation
    this.#hashHint.classList.toggle('hidden', representation !== 'hex')
    this.#input.placeholder = readPageRowPlaceholder(representation)
    if (document.activeElement !== this.#input) {
      this.format()
    }
  }

  public showSlider(): undefined {
    const value = this.readValue()
    if (value.kind === 'set') {
      this.#moveSlider(value.hex)
    }
  }

  public showValue(): PageRowValue {
    const value = this.readValue()
    this.#showKind(value.kind)
    if (value.kind === 'set') {
      this.#swatch.style.setProperty('--swatch-color', `#${value.hex}`)
    } else {
      this.#swatch.style.removeProperty('--swatch-color')
    }
    if (value.kind === 'default' || value.kind === 'unset') {
      this.#moveSlider('00000000')
    }
    return value
  }

  public write(text: string): undefined {
    this.#input.value = text
  }

  #moveSlider(hex: string): undefined {
    for (const [index, slider] of this.#slider.entries()) {
      slider.value = String(readPageColorByte(hex, index))
    }
  }

  #showKind(kind: PageRowValue['kind']): undefined {
    const isInvalid = kind === 'invalid'
    this.#input.classList.toggle('invalid', isInvalid)
    this.#item.classList.toggle('default', kind === 'default')
    this.#item.classList.toggle('unset', isInvalid || kind === 'unset')
  }
}
