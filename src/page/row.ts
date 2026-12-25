import { DEFAULT_COLOR_VALUE } from '../colorData/default.ts'

import type { PageColorRepresentation } from './color/representation.ts'
import { listPageElement } from './element/list.ts'
import { requirePageElement } from './element/require.ts'
import type { PageOption } from './option.ts'
import type { PagePost } from './post.ts'
import { PageRowField } from './row/field.ts'
import { createPageRowMessage } from './row/message/create.ts'

export class PageRow {
  readonly #field: PageRowField

  readonly #input: HTMLInputElement

  readonly #item: HTMLElement

  readonly #option: PageOption

  readonly #post: PagePost

  #timer: number | undefined

  public constructor(item: HTMLElement, option: PageOption, post: PagePost) {
    this.#item = item
    this.#option = option
    this.#post = post
    this.#field = new PageRowField(item)
    this.#input = requirePageElement('.rgb-input', HTMLInputElement, item)
  }

  get #isImmediate(): boolean {
    return this.#option.commitMode === 'immediate'
  }

  get #watched(): HTMLElement {
    if (this.#isImmediate) {
      return this.#input
    }
    return this.#item
  }

  public showRepresentation(
    representation: PageColorRepresentation
  ): undefined {
    this.#field.showRepresentation(representation)
  }

  public watch(): undefined {
    if (this.#option.isReadOnly) {
      this.#disable()
    } else {
      this.#watchInput()
      this.#watchLeave()
      this.#watchSlider()
      this.#watchButton()
    }
  }

  #change(): undefined {
    if (this.#isImmediate) {
      this.#commit()
    } else {
      this.#field.showValue()
    }
  }

  #commit(): undefined {
    clearTimeout(this.#timer)
    const fullKey = this.#input.dataset['fullKey'] ?? ''
    const message = createPageRowMessage(fullKey, this.#field.showValue())
    if (message !== undefined) {
      this.#post(message)
    }
  }

  #commitSoon(): undefined {
    clearTimeout(this.#timer)
    if (this.#option.immediateDebounceMs > 0) {
      this.#timer = setTimeout(() => {
        this.#commit()
      }, this.#option.immediateDebounceMs)
    } else {
      this.#commit()
    }
  }

  #disable(): undefined {
    this.#input.readOnly = true
    for (const slider of this.#listSlider()) {
      slider.disabled = true
    }
    for (const button of listPageElement(
      '.default-button, .remove-button',
      HTMLButtonElement,
      this.#item
    )) {
      button.disabled = true
    }
  }

  #leaveOrShake(): undefined {
    if (this.#field.showValue().kind === 'invalid') {
      this.#field.shake()
    } else {
      this.#input.blur()
    }
  }

  #listSlider(): readonly HTMLInputElement[] {
    return listPageElement('.slider', HTMLInputElement, this.#item)
  }

  #restore(): undefined {
    this.#field.write(this.#input.defaultValue)
    this.#field.showSlider()
    this.#change()
  }

  #watchButton(): undefined {
    const remove = requirePageElement(
      '.remove-button',
      HTMLButtonElement,
      this.#item
    )
    remove.addEventListener('mousedown', (event) => {
      event.preventDefault()
    })
    remove.addEventListener('click', () => {
      this.#field.write('')
      this.#change()
    })
    requirePageElement(
      '.default-button',
      HTMLButtonElement,
      this.#item
    ).addEventListener('click', () => {
      this.#field.write(DEFAULT_COLOR_VALUE)
      this.#change()
    })
  }

  #watchInput(): undefined {
    this.#input.addEventListener('input', () => {
      this.#field.showValue()
      this.#field.showSlider()
      if (this.#isImmediate) {
        this.#commitSoon()
      }
    })
    this.#input.addEventListener('keydown', ({ key }) => {
      if (key === 'Enter') {
        this.#leaveOrShake()
      } else if (key === 'Escape') {
        this.#restore()
      }
    })
  }

  #watchLeave(): undefined {
    this.#watched.addEventListener('focusout', ({ relatedTarget }) => {
      if (relatedTarget instanceof Node && this.#item.contains(relatedTarget)) {
        return
      }

      this.#commit()
      this.#field.format()
    })
  }

  #watchSlider(): undefined {
    for (const slider of this.#listSlider()) {
      slider.addEventListener('input', () => {
        this.#field.copySlider()
      })
      slider.addEventListener('change', () => {
        if (this.#isImmediate) {
          this.#commit()
        }
      })
      slider.addEventListener('keydown', ({ key }) => {
        if (key === 'Enter') {
          slider.blur()
        }
      })
    }
  }
}
